/**
 * The students at the door (phase 2): entries and exits by badge or DNI, pickups by a guardian's
 * face, by a one-time code, or by the door staff. Every movement is recorded on the device,
 * queued for the server (which tells the guardians) and, when it matters, said out loud.
 */
import { decideGuardianPickup, isPickupCode } from '@/domain/pickup/pickup-rules';
import { strongEnoughForPickup } from '@/domain/recognition/recognition-policy';
import {
  decideStudentScan,
  exitedToday,
  isStudentDni,
  type IdentifiedBy,
  type StudentMovement,
  type StudentScanDecision,
} from '@/domain/students/student-day';
import type { Guardian, Student } from '@/domain/students/student';
import { LIMA_ZONE, toLocal, type Instant } from '@/domain/time/time';
import type { PinGuard } from '../auth/pin-guard';
import type { StationEvent } from '../attendance/station-event';
import type {
  Announcer,
  Clock,
  DeviceStore,
  IdGenerator,
  MovementOutbox,
  PickupCodeInfo,
  PickupGateway,
  PinHolder,
  SchoolCache,
  StudentLog,
} from '../ports';
import { OfflineError } from '../shared/errors';
import { fail, ok, type Result } from '../shared/result';

/** A guardian seen this recently, before a student's entry, dropped that student off. */
const DROP_OFF_WINDOW_MS = 2 * 60_000;

export type DniError = { readonly kind: 'INVALID_DNI' } | { readonly kind: 'NOT_FOUND' };

export type CodeError =
  | { readonly kind: 'INVALID_CODE' }
  | { readonly kind: 'WRONG_CODE' }
  | { readonly kind: 'LOCKED'; readonly minutesLeft: number }
  | { readonly kind: 'OFFLINE' }
  | { readonly kind: 'NOT_INSIDE'; readonly student: Student };

/** A code the server knows, with its student. */
export interface CodeCheck {
  readonly info: PickupCodeInfo;
  readonly student: Student;
}

export interface DniMatch {
  readonly student: Student;
  /** What confirming it would do: an entry, an exit, or why not. */
  readonly decision: StudentScanDecision;
}

export interface GateDesk {
  loadDirectory(): Promise<{ readonly fromCache: boolean }>;
  /** A recognized face that is not staff: a guardian, or null when it is nobody known. */
  onOtherFace(personId: string, similarity: number): StationEvent | null;
  /** The camera read a badge's QR. */
  scanBadge(badgeCode: string): StationEvent;
  /** "Sin gafete": the student typed their DNI. Nothing is recorded until it is confirmed. */
  findByDni(dni: string): Result<DniMatch, DniError>;
  /** The student (or the staff) confirmed it is them, comparing with the registered photo. */
  confirmByDni(studentId: string): StationEvent;
  /** "Tengo un código de recojo": checks it with the server. */
  checkCode(code: string): Promise<Result<CodeCheck, CodeError>>;
  /** The staff compared the physical DNI with the code's and hands the student over. */
  handOverWithCode(check: CodeCheck, staff: PinHolder): StationEvent;
  /** The staff checked a guardian's DNI on their first pickup and hands the students over. */
  handOverFirstPickup(guardianId: string, staff: PinHolder): StationEvent;
  /** The staff chose a student for an unrecognized adult and hands them over. */
  handOverByStaff(studentId: string, staff: PinHolder): StationEvent;
  /** Students who entered today and have not left: the staff chooses among them. */
  studentsInside(): readonly Student[];
  /** Everyone the station knows (for the simulator and the staff's lists). */
  directory(): { readonly students: readonly Student[]; readonly guardians: readonly Guardian[] };
  announceAgain(event: StationEvent): void;
}

export interface GateDeskPorts {
  readonly pickups: PickupGateway;
  readonly device: DeviceStore;
  readonly school: SchoolCache;
  readonly studentLog: StudentLog;
  readonly movements: MovementOutbox;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly announcer: Announcer;
}

interface Movement {
  readonly student: Student;
  readonly kind: 'ENTRY' | 'EXIT';
  readonly by: IdentifiedBy;
  readonly guardianId?: string | null;
  readonly code?: string | null;
  readonly authorizedBy?: string | null;
}

export function gateDesk(ports: GateDeskPorts, codeGuard: PinGuard): GateDesk {
  const { pickups, device, school, studentLog, movements, clock, ids, announcer } = ports;
  /** The last guardian recognized, to know who dropped a student off. */
  let lastGuardian: { readonly guardian: Guardian; readonly at: Instant } | null = null;

  const studentById = (id: string) => school.read().students.find((s) => s.id === id) ?? null;
  const guardianById = (id: string) => school.read().guardians.find((g) => g.id === id) ?? null;

  const today = (list: readonly StudentMovement[], now: Instant) =>
    list.filter((m) => toLocal(m.at, LIMA_ZONE).ymd === toLocal(now, LIMA_ZONE).ymd);

  /** Entered today and has not left. */
  const isInside = (studentId: string, now: Instant) => {
    const list = studentLog.movementsOf(studentId);
    return today(list, now).some((m) => m.kind === 'ENTRY') && !exitedToday(list, now);
  };

  function record(m: Movement): Instant {
    const at = clock.now();
    studentLog.save(m.student.id, [
      ...studentLog.movementsOf(m.student.id),
      { kind: m.kind, at, by: m.by },
    ]);
    movements.add({
      id: ids.newId(),
      stationId: device.readStation()?.id ?? '',
      studentId: m.student.id,
      kind: m.kind,
      at,
      by: m.by,
      guardianId: m.guardianId ?? null,
      code: m.code ?? null,
      authorizedBy: m.authorizedBy ?? null,
    });
    return at;
  }

  function announce(event: StationEvent): StationEvent {
    announcer.announce(event);
    return event;
  }

  async function loadDirectory() {
    const session = device.readSession();
    const station = device.readStation();
    if (!session || !station) return { fromCache: true };
    try {
      const directory = await pickups.directory(session, station.id);
      school.write(directory);
      // Movements not sent yet are newer than the server's: those students keep theirs.
      const waiting = new Set(movements.pending().map((m) => m.studentId));
      for (const student of directory.students) {
        if (!waiting.has(student.id))
          studentLog.save(student.id, directory.movements[student.id] ?? []);
      }
      return { fromCache: false };
    } catch (e) {
      if (e instanceof OfflineError) return { fromCache: true };
      throw e;
    }
  }

  function onOtherFace(personId: string, similarity: number): StationEvent | null {
    const guardian = guardianById(personId);
    if (!guardian) return null;
    // Handing a student over is stricter than punching.
    if (!strongEnoughForPickup(similarity)) return { kind: 'UNRECOGNIZED' };
    const now = clock.now();
    lastGuardian = { guardian, at: now };
    const { students, authorizations } = school.read();
    const decision = decideGuardianPickup(
      guardian,
      authorizations,
      students,
      (id) => isInside(id, now),
      now,
    );

    if (decision.kind === 'RESTRICTED') {
      reportRestriction(guardian.id, decision.student.id, now);
      return announce({ kind: 'PICKUP_HOLD', guardian, student: decision.student });
    }
    if (decision.kind === 'AUTHORIZED') {
      if (decision.firstPickup) {
        return announce({ kind: 'PICKUP_FIRST', guardian, students: decision.students });
      }
      for (const student of decision.students)
        record({ student, kind: 'EXIT', by: 'GUARDIAN_FACE', guardianId: guardian.id });
      return announce({
        kind: 'PICKUP_AUTHORIZED',
        guardian,
        students: decision.students,
        at: now,
        verifiedBy: null,
      });
    }
    // Nothing to pick up: in the morning, a guardian dropping students off.
    const notYetIn = authorizations
      .filter((a) => a.guardianId === guardian.id)
      .map((a) => studentById(a.studentId))
      .filter(
        (s): s is Student =>
          s !== null && !isInside(s.id, now) && !exitedToday(studentLog.movementsOf(s.id), now),
      );
    return announce(
      notYetIn.length > 0
        ? { kind: 'GUARDIAN_DROP_OFF', guardian, students: notYetIn }
        : { kind: 'GUARDIAN_NOTHING_TO_PICK_UP', guardian },
    );
  }

  /** Best effort: the administrators are told at once; offline, the staff calls them. */
  function reportRestriction(guardianId: string, studentId: string, at: Instant) {
    const session = device.readSession();
    if (!session) return;
    pickups
      .reportRestriction(session, {
        stationId: device.readStation()?.id ?? '',
        guardianId,
        studentId,
        at,
      })
      .catch(() => undefined);
  }

  /** Who dropped the student off: the guardian seen just before, if they are theirs. */
  function droppedBy(student: Student, now: Instant): Guardian | null {
    if (!lastGuardian || now - lastGuardian.at > DROP_OFF_WINDOW_MS) return null;
    const theirs = school
      .read()
      .authorizations.some(
        (a) => a.guardianId === lastGuardian?.guardian.id && a.studentId === student.id,
      );
    return theirs ? lastGuardian.guardian : null;
  }

  function applyScan(student: Student, by: 'BADGE' | 'DNI'): StationEvent {
    const now = clock.now();
    const decision = decideStudentScan(
      studentLog.movementsOf(student.id),
      student.canLeaveAlone,
      now,
    );
    switch (decision.kind) {
      case 'ENTRY': {
        const guardian = droppedBy(student, now);
        const at = record({ student, kind: 'ENTRY', by, guardianId: guardian?.id ?? null });
        return announce({ kind: 'STUDENT_ENTRY', student, at, by, droppedBy: guardian });
      }
      case 'EXIT_ALONE': {
        const at = record({ student, kind: 'EXIT', by });
        return announce({
          kind: 'STUDENT_EXIT',
          student,
          at,
          by,
          pickedUpBy: null,
          authorizedBy: null,
        });
      }
      case 'NEEDS_ADULT':
        return announce({ kind: 'STUDENT_NEEDS_ADULT', student });
      case 'ALREADY_LEFT':
        return announce({ kind: 'STUDENT_ALREADY_LEFT', student, at: decision.at });
    }
  }

  function scanBadge(badgeCode: string): StationEvent {
    const student = school.read().students.find((s) => s.badgeCode === badgeCode);
    return student ? applyScan(student, 'BADGE') : announce({ kind: 'BADGE_UNKNOWN' });
  }

  function findByDni(dni: string): Result<DniMatch, DniError> {
    if (!isStudentDni(dni)) return fail({ kind: 'INVALID_DNI' });
    const student = school.read().students.find((s) => s.dni === dni);
    if (!student) return fail({ kind: 'NOT_FOUND' });
    return ok({
      student,
      decision: decideStudentScan(
        studentLog.movementsOf(student.id),
        student.canLeaveAlone,
        clock.now(),
      ),
    });
  }

  function confirmByDni(studentId: string): StationEvent {
    const student = studentById(studentId);
    return student ? applyScan(student, 'DNI') : announce({ kind: 'BADGE_UNKNOWN' });
  }

  async function checkCode(code: string): Promise<Result<CodeCheck, CodeError>> {
    if (!isPickupCode(code)) return fail({ kind: 'INVALID_CODE' });
    const minutesLeft = codeGuard.minutesLocked();
    if (minutesLeft > 0) return fail({ kind: 'LOCKED', minutesLeft });
    const session = device.readSession();
    if (!session) return fail({ kind: 'OFFLINE' });
    let info: PickupCodeInfo | null;
    try {
      info = await pickups.checkCode(session, code);
    } catch (e) {
      if (e instanceof OfflineError) return fail({ kind: 'OFFLINE' });
      throw e;
    }
    const student = info ? studentById(info.studentId) : null;
    if (!info || !student) {
      codeGuard.failed();
      const locked = codeGuard.minutesLocked();
      return fail(locked > 0 ? { kind: 'LOCKED', minutesLeft: locked } : { kind: 'WRONG_CODE' });
    }
    codeGuard.succeeded();
    if (!isInside(student.id, clock.now())) return fail({ kind: 'NOT_INSIDE', student });
    return ok({ info, student });
  }

  function handOverWithCode(check: CodeCheck, staff: PinHolder): StationEvent {
    const at = record({
      student: check.student,
      kind: 'EXIT',
      by: 'PICKUP_CODE',
      code: check.info.code,
      authorizedBy: staff.fullName,
    });
    return announce({
      kind: 'STUDENT_EXIT',
      student: check.student,
      at,
      by: 'PICKUP_CODE',
      pickedUpBy: check.info.pickerName,
      authorizedBy: staff.fullName,
    });
  }

  function handOverFirstPickup(guardianId: string, staff: PinHolder): StationEvent {
    const guardian = guardianById(guardianId);
    if (!guardian) return { kind: 'UNRECOGNIZED' };
    // The DNI is checked once: from now on this guardian picks up by face alone.
    const directory = school.read();
    school.write({
      ...directory,
      authorizations: directory.authorizations.map((a) =>
        a.guardianId === guardianId ? { ...a, dniVerified: true } : a,
      ),
    });
    const now = clock.now();
    const students = directory.authorizations
      .filter((a) => a.guardianId === guardianId && isInside(a.studentId, now))
      .map((a) => studentById(a.studentId))
      .filter((s): s is Student => s !== null);
    for (const student of students) {
      record({
        student,
        kind: 'EXIT',
        by: 'GUARDIAN_FACE',
        guardianId,
        authorizedBy: staff.fullName,
      });
    }
    return announce({
      kind: 'PICKUP_AUTHORIZED',
      guardian,
      students,
      at: now,
      verifiedBy: staff.fullName,
    });
  }

  function handOverByStaff(studentId: string, staff: PinHolder): StationEvent {
    const student = studentById(studentId);
    if (!student) return { kind: 'UNRECOGNIZED' };
    const at = record({ student, kind: 'EXIT', by: 'STAFF', authorizedBy: staff.fullName });
    return announce({
      kind: 'STUDENT_EXIT',
      student,
      at,
      by: 'STAFF',
      pickedUpBy: null,
      authorizedBy: staff.fullName,
    });
  }

  return {
    loadDirectory,
    onOtherFace,
    scanBadge,
    findByDni,
    confirmByDni,
    checkCode,
    handOverWithCode,
    handOverFirstPickup,
    handOverByStaff,
    studentsInside: () => school.read().students.filter((s) => isInside(s.id, clock.now())),
    directory: () => {
      const { students, guardians } = school.read();
      return { students, guardians };
    },
    announceAgain: (event) => announcer.announce(event),
  };
}
