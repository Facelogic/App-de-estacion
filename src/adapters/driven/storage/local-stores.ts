/**
 * What the station keeps on the device, in localStorage: the session, which station it is, the
 * staff and students it knows, today's work periods and movements, and what waits to be sent.
 */
import type { WorkPeriod } from '@/domain/attendance/work-period';
import type { StaffMember } from '@/domain/staff/staff-member';
import { isStationService } from '@/domain/station/station-service';
import type { StudentMovement } from '@/domain/students/student-day';
import type {
  AttendanceLog,
  DeviceStore,
  MovementOutbox,
  MovementRecord,
  Outbox,
  PunchOutbox,
  PunchRecord,
  RosterCache,
  SchoolCache,
  SchoolDirectory,
  StationRef,
  StationSession,
  StudentLog,
} from '@/application/ports';
import { jsonSlot } from './json-slot';

const KEY = {
  session: 'rs_station_session',
  station: 'rs_station_station',
  service: 'rs_station_service',
  roster: 'rs_station_roster',
  periods: 'rs_station_periods',
  outbox: 'rs_station_outbox',
  school: 'rs_station_school',
  studentMovements: 'rs_station_student_movements',
  movementOutbox: 'rs_station_movement_outbox',
} as const;

export function localDeviceStore(storage: Storage): DeviceStore {
  const session = jsonSlot<StationSession | null>(storage, KEY.session, () => null);
  const station = jsonSlot<StationRef | null>(storage, KEY.station, () => null);
  const service = jsonSlot<unknown>(storage, KEY.service, () => null);
  return {
    readSession: () => session.read(),
    writeSession: (s) => session.write(s),
    clearSession: () => session.clear(),
    readStation: () => station.read(),
    writeStation: (s) => station.write(s),
    clearStation: () => station.clear(),
    readService() {
      const saved = service.read();
      return isStationService(saved) ? saved : null;
    },
    writeService: (s) => service.write(s),
    clearService: () => service.clear(),
  };
}

export function localRosterCache(storage: Storage): RosterCache {
  const slot = jsonSlot<StaffMember[]>(storage, KEY.roster, () => []);
  return { read: () => slot.read(), write: (members) => slot.write([...members]) };
}

export function localAttendanceLog(storage: Storage): AttendanceLog {
  const slot = jsonSlot<Record<string, WorkPeriod[]>>(storage, KEY.periods, () => ({}));
  return {
    periodsOf: (personId) => slot.read()[personId] ?? [],
    savePeriods(personId, periods) {
      slot.write({ ...slot.read(), [personId]: [...periods] });
    },
  };
}

const EMPTY_DIRECTORY: SchoolDirectory = {
  students: [],
  guardians: [],
  authorizations: [],
  movements: {},
};

export function localSchoolCache(storage: Storage): SchoolCache {
  const slot = jsonSlot<SchoolDirectory>(storage, KEY.school, () => EMPTY_DIRECTORY);
  return { read: () => slot.read(), write: (directory) => slot.write(directory) };
}

export function localStudentLog(storage: Storage): StudentLog {
  const slot = jsonSlot<Record<string, StudentMovement[]>>(
    storage,
    KEY.studentMovements,
    () => ({}),
  );
  return {
    movementsOf: (studentId) => slot.read()[studentId] ?? [],
    save(studentId, movements) {
      slot.write({ ...slot.read(), [studentId]: [...movements] });
    },
  };
}

/** A queue of records waiting to be sent, under one key. */
function localOutbox<T extends { readonly id: string }>(storage: Storage, key: string): Outbox<T> {
  const slot = jsonSlot<T[]>(storage, key, () => []);
  return {
    add: (item) => slot.write([...slot.read(), item]),
    pending: () => slot.read(),
    remove: (id) => slot.write(slot.read().filter((item) => item.id !== id)),
  };
}

export const localPunchOutbox = (storage: Storage): PunchOutbox =>
  localOutbox<PunchRecord>(storage, KEY.outbox);

export const localMovementOutbox = (storage: Storage): MovementOutbox =>
  localOutbox<MovementRecord>(storage, KEY.movementOutbox);
