/** What the station asks the API for and sends to it while it works at the door. */
import type { WorkPeriod } from '@/domain/attendance/work-period';
import type { StaffMember } from '@/domain/staff/staff-member';
import type { Instant } from '@/domain/time/time';
import type { StationSession } from './auth-gateway';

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
  readonly kind: 'ENTRY' | 'EXIT';
  readonly at: Instant;
  /** ENTRY: lateness after the tolerance. */
  readonly lateMin: number;
  /** EXIT: minutes worked and overtime. */
  readonly workedMin: number;
  readonly overtimeMin: number;
  /** EXIT closed by the station 16 hours after the entry (it was not punched). */
  readonly autoClosed: boolean;
  /** EXIT forced by door staff with their PIN: who authorized it. */
  readonly authorizedBy: string | null;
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
  sendPunch(session: StationSession, punch: PunchRecord): Promise<void>;
  /** Checks a door staff PIN on the server (never on the screen). Null when it is wrong. */
  verifyStaffPin(session: StationSession, pin: string): Promise<PinHolder | null>;
}
