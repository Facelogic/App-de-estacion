/** What happened at the door, for the screen to show and the voice to say. */
import type { Shift } from '@/domain/shifts/shift';
import type { StaffMember } from '@/domain/staff/staff-member';
import type { IdentifiedBy } from '@/domain/students/student-day';
import type { Guardian, Student } from '@/domain/students/student';
import type { Instant } from '@/domain/time/time';

export type StationEvent =
  | {
      readonly kind: 'ENTRY';
      readonly member: StaffMember;
      readonly at: Instant;
      readonly lateMin: number;
      readonly shift: Shift;
      /** Yesterday's exit was not punched: it closed by itself 16 hours after the entry. */
      readonly previousAutoClosed: boolean;
    }
  | {
      readonly kind: 'EXIT';
      readonly member: StaffMember;
      readonly at: Instant;
      readonly entryAt: Instant;
      readonly workedMin: number;
      readonly overtimeMin: number;
      /** Flexible shift: minutes worked today, this period included. */
      readonly workedTodayMin: number;
      /** The entry was on the previous day (a shift that crosses midnight). */
      readonly entryWasYesterday: boolean;
      readonly shift: Shift;
      /** Forced exit: the door staff member who authorized it with their PIN. */
      readonly authorizedBy: string | null;
    }
  | {
      readonly kind: 'ALREADY_REGISTERED';
      readonly member: StaffMember;
      readonly entryAt: Instant;
      readonly waitMin: number;
    }
  | {
      readonly kind: 'DAY_COMPLETE';
      readonly member: StaffMember;
      readonly entryAt: Instant;
      readonly exitAt: Instant;
      readonly shift: Shift;
    }
  | { readonly kind: 'NO_SHIFT'; readonly member: StaffMember }
  /** Two faces at once: nothing is punched. */
  | { readonly kind: 'MULTIPLE_FACES' }
  /** A photo or a screen: nothing is punched, it is recorded as possible fraud. */
  | { readonly kind: 'SPOOF' }
  /** Not an enrolled person. */
  | { readonly kind: 'UNRECOGNIZED' }
  /** Two enrolled people too alike: the person is asked to come closer. */
  | { readonly kind: 'AMBIGUOUS' }
  | StudentEvent;

/** What happened with a student or a guardian at the door (phase 2: entry and pickup). */
export type StudentEvent =
  | {
      readonly kind: 'STUDENT_ENTRY';
      readonly student: Student;
      readonly at: Instant;
      readonly by: IdentifiedBy;
      /** The guardian recognized just before, who dropped the student off (optional step). */
      readonly droppedBy: Guardian | null;
    }
  | {
      readonly kind: 'STUDENT_EXIT';
      readonly student: Student;
      readonly at: Instant;
      readonly by: IdentifiedBy;
      /** Who took the student: a guardian or the adult of a pickup code; null when alone. */
      readonly pickedUpBy: string | null;
      /** The door staff member who authorized it with their PIN. */
      readonly authorizedBy: string | null;
    }
  /** Inside and not allowed to leave alone: an authorized adult must pick them up. */
  | { readonly kind: 'STUDENT_NEEDS_ADULT'; readonly student: Student }
  | { readonly kind: 'STUDENT_ALREADY_LEFT'; readonly student: Student; readonly at: Instant }
  /** A badge the station does not know (reprinted, or of another school). */
  | { readonly kind: 'BADGE_UNKNOWN' }
  /** A guardian picks up: the staff calls the students. */
  | {
      readonly kind: 'PICKUP_AUTHORIZED';
      readonly guardian: Guardian;
      readonly students: readonly Student[];
      readonly at: Instant;
      /** The first pickup was checked by this door staff member (with their PIN). */
      readonly verifiedBy: string | null;
    }
  /** First pickup of a guardian: the staff checks their DNI once before handing over. */
  | {
      readonly kind: 'PICKUP_FIRST';
      readonly guardian: Guardian;
      readonly students: readonly Student[];
    }
  /**
   * A judicial restriction on a day not allowed. The screen stays neutral; the details are only
   * for the staff, after their PIN. The administrators were told.
   */
  | { readonly kind: 'PICKUP_HOLD'; readonly guardian: Guardian; readonly student: Student }
  /** A guardian in the morning, with students who have not entered yet. */
  | {
      readonly kind: 'GUARDIAN_DROP_OFF';
      readonly guardian: Guardian;
      readonly students: readonly Student[];
    }
  /** A guardian whose students already left today. */
  | { readonly kind: 'GUARDIAN_NOTHING_TO_PICK_UP'; readonly guardian: Guardian };

export type StationEventKind = StationEvent['kind'];
