/**
 * Turns a punch decision into records: the work periods on the device (so the next punch is
 * decided even offline) and the punches waiting to reach the server.
 */
import type { PunchDecision } from '@/domain/attendance/punch-decision';
import type { FaceCapture } from '@/domain/recognition/recognition-policy';
import type { StaffMember } from '@/domain/staff/staff-member';
import { MS_PER_DAY, type Instant } from '@/domain/time/time';
import type { WorkPeriod } from '@/domain/attendance/work-period';
import type { AttendanceLog, IdGenerator, PunchOutbox, PunchRecord, PunchTemplate } from '../ports';

/** Periods older than this are no longer needed to decide a punch. */
const KEEP_DAYS = 2;

/** How the face of a punch was recognized: similarity and margin 0 to 1, as the policy has them. */
export interface PunchFace {
  readonly similarity: number;
  readonly margin: number;
  readonly capture: FaceCapture | null;
}

/** Who forced the exit with their PIN, or how the face was recognized. */
export type PunchOrigin =
  | { readonly authorizedBy: string; readonly face?: undefined }
  | { readonly face: PunchFace; readonly authorizedBy?: undefined };

/** 0..1 → 0..100, as the API counts. */
const percent = (n: number) => Math.round(n * 100);

function templateOf(face: PunchFace, at: Instant): PunchTemplate | null {
  if (!face.capture) return null;
  return {
    ...face.capture,
    capturedAt: at,
    match: {
      confidence: percent(face.similarity),
      margin: percent(face.margin),
      poseSimilarity: face.capture.poseSimilarity,
    },
  };
}

export interface PunchRecorder {
  record(member: StaffMember, decision: PunchDecision, origin: PunchOrigin): void;
}

export function punchRecorder(
  log: AttendanceLog,
  outbox: PunchOutbox,
  ids: IdGenerator,
  stationId: () => string,
): PunchRecorder {
  const punch = (
    member: StaffMember,
    fields: Pick<PunchRecord, 'kind' | 'at'> & Partial<PunchRecord>,
  ): PunchRecord => ({
    id: ids.newId(),
    stationId: stationId(),
    personId: member.id,
    shiftId: member.shift?.id ?? null,
    entryAt: null,
    lateMin: 0,
    workedMin: 0,
    overtimeMin: 0,
    autoClosed: false,
    authorizedBy: null,
    confidence: null,
    template: null,
    ...fields,
  });

  /** What the face adds to the punch it made. */
  const byFace = (origin: PunchOrigin, at: Instant): Partial<PunchRecord> =>
    origin.face
      ? { confidence: percent(origin.face.similarity), template: templateOf(origin.face, at) }
      : {};

  const recent = (periods: readonly WorkPeriod[], now: Instant) =>
    periods.filter((p) => now - p.entryAt <= KEEP_DAYS * MS_PER_DAY);

  /** The open period closes at `exitAt`. */
  const closeOpen = (periods: readonly WorkPeriod[], exitAt: Instant, autoClosed: boolean) =>
    periods.map((p) => (p.exitAt === null ? { ...p, exitAt, autoClosed } : p));

  return {
    record(member, decision, origin) {
      let periods = log.periodsOf(member.id);
      if (decision.kind === 'ENTRY') {
        if (decision.autoClosed) {
          periods = closeOpen(periods, decision.autoClosed.closedAt, true);
          outbox.add(
            punch(member, {
              kind: 'EXIT',
              at: decision.autoClosed.closedAt,
              entryAt: decision.autoClosed.entryAt,
              autoClosed: true,
            }),
          );
        }
        periods = [...periods, { entryAt: decision.at, exitAt: null, autoClosed: false }];
        outbox.add(
          punch(member, {
            kind: 'ENTRY',
            at: decision.at,
            lateMin: decision.lateMin,
            ...byFace(origin, decision.at),
          }),
        );
      } else if (decision.kind === 'EXIT') {
        periods = closeOpen(periods, decision.at, false);
        outbox.add(
          punch(member, {
            kind: 'EXIT',
            at: decision.at,
            entryAt: decision.entryAt,
            workedMin: decision.workedMin,
            overtimeMin: decision.overtimeMin,
            authorizedBy: origin.authorizedBy ?? null,
            ...byFace(origin, decision.at),
          }),
        );
      } else {
        return;
      }
      log.savePeriods(member.id, recent(periods, decision.at));
    },
  };
}
