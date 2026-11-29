/** What the station asks the API about the students: who they are, who picks them up, codes. */
import type { IdentifiedBy, StudentMovement } from '@/domain/students/student-day';
import type { Guardian, PickupAuthorization, Student } from '@/domain/students/student';
import type { Instant } from '@/domain/time/time';
import type { StationSession } from './auth-gateway';

/** The school's students, the adults with an approved face, and who may pick up whom. */
export interface SchoolDirectory {
  readonly students: readonly Student[];
  readonly guardians: readonly Guardian[];
  readonly authorizations: readonly PickupAuthorization[];
  /** Today's entries and exits per student, as the server knows them. */
  readonly movements: Readonly<Record<string, readonly StudentMovement[]>>;
}

/** A student's entry or exit, to report to the server (which tells the guardians). */
export interface MovementRecord {
  /** Made by the station, so a resend is not counted twice. */
  readonly id: string;
  readonly stationId: string;
  readonly studentId: string;
  readonly kind: 'ENTRY' | 'EXIT';
  readonly at: Instant;
  readonly by: IdentifiedBy;
  /** The guardian recognized by face who picked the student up (or dropped them off). */
  readonly guardianId: string | null;
  /** The one-time code used to pick the student up. */
  readonly code: string | null;
  /** The door staff member who authorized it with their PIN. */
  readonly authorizedBy: string | null;
}

/** A valid one-time pickup code, as the server describes it. */
export interface PickupCodeInfo {
  readonly code: string;
  readonly studentId: string;
  /** Who comes to pick up: "Silvia Paredes". */
  readonly pickerName: string;
  /** Only the last digits of their DNI: the staff compares it with the physical one. */
  readonly pickerDniLast4: string;
  /** The parent who made the code in the app: "María López". */
  readonly generatedBy: string;
  readonly generatedAt: Instant;
}

/** A guardian with a judicial restriction tried to pick up on a day not allowed. */
export interface RestrictionAlert {
  readonly stationId: string;
  readonly guardianId: string;
  readonly studentId: string;
  readonly at: Instant;
}

export interface PickupGateway {
  directory(session: StationSession, stationId: string): Promise<SchoolDirectory>;
  sendMovement(session: StationSession, movement: MovementRecord): Promise<void>;
  /** Looks a code up without using it (it is used when the pickup is reported). Null: unknown. */
  checkCode(session: StationSession, code: string): Promise<PickupCodeInfo | null>;
  /** Tells the school's administrators at once (with the photo, on the real station). */
  reportRestriction(session: StationSession, alert: RestrictionAlert): Promise<void>;
}
