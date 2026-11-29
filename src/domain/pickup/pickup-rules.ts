/**
 * Who leaves with whom (wireframe "Recojo"):
 * - A guardian recognized by face picks up the students they are authorized for who are still
 *   inside. The first time, the door staff checks their DNI once.
 * - A judicial restriction outside its allowed days: the student is not handed over, the screen
 *   stays neutral and the school's administrators are told.
 * - Any other adult brings a one-time code (6 digits) made by a parent in the app, and their
 *   physical DNI; three wrong codes lock it for 5 minutes.
 */
import type { Instant } from '../time/time';
import { LIMA_ZONE, toLocal } from '../time/time';
import type { Guardian, PickupAuthorization, Student } from '../students/student';

export type GuardianPickupDecision =
  | {
      readonly kind: 'AUTHORIZED';
      readonly guardian: Guardian;
      readonly students: readonly Student[];
      /** The staff must check the guardian's DNI before handing them over (only once). */
      readonly firstPickup: boolean;
    }
  | { readonly kind: 'RESTRICTED'; readonly guardian: Guardian; readonly student: Student }
  /** Every student of this guardian already left (or there are none). */
  | { readonly kind: 'NOTHING_TO_PICK_UP'; readonly guardian: Guardian };

/** Whether a restricted authorization allows a pickup on the day of `now`. */
export const allowedOn = (a: PickupAuthorization, now: Instant) =>
  a.allowedWeekdays === null || a.allowedWeekdays.includes(toLocal(now, LIMA_ZONE).weekday);

/**
 * The pickup of `guardian` at `now`, among the students `stillInside` (the ones who entered and
 * have not left). A restriction wins: if any of their students is restricted today, nothing is
 * handed over.
 */
export function decideGuardianPickup(
  guardian: Guardian,
  authorizations: readonly PickupAuthorization[],
  students: readonly Student[],
  stillInside: (studentId: string) => boolean,
  now: Instant,
): GuardianPickupDecision {
  const own = authorizations.filter((a) => a.guardianId === guardian.id);
  const studentOf = (a: PickupAuthorization) => students.find((s) => s.id === a.studentId) ?? null;

  const restricted = own.find((a) => !allowedOn(a, now) && stillInside(a.studentId));
  const restrictedStudent = restricted ? studentOf(restricted) : null;
  if (restrictedStudent) return { kind: 'RESTRICTED', guardian, student: restrictedStudent };

  const pickable = own.filter((a) => stillInside(a.studentId));
  const chosen = pickable.map(studentOf).filter((s): s is Student => s !== null);
  if (chosen.length === 0) return { kind: 'NOTHING_TO_PICK_UP', guardian };
  return {
    kind: 'AUTHORIZED',
    guardian,
    students: chosen,
    firstPickup: pickable.some((a) => !a.dniVerified),
  };
}

export const PICKUP_CODE_LENGTH = 6;

/** A pickup code: 6 digits. */
export const isPickupCode = (text: string) =>
  text.length === PICKUP_CODE_LENGTH && /^\d+$/.test(text);

/** "482 913": how a code is read aloud and shown. */
export const formatCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;
