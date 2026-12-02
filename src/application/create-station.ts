/**
 * The station's use cases, built from the ports the composition gives (real API or demo,
 * real camera or simulator). Nothing here knows which adapters they are.
 */
import { attendanceDesk, type AttendanceDesk } from './attendance/attendance-desk';
import { punchRecorder } from './attendance/punch-recorder';
import { outboxSync, syncQueue, type PunchSync } from './attendance/punch-sync';
import { PinGuard } from './auth/pin-guard';
import { sessionUseCases, type SessionUseCases } from './auth/sign-in';
import { staffAccess, type StaffAccess } from './auth/staff-access';
import { diagnostics, type DiagnosticsSnapshot } from './diagnostics/diagnostics';
import { gateDesk, type GateDesk } from './pickup/gate-desk';
import type {
  Announcer,
  AttendanceLog,
  BadgeReader,
  AuthGateway,
  Clock,
  Connectivity,
  DeviceStore,
  FaceScanner,
  IdGenerator,
  MovementOutbox,
  PickupGateway,
  PunchOutbox,
  RosterCache,
  SchoolCache,
  StationGateway,
  StudentLog,
} from './ports';
import { serviceChoice, type ServiceChoice } from './setup/service-choice';
import { stationSetup, type StationSetup } from './setup/station-setup';

export interface StationPorts {
  readonly auth: AuthGateway;
  readonly gateway: StationGateway;
  readonly pickups: PickupGateway;
  readonly device: DeviceStore;
  readonly roster: RosterCache;
  readonly log: AttendanceLog;
  readonly outbox: PunchOutbox;
  readonly school: SchoolCache;
  readonly studentLog: StudentLog;
  readonly movements: MovementOutbox;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly announcer: Announcer;
  readonly connectivity: Connectivity;
  readonly scanner: FaceScanner;
  readonly badges: BadgeReader;
}

export interface Station {
  readonly session: SessionUseCases;
  readonly setup: StationSetup;
  /** What the station is doing: attendance, pickup or both. */
  readonly service: ServiceChoice;
  /** Staff attendance (phase 1). */
  readonly desk: AttendanceDesk;
  /** Students' entry and pickup (phase 2). */
  readonly gate: GateDesk;
  /** Sends staff punches and student movements waiting on the device. */
  readonly sync: PunchSync;
  readonly staff: StaffAccess;
  readonly diagnostics: () => DiagnosticsSnapshot;
  readonly scanner: FaceScanner;
  readonly badges: BadgeReader;
  readonly connectivity: Connectivity;
  readonly clock: Clock;
}

export function createStation(ports: StationPorts): Station {
  const signInGuard = new PinGuard(ports.clock);
  // The door staff PIN (staff menu, forced exit, handovers) keeps its own count of wrong attempts.
  const staffPinGuard = new PinGuard(ports.clock);
  // Three wrong pickup codes lock the code entry for 5 minutes.
  const codeGuard = new PinGuard(ports.clock);
  const recorder = punchRecorder(
    ports.log,
    ports.outbox,
    ports.ids,
    () => ports.device.readStation()?.id ?? '',
  );
  const gate = gateDesk(ports, codeGuard);
  const desk = attendanceDesk(ports, recorder, staffPinGuard, gate.onOtherFace);
  const sync = outboxSync(
    [
      syncQueue(ports.outbox, (session, punch) => ports.gateway.sendPunch(session, punch)),
      syncQueue(ports.movements, (session, movement) =>
        ports.pickups.sendMovement(session, movement),
      ),
    ],
    ports.device,
  );
  return {
    session: sessionUseCases(ports.auth, ports.device, signInGuard, ports.clock),
    setup: stationSetup(ports.gateway, ports.device),
    service: serviceChoice(ports.device),
    desk,
    gate,
    sync,
    staff: staffAccess(ports.gateway, ports.device, staffPinGuard),
    diagnostics: diagnostics(
      desk,
      sync,
      ports.scanner,
      ports.connectivity,
      ports.clock,
      ports.device,
    ),
    scanner: ports.scanner,
    badges: ports.badges,
    connectivity: ports.connectivity,
    clock: ports.clock,
  };
}
