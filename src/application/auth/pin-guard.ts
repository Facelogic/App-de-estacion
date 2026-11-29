/**
 * Guards a PIN entry against guessing: three wrong PINs lock it for 5 minutes. One guard per
 * entry (the sign-in and the door staff PIN keep separate counts). It lives in memory.
 */
import {
  NO_ATTEMPTS,
  afterFailure,
  afterSuccess,
  lockMinutesLeft,
  type PinAttempts,
} from '@/domain/security/pin-lockout';
import type { Clock } from '../ports';

export class PinGuard {
  private attempts: PinAttempts = NO_ATTEMPTS;

  constructor(private readonly clock: Clock) {}

  /** Minutes left of the lock, or 0 when a PIN can be tried. */
  minutesLocked(): number {
    return lockMinutesLeft(this.attempts, this.clock.now());
  }

  failed(): void {
    this.attempts = afterFailure(this.attempts, this.clock.now());
  }

  succeeded(): void {
    this.attempts = afterSuccess();
  }
}
