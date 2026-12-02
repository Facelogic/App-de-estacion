/** Who can open the station: the school's door staff, signed in with their email and PIN. */

export type Role = 'SUPERADMIN' | 'APP_ADMIN' | 'DOOR_STAFF';

/** Roles that can sign in to a station: the door staff. */
export const STATION_ROLES: readonly Role[] = ['DOOR_STAFF'];

export const canOpenStation = (role: string): role is Role =>
  (STATION_ROLES as readonly string[]).includes(role);

/** A plausible email: something@something.something, without spaces. */
export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
