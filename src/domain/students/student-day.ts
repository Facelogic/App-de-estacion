/**
 * A student's day at the door: the first time they are identified it is their entry; later,
 * their exit. With their badge or DNI only a student allowed to leave alone goes out; the rest
 * leave with an authorized adult.
 */
import { LIMA_ZONE, toLocal, type Instant } from '../time/time';

/** How the student was identified at the door. */
export type IdentifiedBy = 'BADGE' | 'DNI' | 'GUARDIAN_FACE' | 'PICKUP_CODE' | 'STAFF';

export interface StudentMovement {
  readonly kind: 'ENTRY' | 'EXIT';
  readonly at: Instant;
  readonly by: IdentifiedBy;
}

export type StudentScanDecision =
  | { readonly kind: 'ENTRY' }
  | { readonly kind: 'EXIT_ALONE' }
  /** Inside, but not allowed to leave alone: an authorized adult must pick them up. */
  | { readonly kind: 'NEEDS_ADULT' }
  | { readonly kind: 'ALREADY_LEFT'; readonly at: Instant };

const today = (movements: readonly StudentMovement[], now: Instant) => {
  const ymd = toLocal(now, LIMA_ZONE).ymd;
  return movements.filter((m) => toLocal(m.at, LIMA_ZONE).ymd === ymd);
};

/** The last exit of today, if the student already left. */
export function exitedToday(
  movements: readonly StudentMovement[],
  now: Instant,
): StudentMovement | null {
  return today(movements, now).find((m) => m.kind === 'EXIT') ?? null;
}

/** What it means that the student shows their badge (or types their DNI) at `now`. */
export function decideStudentScan(
  movements: readonly StudentMovement[],
  canLeaveAlone: boolean,
  now: Instant,
): StudentScanDecision {
  const exit = exitedToday(movements, now);
  if (exit) return { kind: 'ALREADY_LEFT', at: exit.at };
  if (!today(movements, now).some((m) => m.kind === 'ENTRY')) return { kind: 'ENTRY' };
  return canLeaveAlone ? { kind: 'EXIT_ALONE' } : { kind: 'NEEDS_ADULT' };
}

export const STUDENT_DNI_LENGTH = 8;

/** A DNI of a student: 8 digits. */
export const isStudentDni = (text: string) =>
  text.length === STUDENT_DNI_LENGTH && /^\d+$/.test(text);
