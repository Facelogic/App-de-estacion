/**
 * The students at the door and the adults who may pick them up, as the station knows them.
 * Parents and legal guardians register their face from the app and the school approves it;
 * any other adult picks up with a one-time code and their physical DNI.
 */

export interface Student {
  readonly id: string;
  /** "Mateo Quispe". */
  readonly fullName: string;
  /** "3.° B": grade and section, as the school writes it. */
  readonly classroom: string;
  /** DNI: the way in and out without the badge. Null when the school did not register it. */
  readonly dni: string | null;
  /** The random code of the badge's QR (it holds no personal data). */
  readonly badgeCode: string;
  /** Allowed to leave alone (written authorization of the guardian). */
  readonly canLeaveAlone: boolean;
}

/** An adult with an approved face who may pick up students. */
export interface Guardian {
  readonly id: string;
  /** "Jorge Quispe". */
  readonly fullName: string;
  /** "papá", "mamá", "tía". */
  readonly relationship: string;
}

/**
 * Which student a guardian may pick up. A judicial restriction limits it to some weekdays
 * (0 = Sunday … 6 = Saturday); on any other day the station does not hand the student over.
 */
export interface PickupAuthorization {
  readonly guardianId: string;
  readonly studentId: string;
  /** The door staff already checked this guardian's DNI once (the first pickup). */
  readonly dniVerified: boolean;
  /** Null: no restriction. Otherwise, the only weekdays allowed. */
  readonly allowedWeekdays: readonly number[] | null;
}

/** "Jorge Quispe (papá)". */
export const guardianLabel = (g: Guardian) => `${g.fullName} (${g.relationship})`;

/** "Mateo Quispe, 3.° B". */
export const studentLabel = (s: Student) => `${s.fullName}, ${s.classroom}`;

/** "****5521": a DNI never shows whole on the screen. */
export const maskDni = (dni: string) => `****${dni.slice(-4)}`;
