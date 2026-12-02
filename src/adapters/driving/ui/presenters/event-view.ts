/**
 * What the screen shows for each event at the door, as in the wireframe ("Ventana de marcaje"
 * and "Otros casos"). Pure: the components only draw what this returns.
 */
import { breakMin } from '@/domain/shifts/shift';
import {
  attendsStaff,
  attendsStudents,
  type StationService,
} from '@/domain/station/station-service';
import { guardianLabel, studentLabel, type Student } from '@/domain/students/student';
import type { StationEvent } from '@/application/attendance/station-event';
import { es } from '@/adapters/i18n/es';

export type Tone = 'neutral' | 'primary' | 'notice' | 'danger' | 'dark' | 'alert';
export type CameraVariant = 'idle' | 'validated' | 'noMatch' | 'twoFaces' | 'notice' | 'danger';

/** A line of detail; with a label, the label goes in bold before the text. */
export type DetailLine = string | { readonly label: string; readonly text: string };

export interface EventView {
  /** Color of the status bar. */
  readonly tone: Tone;
  readonly camera: { readonly variant: CameraVariant; readonly label?: string };
  /** The small line above the title ("Entrada registrada"), with a check when it went well. */
  readonly kicker?: {
    readonly text: string;
    readonly tone: 'primary' | 'notice' | 'danger';
    readonly check: boolean;
  };
  readonly title: string;
  readonly lines: readonly string[];
  readonly details: readonly DetailLine[];
  readonly callout?: string;
  /** What the station says out loud, shown as a bubble. */
  readonly greeting?: string;
  /** The buttons for the door staff under the message (each asks for their PIN). */
  readonly actions: readonly EventAction[];
}

/**
 * FORCE_EXIT: a staff exit before 10 minutes. VERIFY_FIRST_PICKUP: a guardian's DNI, once.
 * HOLD_DETAILS: why a pickup is held (only the staff reads it). CHOOSE_STUDENT: hand a student
 * over to an adult the camera does not know. ANNOUNCE_AGAIN: call the students out loud again.
 */
export type EventAction =
  'FORCE_EXIT' | 'VERIFY_FIRST_PICKUP' | 'HOLD_DETAILS' | 'CHOOSE_STUDENT' | 'ANNOUNCE_AGAIN';

const validated = { variant: 'validated', label: es.camera.validated } as const;

export function eventView(event: StationEvent, service: StationService = 'FULL_DOOR'): EventView {
  switch (event.kind) {
    case 'ENTRY': {
      const { member, at, lateMin, shift } = event;
      const callout = event.previousAutoClosed ? es.event.previousAutoClosed : undefined;
      if (lateMin > 0 && shift.kind === 'fixed') {
        return {
          tone: 'notice',
          camera: validated,
          kicker: { text: es.event.entryLate, tone: 'notice', check: false },
          title: member.fullName,
          lines: [es.event.late(at, lateMin)],
          details: [es.event.lateShift(shift.name, shift.start, shift.toleranceMin)],
          ...(callout ? { callout } : {}),
          greeting: es.voice.entry(member.firstName, at),
          actions: [],
        };
      }
      return {
        tone: 'primary',
        camera: validated,
        kicker: { text: es.event.entry, tone: 'primary', check: true },
        title: member.fullName,
        lines: [
          shift.kind === 'flexible' ? es.event.flexibleEntry(at) : es.event.onTime(at, shift.name),
        ],
        details: [],
        ...(callout ? { callout } : {}),
        greeting: es.voice.entry(member.firstName, at),
        actions: [],
      };
    }
    case 'EXIT': {
      const { member, at, shift } = event;
      const details: DetailLine[] = [];
      let line: string;
      if (shift.kind === 'flexible') {
        line = es.event.flexibleExit(at, event.workedTodayMin);
        details.push(es.event.flexibleNote);
      } else if (event.entryWasYesterday) {
        line = es.event.overnight(at, event.entryAt, shift.name);
        details.push(es.event.overnightWorked(event.workedMin, breakMin(shift)));
      } else {
        line = es.event.worked(at, event.workedMin);
      }
      if (event.overtimeMin > 0) details.push(es.event.overtime(event.overtimeMin));
      if (event.authorizedBy) details.push(es.event.forcedBy(event.authorizedBy));
      return {
        tone: 'primary',
        camera: event.authorizedBy ? { variant: 'validated', label: member.fullName } : validated,
        kicker: { text: es.event.exit, tone: 'primary', check: true },
        title: member.fullName,
        lines: [line],
        details,
        ...(event.authorizedBy ? {} : { greeting: es.voice.exit(member.firstName, at) }),
        actions: [],
      };
    }
    case 'ALREADY_REGISTERED':
      return {
        tone: 'neutral',
        camera: { variant: 'validated', label: event.member.fullName },
        title: es.event.alreadyTitle,
        lines: [],
        details: [es.event.alreadyDetail(event.entryAt, event.waitMin)],
        actions: ['FORCE_EXIT'],
      };
    case 'DAY_COMPLETE':
      return {
        tone: 'neutral',
        camera: { variant: 'validated', label: event.member.fullName },
        kicker: { text: event.member.fullName, tone: 'primary', check: false },
        title: es.event.dayCompleteTitle,
        lines: [],
        details: [es.event.dayCompleteDetail(event.entryAt, event.exitAt, event.shift.name)],
        actions: [],
      };
    case 'NO_SHIFT':
      return {
        tone: 'notice',
        camera: validated,
        kicker: { text: event.member.fullName, tone: 'notice', check: false },
        title: es.event.noShiftTitle,
        lines: [],
        details: [es.event.noShiftDetail],
        actions: [],
      };
    case 'MULTIPLE_FACES':
      return {
        tone: 'neutral',
        camera: { variant: 'twoFaces' },
        kicker: { text: es.event.twoFacesKicker, tone: 'notice', check: false },
        title: es.event.twoFacesTitle,
        lines: [],
        details: [es.event.twoFacesDetail],
        actions: [],
      };
    case 'SPOOF':
      return {
        tone: 'neutral',
        camera: { variant: 'danger', label: es.camera.notReal },
        title: es.event.spoofTitle,
        lines: [],
        details: [es.event.spoofDetail, es.event.spoofNote],
        actions: [],
      };
    case 'AMBIGUOUS':
      return {
        tone: 'neutral',
        camera: { variant: 'notice', label: es.camera.lookAlike },
        title: es.event.lookAlikeTitle,
        lines: [],
        details: [es.event.lookAlikeDetail],
        actions: [],
      };
    case 'UNRECOGNIZED':
      return {
        tone: 'neutral',
        camera: { variant: 'noMatch', label: es.camera.noMatch },
        title: es.event.unknownTitle,
        lines: [],
        details: [
          {
            label: es.event.unknownStaffLabel,
            text: attendsStaff(service) ? es.event.unknownStaff : es.event.staffNotHere,
          },
          {
            label: es.event.unknownVisitorsLabel,
            text: attendsStudents(service) ? es.event.unknownVisitors : es.event.visitorsNotHere,
          },
        ],
        actions: attendsStudents(service) ? ['CHOOSE_STUDENT'] : [],
      };
    default:
      return studentEventView(event);
  }
}

type StaffEventKind =
  | 'ENTRY'
  | 'EXIT'
  | 'ALREADY_REGISTERED'
  | 'DAY_COMPLETE'
  | 'NO_SHIFT'
  | 'MULTIPLE_FACES'
  | 'SPOOF'
  | 'AMBIGUOUS'
  | 'UNRECOGNIZED';
type StudentEvent = Exclude<StationEvent, { kind: StaffEventKind }>;

/** "Mateo Quispe, 3.° B y Lucía Quispe, 5.° A". */
function studentsLabel(students: readonly Student[]): string {
  const labels = students.map(studentLabel);
  const last = labels.pop() ?? '';
  return labels.length === 0 ? last : `${labels.join(', ')} y ${last}`;
}

/** The camera's caption for a student identified by badge or DNI. */
const scanLabel = (by: string) => (by === 'DNI' ? es.camera.dniTyped : es.camera.badgeRead);

function studentEventView(event: StudentEvent): EventView {
  switch (event.kind) {
    case 'STUDENT_ENTRY': {
      const details: DetailLine[] = [];
      if (event.droppedBy) {
        details.push({
          label: es.student.droppedBy,
          text: es.student.droppedByDetail(guardianLabel(event.droppedBy)),
        });
      }
      if (event.by === 'DNI') details.push(es.student.byDni);
      return {
        tone: 'primary',
        camera: { variant: 'validated', label: scanLabel(event.by) },
        kicker: { text: es.student.entry, tone: 'primary', check: true },
        title: studentLabel(event.student),
        lines: [es.student.entryAt(event.at)],
        details,
        greeting: es.voice.studentEntry(event.student.fullName),
        actions: [],
      };
    }
    case 'STUDENT_EXIT': {
      const details: DetailLine[] = [];
      if (event.by === 'PICKUP_CODE' && event.pickedUpBy) {
        details.push(es.student.pickedUpByCode(event.pickedUpBy));
      } else if (event.by === 'STAFF') {
        details.push(es.student.byStaff);
      } else if (!event.authorizedBy) {
        details.push(es.student.alone);
      }
      if (event.by === 'DNI') details.push(es.student.byDni);
      if (event.authorizedBy) details.push(es.student.authorizedBy(event.authorizedBy));
      const byStaff = event.authorizedBy !== null;
      return {
        tone: 'primary',
        camera: {
          variant: 'validated',
          label: byStaff ? event.student.fullName : scanLabel(event.by),
        },
        kicker: { text: es.student.exit, tone: 'primary', check: true },
        title: studentLabel(event.student),
        lines: [es.student.exitAt(event.at)],
        details,
        ...(byStaff ? {} : { greeting: es.voice.studentExit(event.student.fullName) }),
        actions: [],
      };
    }
    case 'STUDENT_NEEDS_ADULT':
      return {
        tone: 'notice',
        camera: { variant: 'notice', label: event.student.fullName },
        kicker: { text: studentLabel(event.student), tone: 'notice', check: false },
        title: es.student.needsAdultTitle,
        lines: [],
        details: [es.student.needsAdultDetail],
        actions: [],
      };
    case 'STUDENT_ALREADY_LEFT':
      return {
        tone: 'neutral',
        camera: { variant: 'validated', label: event.student.fullName },
        kicker: { text: studentLabel(event.student), tone: 'primary', check: false },
        title: es.student.alreadyLeftTitle,
        lines: [],
        details: [es.student.alreadyLeftDetail(event.at)],
        actions: [],
      };
    case 'BADGE_UNKNOWN':
      return {
        tone: 'neutral',
        camera: { variant: 'noMatch', label: es.camera.badgeInvalid },
        title: es.student.badgeUnknownTitle,
        lines: [],
        details: [es.student.badgeUnknownDetail],
        actions: [],
      };
    case 'PICKUP_AUTHORIZED':
      return {
        tone: 'primary',
        camera: validated,
        kicker: { text: es.pickup.authorized, tone: 'primary', check: true },
        title: guardianLabel(event.guardian),
        lines: [es.pickup.picksUp(studentsLabel(event.students))],
        details: [
          es.pickup.wait,
          ...(event.verifiedBy ? [es.pickup.verifiedBy(event.verifiedBy)] : []),
        ],
        greeting: es.voice.pickup(studentsLabel(event.students), event.guardian.fullName),
        actions: ['ANNOUNCE_AGAIN'],
      };
    case 'PICKUP_FIRST':
      return {
        tone: 'notice',
        camera: validated,
        kicker: { text: es.pickup.firstPickup, tone: 'notice', check: false },
        title: guardianLabel(event.guardian),
        lines: [es.pickup.picksUp(studentsLabel(event.students))],
        details: [],
        actions: ['VERIFY_FIRST_PICKUP'],
      };
    case 'PICKUP_HOLD':
      // Neutral on purpose: the adult at the door must not read why.
      return {
        tone: 'neutral',
        camera: { variant: 'noMatch' },
        title: es.pickup.holdTitle,
        lines: [es.pickup.holdDetail],
        details: [],
        actions: ['HOLD_DETAILS'],
      };
    case 'GUARDIAN_DROP_OFF':
      return {
        tone: 'neutral',
        camera: validated,
        title: es.pickup.dropOffTitle(guardianLabel(event.guardian)),
        lines: [],
        details: [es.pickup.dropOffDetail(studentsLabel(event.students))],
        actions: [],
      };
    case 'GUARDIAN_NOTHING_TO_PICK_UP':
      return {
        tone: 'neutral',
        camera: validated,
        title: es.pickup.nothingTitle(guardianLabel(event.guardian)),
        lines: [],
        details: [es.pickup.nothingDetail],
        actions: [],
      };
  }
}

/** How long an event stays on screen before the station waits for the next face. */
export function holdMs(event: StationEvent): number {
  switch (event.kind) {
    case 'ALREADY_REGISTERED':
    case 'UNRECOGNIZED':
    case 'PICKUP_AUTHORIZED':
      return 15_000;
    // These wait for the door staff: nobody may miss them.
    case 'PICKUP_FIRST':
    case 'PICKUP_HOLD':
      return 60_000;
    default:
      return 7_000;
  }
}
