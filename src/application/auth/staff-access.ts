/**
 * The staff menu of the station opens with a door staff PIN, checked on the server (never on
 * the screen). It shares the lock with the forced exit: it is the same PIN.
 */
import { isWellFormedPin } from '@/domain/security/pin-lockout';
import type { DeviceStore, PinHolder, StationGateway } from '../ports';
import { OfflineError } from '../shared/errors';
import { fail, ok, type Result } from '../shared/result';
import type { PinGuard } from './pin-guard';

export type StaffPinError =
  | { readonly kind: 'INVALID_PIN' }
  | { readonly kind: 'WRONG_PIN' }
  | { readonly kind: 'LOCKED'; readonly minutesLeft: number }
  | { readonly kind: 'OFFLINE' }
  | { readonly kind: 'NOT_SIGNED_IN' };

export interface StaffAccess {
  unlock(pin: string): Promise<Result<PinHolder, StaffPinError>>;
}

export function staffAccess(
  gateway: StationGateway,
  device: DeviceStore,
  guard: PinGuard,
): StaffAccess {
  return {
    async unlock(pin) {
      if (!isWellFormedPin(pin)) return fail({ kind: 'INVALID_PIN' });
      const minutesLeft = guard.minutesLocked();
      if (minutesLeft > 0) return fail({ kind: 'LOCKED', minutesLeft });
      const session = device.readSession();
      if (!session) return fail({ kind: 'NOT_SIGNED_IN' });
      let holder: PinHolder | null;
      try {
        holder = await gateway.verifyStaffPin(session, pin);
      } catch (e) {
        if (e instanceof OfflineError) return fail({ kind: 'OFFLINE' });
        throw e;
      }
      if (!holder) {
        guard.failed();
        const locked = guard.minutesLocked();
        return fail(locked > 0 ? { kind: 'LOCKED', minutesLeft: locked } : { kind: 'WRONG_PIN' });
      }
      guard.succeeded();
      return ok(holder);
    },
  };
}
