/** What the station asks the API for and sends to it while it works at the door. */
import type { WorkPeriod } from '@/domain/attendance/work-period';
import type { FaceCapture } from '@/domain/recognition/recognition-policy';
import type { StaffMember } from '@/domain/staff/staff-member';
import type { Instant } from '@/domain/time/time';
import type { StationSession } from './auth-gateway';
import type { FaceGallery } from './face-scanner';

/** A station of the school, as the panel registered it ("Puerta principal", EST-SM-01). */
export interface StationRef {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

/** A staff member the station can recognize, with their recent work periods. */
export interface RosterEntry {
  readonly member: StaffMember;
  readonly periods: readonly WorkPeriod[];
}

/** A punch to report to the server. */
export interface PunchRecord {
  /** Made by the station, so a resend after a failure is not counted twice. */
  readonly id: string;
  readonly stationId: string;
  readonly personId: string;
  /** The person's shift in the API; null when the station does not know its id. */
  readonly shiftId: string | null;
  readonly kind: 'ENTRY' | 'EXIT';
  readonly at: Instant;
  /** EXIT: the entry it closes. */
  readonly entryAt: Instant | null;
  /** ENTRY: lateness after the tolerance. */
  readonly lateMin: number;
  /** EXIT: minutes worked and overtime. */
  readonly workedMin: number;
  readonly overtimeMin: number;
  /** EXIT closed by the station 16 hours after the entry (it was not punched). */
  readonly autoClosed: boolean;
  /** EXIT forced by door staff with their PIN: who authorized it. */
  readonly authorizedBy: string | null;
  /** Punched by face: how sure the station was (0 to 100). Null for a forced or auto-closed exit. */
  readonly confidence: number | null;
  /** The face of the punch, for the server to learn from; null when the engine gave none. */
  readonly template: PunchTemplate | null;
}

/** The face of a punch: what the engine measured, and how it matched (0 to 100). */
export interface PunchTemplate extends FaceCapture {
  readonly capturedAt: Instant;
  readonly match: {
    readonly confidence: number;
    readonly margin: number;
    readonly poseSimilarity: number;
  };
}

/** The door staff member whose PIN was checked. */
export interface PinHolder {
  readonly id: string;
  readonly fullName: string;
}

export interface StationGateway {
  /** The stations of the session's school. */
  stations(session: StationSession): Promise<readonly StationRef[]>;
  /** The staff the station can recognize, with their work periods of the last day. */
  roster(session: StationSession, stationId: string): Promise<readonly RosterEntry[]>;
  /** The enrolled faces of the station's school (staff and guardians), to recognize them. */
  faces(session: StationSession, stationId: string): Promise<FaceGallery>;
  sendPunch(session: StationSession, punch: PunchRecord): Promise<void>;
  /** Checks a door staff PIN on the server (never on the screen). Null when it is wrong. */
  verifyStaffPin(session: StationSession, pin: string): Promise<PinHolder | null>;
}
