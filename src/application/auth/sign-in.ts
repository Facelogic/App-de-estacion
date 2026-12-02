/**
 * Opening the station: door staff sign in with their email and their PIN. Only door staff can
 * (the role DOOR_STAFF); three wrong PINs lock the sign-in for 5 minutes.
 */
import { canOpenStation, isEmail } from '@/domain/security/account';
import { isWellFormedPin } from '@/domain/security/pin-lockout';
import type { AuthGateway, Clock, DeviceStore, SignInFailure, StationSession } from '../ports';
import { OfflineError } from '../shared/errors';
import { fail, ok, type Result } from '../shared/result';
import type { PinGuard } from './pin-guard';

export type SignInError =
  | SignInFailure
  | { readonly kind: 'INVALID_EMAIL' }
  | { readonly kind: 'INVALID_PIN' }
  | { readonly kind: 'LOCKED'; readonly minutesLeft: number }
  | { readonly kind: 'OFFLINE' };

export interface SessionUseCases {
  /** The first step: is this an email the station can ask a PIN for? */
  checkEmail(email: string): Result<string, SignInError>;
  signIn(email: string, pin: string): Promise<Result<StationSession, SignInError>>;
  /** The open session, or null (none, or it expired). */
  current(): StationSession | null;
  signOut(): Promise<void>;
}

export function sessionUseCases(
  auth: AuthGateway,
  device: DeviceStore,
  guard: PinGuard,
  clock: Clock,
): SessionUseCases {
  const checkEmail = (email: string): Result<string, SignInError> =>
    isEmail(email) ? ok(email.trim().toLowerCase()) : fail({ kind: 'INVALID_EMAIL' });

  async function signIn(email: string, pin: string): Promise<Result<StationSession, SignInError>> {
    const checked = checkEmail(email);
    if (!checked.ok) return checked;
    if (!isWellFormedPin(pin)) return fail({ kind: 'INVALID_PIN' });
    const minutesLeft = guard.minutesLocked();
    if (minutesLeft > 0) return fail({ kind: 'LOCKED', minutesLeft });

    let answer: Result<StationSession, SignInFailure>;
    try {
      answer = await auth.signIn({ email: checked.value, pin });
    } catch (e) {
      if (e instanceof OfflineError) return fail({ kind: 'OFFLINE' });
      throw e;
    }
    if (!answer.ok) {
      if (answer.error.kind === 'WRONG_CREDENTIALS') {
        guard.failed();
        const locked = guard.minutesLocked();
        if (locked > 0) return fail({ kind: 'LOCKED', minutesLeft: locked });
      }
      return answer;
    }
    // The API decides, but the station double-checks: only door staff open it.
    if (!canOpenStation(answer.value.user.role)) return fail({ kind: 'NOT_DOOR_STAFF' });
    guard.succeeded();
    device.writeSession(answer.value);
    // Whoever signs in chooses in the menu what the station does.
    device.clearService();
    return answer;
  }

  async function signOut(): Promise<void> {
    const session = device.readSession();
    device.clearSession();
    device.clearService();
    if (!session) return;
    try {
      await auth.signOut(session);
    } catch (e) {
      // Without internet the session simply ends on this device.
      if (!(e instanceof OfflineError)) throw e;
    }
  }

  /** The open session; an expired one counts as none (the station asks to sign in again). */
  function current(): StationSession | null {
    const session = device.readSession();
    return session && session.expiresAt > clock.now() ? session : null;
  }

  return { checkEmail, signIn, current, signOut };
}
