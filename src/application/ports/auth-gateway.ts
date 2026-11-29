/** Signing a door-staff account in to the station, against the API. */
import type { Role } from '@/domain/security/account';
import type { Instant } from '@/domain/time/time';
import type { Result } from '../shared/result';

export interface SchoolRef {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
}

export interface StationUser {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly role: Role;
}

/** Who opened the station and for which school. */
export interface StationSession {
  /** Bearer token, or null when the API keeps the session in a cookie. */
  readonly token: string | null;
  readonly expiresAt: Instant;
  readonly user: StationUser;
  readonly school: SchoolRef;
}

export type SignInFailure =
  /** Wrong email or PIN (the API does not say which). */
  | { readonly kind: 'WRONG_CREDENTIALS' }
  /** The account exists but it is not door staff. */
  | { readonly kind: 'NOT_DOOR_STAFF' }
  /** The API answered something else the person must read. */
  | { readonly kind: 'REFUSED'; readonly message: string };

export interface AuthGateway {
  signIn(credentials: {
    readonly email: string;
    readonly pin: string;
  }): Promise<Result<StationSession, SignInFailure>>;
  signOut(session: StationSession): Promise<void>;
}
