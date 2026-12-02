/**
 * PIN attempts (wireframe): three wrong PINs lock the entry for 5 minutes. Pure state
 * transitions; whoever keeps the state decides where it lives.
 */
import { MS_PER_MINUTE, type Instant } from '../time/time';

export const MAX_PIN_ATTEMPTS = 3;
export const PIN_LOCK_MINUTES = 5;
/** Length of a staff PIN. */
export const PIN_LENGTH = 8;

export interface PinAttempts {
  readonly failures: number;
  /** Until when no PIN is accepted; null when not locked. */
  readonly lockedUntil: Instant | null;
}

export const NO_ATTEMPTS: PinAttempts = { failures: 0, lockedUntil: null };

/** Minutes left of the lock at `now`, or 0 when a PIN can be tried. */
export function lockMinutesLeft(state: PinAttempts, now: Instant): number {
  if (state.lockedUntil === null || now >= state.lockedUntil) return 0;
  return Math.ceil((state.lockedUntil - now) / MS_PER_MINUTE);
}

/** After a wrong PIN: the third one in a row locks. */
export function afterFailure(state: PinAttempts, now: Instant): PinAttempts {
  const failures =
    lockMinutesLeft(state, now) === 0 && state.lockedUntil !== null ? 1 : state.failures + 1;
  return failures >= MAX_PIN_ATTEMPTS
    ? { failures: 0, lockedUntil: now + PIN_LOCK_MINUTES * MS_PER_MINUTE }
    : { failures, lockedUntil: null };
}

/** A right PIN clears the count. */
export const afterSuccess = (): PinAttempts => NO_ATTEMPTS;

/** "123456": exactly the digits of a PIN. */
export const isWellFormedPin = (pin: string) =>
  new RegExp(`^\\d{${String(PIN_LENGTH)}}$`).test(pin);
