/**
 * The staff attendance at the door: what the camera sees becomes a punch.
 *
 * Each frame goes through the recognition rules; once a verdict holds for 3 frames in a row,
 * the punch is decided (domain), recorded on the device, queued for the server and announced.
 * A forced exit asks for a door staff PIN, checked on the server.
 */
import {
  decideForcedExit,
  decidePunch,
  type PunchDecision,
} from '@/domain/attendance/punch-decision';
import {
  EMPTY_STREAK,
  addFrame,
  judgeFrame,
  type FaceObservation,
  type FrameStreak,
  type FrameVerdict,
} from '@/domain/recognition/recognition-policy';
import { isWellFormedPin } from '@/domain/security/pin-lockout';
import type { StaffMember } from '@/domain/staff/staff-member';
import {
  attendsStaff,
  attendsStudents,
  type StationService,
} from '@/domain/station/station-service';
import type { Instant } from '@/domain/time/time';
import type { PinGuard } from '../auth/pin-guard';
import type {
  Announcer,
  AttendanceLog,
  Clock,
  DeviceStore,
  FaceScanner,
  PunchOutbox,
  RosterCache,
  StationGateway,
  StationSession,
} from '../ports';
import { OfflineError, SessionExpiredError } from '../shared/errors';
import { fail, ok, type Result } from '../shared/result';
import type { PunchOrigin, PunchRecorder } from './punch-recorder';
import type { StationEvent, StationEventKind } from './station-event';

/** The last face the station settled on, for the diagnostics screen. */
export interface LastRecognition {
  readonly at: Instant;
  readonly outcome: StationEventKind;
  readonly personName: string | null;
  readonly similarity: number | null;
  readonly margin: number | null;
  readonly realScore: number;
  readonly liveScore: number;
}

export type ForceExitError =
  | { readonly kind: 'INVALID_PIN' }
  | { readonly kind: 'WRONG_PIN' }
  | { readonly kind: 'LOCKED'; readonly minutesLeft: number }
  | { readonly kind: 'OFFLINE' }
  | { readonly kind: 'NOT_SIGNED_IN' };

export interface RosterLoad {
  readonly people: number;
  /** The server could not be reached: the station works with the copy it had. */
  readonly fromCache: boolean;
  /** Enrolled faces the camera recognizes; null when they could not be loaded. */
  readonly faces: number | null;
}

export interface AttendanceDesk {
  loadRoster(): Promise<RosterLoad>;
  /**
   * A camera frame. Returns the event once a verdict settles; null meanwhile. The service says
   * whose faces count: somebody outside it is not recognized and nothing is recorded.
   */
  handleFrame(observation: FaceObservation, service?: StationService): StationEvent | null;
  forceExit(personId: string, pin: string): Promise<Result<StationEvent, ForceExitError>>;
  lastRecognition(): LastRecognition | null;
  rosterSize(): number;
  /** The staff the station recognizes. */
  people(): readonly StaffMember[];
}

export interface AttendanceDeskPorts {
  readonly gateway: StationGateway;
  readonly device: DeviceStore;
  readonly roster: RosterCache;
  readonly log: AttendanceLog;
  readonly outbox: PunchOutbox;
  readonly clock: Clock;
  readonly announcer: Announcer;
  readonly scanner: FaceScanner;
}

/**
 * A recognized face that is not staff (a guardian): who else handles it. Returns the event, or
 * null when it is nobody the station knows. It announces its own events.
 */
export type OtherFaceHandler = (personId: string, similarity: number) => StationEvent | null;

export function attendanceDesk(
  ports: AttendanceDeskPorts,
  recorder: PunchRecorder,
  staffPin: PinGuard,
  otherFace: OtherFaceHandler = () => null,
): AttendanceDesk {
  const { gateway, device, roster, log, outbox, clock, announcer, scanner } = ports;
  /** How many faces the camera got the last time; null until they load. */
  let faces: number | null = null;

  /**
   * The faces the camera recognizes. Without them (no internet, or the server does not have
   * them yet) the camera keeps the ones it had: the staff list still loads.
   */
  async function loadFaces(session: StationSession, stationId: string): Promise<void> {
    try {
      const gallery = await gateway.faces(session, stationId);
      scanner.useGallery(gallery);
      faces = gallery.faces.length;
    } catch (e) {
      if (e instanceof SessionExpiredError) throw e;
    }
  }
  let streak: FrameStreak = EMPTY_STREAK;
  let streakService: StationService | null = null;
  let last: LastRecognition | null = null;

  const memberById = (id: string) => roster.read().find((m) => m.id === id) ?? null;

  async function loadRoster(): Promise<RosterLoad> {
    const session = device.readSession();
    const station = device.readStation();
    if (!session || !station) return { people: roster.read().length, fromCache: true, faces };
    await loadFaces(session, station.id);
    try {
      const entries = await gateway.roster(session, station.id);
      roster.write(entries.map((e) => e.member));
      // Punches not sent yet are newer than the server's view: those people keep theirs.
      const waiting = new Set(outbox.pending().map((p) => p.personId));
      for (const { member, periods } of entries) {
        if (!waiting.has(member.id)) log.savePeriods(member.id, periods);
      }
      return { people: entries.length, fromCache: false, faces };
    } catch (e) {
      if (e instanceof OfflineError)
        return { people: roster.read().length, fromCache: true, faces };
      throw e;
    }
  }

  /** Records the decision and returns what the screen shows. */
  function eventOf(
    member: StaffMember,
    decision: PunchDecision,
    origin: PunchOrigin,
  ): StationEvent {
    recorder.record(member, decision, origin);
    const authorizedBy = origin.authorizedBy ?? null;
    switch (decision.kind) {
      case 'ENTRY':
        return {
          kind: 'ENTRY',
          member,
          at: decision.at,
          lateMin: decision.lateMin,
          shift: decision.shift,
          previousAutoClosed: decision.autoClosed !== null,
        };
      case 'EXIT':
        return {
          kind: 'EXIT',
          member,
          at: decision.at,
          entryAt: decision.entryAt,
          workedMin: decision.workedMin,
          overtimeMin: decision.overtimeMin,
          workedTodayMin: decision.workedTodayMin,
          entryWasYesterday: decision.entryWasYesterday,
          shift: decision.shift,
          authorizedBy,
        };
      case 'ALREADY_REGISTERED':
        return {
          kind: 'ALREADY_REGISTERED',
          member,
          entryAt: decision.entryAt,
          waitMin: decision.waitMin,
        };
      case 'DAY_COMPLETE':
        return {
          kind: 'DAY_COMPLETE',
          member,
          entryAt: decision.entryAt,
          exitAt: decision.exitAt,
          shift: decision.shift,
        };
      case 'NO_SHIFT':
        return { kind: 'NO_SHIFT', member };
    }
  }

  function settle(
    verdict: FrameVerdict,
    observation: FaceObservation,
    service: StationService,
  ): StationEvent {
    const now = clock.now();
    let event: StationEvent;
    let member: StaffMember | null = null;
    if (verdict.kind === 'MATCH') {
      member = attendsStaff(service) ? memberById(verdict.personId) : null;
      if (!member && attendsStudents(service)) {
        // Not staff: maybe a guardian picking up or dropping off.
        const other = otherFace(verdict.personId, verdict.similarity);
        if (other) {
          remember(other, verdict, observation, now, null);
          return other;
        }
      }
      event = member
        ? eventOf(member, decidePunch(member, log.periodsOf(member.id), now), {
            face: {
              similarity: verdict.similarity,
              margin: verdict.margin,
              capture: observation.capture ?? null,
            },
          })
        : { kind: 'UNRECOGNIZED' };
    } else if (verdict.kind === 'MULTIPLE_FACES') {
      event = { kind: 'MULTIPLE_FACES' };
    } else if (verdict.kind === 'SPOOF') {
      event = { kind: 'SPOOF' };
    } else if (verdict.kind === 'AMBIGUOUS') {
      event = { kind: 'AMBIGUOUS' };
    } else {
      event = { kind: 'UNRECOGNIZED' };
    }
    remember(event, verdict, observation, now, member?.fullName ?? null);
    announcer.announce(event);
    return event;
  }

  /** The last settled face, for the diagnostics screen. */
  function remember(
    event: StationEvent,
    verdict: FrameVerdict,
    observation: FaceObservation,
    now: Instant,
    personName: string | null,
  ) {
    last = {
      at: now,
      outcome: event.kind,
      personName: personName ?? personNameOf(event),
      similarity: verdict.kind === 'MATCH' ? verdict.similarity : null,
      margin: verdict.kind === 'MATCH' ? verdict.margin : null,
      realScore: observation.realScore,
      liveScore: observation.liveScore,
    };
  }

  function handleFrame(
    observation: FaceObservation,
    service: StationService = 'FULL_DOOR',
  ): StationEvent | null {
    // Another service: the face in front counts again from zero.
    if (service !== streakService) {
      streak = EMPTY_STREAK;
      streakService = service;
    }
    const verdict = judgeFrame(observation);
    const next = addFrame(streak, verdict);
    streak = next.streak;
    return next.settled ? settle(next.settled, observation, service) : null;
  }

  async function forceExit(
    personId: string,
    pin: string,
  ): Promise<Result<StationEvent, ForceExitError>> {
    if (!isWellFormedPin(pin)) return fail({ kind: 'INVALID_PIN' });
    const minutesLeft = staffPin.minutesLocked();
    if (minutesLeft > 0) return fail({ kind: 'LOCKED', minutesLeft });
    const session = device.readSession();
    const member = memberById(personId);
    if (!session || !member) return fail({ kind: 'NOT_SIGNED_IN' });

    let holder;
    try {
      holder = await gateway.verifyStaffPin(session, pin);
    } catch (e) {
      if (e instanceof OfflineError) return fail({ kind: 'OFFLINE' });
      throw e;
    }
    if (!holder) {
      staffPin.failed();
      const locked = staffPin.minutesLocked();
      return fail(locked > 0 ? { kind: 'LOCKED', minutesLeft: locked } : { kind: 'WRONG_PIN' });
    }
    staffPin.succeeded();
    const event = eventOf(member, decideForcedExit(member, log.periodsOf(member.id), clock.now()), {
      authorizedBy: holder.fullName,
    });
    announcer.announce(event);
    return ok(event);
  }

  return {
    loadRoster,
    handleFrame,
    forceExit,
    lastRecognition: () => last,
    rosterSize: () => roster.read().length,
    people: () => roster.read(),
  };
}

/** The person an event is about, when it names one (staff or guardian). */
function personNameOf(event: StationEvent): string | null {
  if ('member' in event) return event.member.fullName;
  if ('guardian' in event) return event.guardian.fullName;
  return null;
}
