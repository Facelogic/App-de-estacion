/**
 * Turns a punch decision into records: the work periods on the device (so the next punch is
 * decided even offline) and the punches waiting to reach the server.
 */
import type { PunchDecision } from '@/domain/attendance/punch-decision';
import { MS_PER_DAY, type Instant } from '@/domain/time/time';
import type { WorkPeriod } from '@/domain/attendance/work-period';
import type { AttendanceLog, IdGenerator, PunchOutbox, PunchRecord } from '../ports';

/** Periods older than this are no longer needed to decide a punch. */
const KEEP_DAYS = 2;

export interface PunchRecorder {
  record(personId: string, decision: PunchDecision, authorizedBy?: string | null): void;
}

export function punchRecorder(
  log: AttendanceLog,
  outbox: PunchOutbox,
  ids: IdGenerator,
  stationId: () => string,
): PunchRecorder {
  const punch = (
    personId: string,
    fields: Pick<PunchRecord, 'kind' | 'at'> & Partial<PunchRecord>,
  ): PunchRecord => ({
    id: ids.newId(),
    stationId: stationId(),
    personId,
    lateMin: 0,
    workedMin: 0,
    overtimeMin: 0,
    autoClosed: false,
    authorizedBy: null,
    ...fields,
  });

  const recent = (periods: readonly WorkPeriod[], now: Instant) =>
    periods.filter((p) => now - p.entryAt <= KEEP_DAYS * MS_PER_DAY);

  /** The open period closes at `exitAt`. */
  const closeOpen = (periods: readonly WorkPeriod[], exitAt: Instant, autoClosed: boolean) =>
    periods.map((p) => (p.exitAt === null ? { ...p, exitAt, autoClosed } : p));

  return {
    record(personId, decision, authorizedBy = null) {
      let periods = log.periodsOf(personId);
      if (decision.kind === 'ENTRY') {
        if (decision.autoClosed) {
          periods = closeOpen(periods, decision.autoClosed.closedAt, true);
          outbox.add(
            punch(personId, { kind: 'EXIT', at: decision.autoClosed.closedAt, autoClosed: true }),
          );
        }
        periods = [...periods, { entryAt: decision.at, exitAt: null, autoClosed: false }];
        outbox.add(punch(personId, { kind: 'ENTRY', at: decision.at, lateMin: decision.lateMin }));
      } else if (decision.kind === 'EXIT') {
        periods = closeOpen(periods, decision.at, false);
        outbox.add(
          punch(personId, {
            kind: 'EXIT',
            at: decision.at,
            workedMin: decision.workedMin,
            overtimeMin: decision.overtimeMin,
            authorizedBy,
          }),
        );
      } else {
        return;
      }
      log.savePeriods(personId, recent(periods, decision.at));
    },
  };
}
