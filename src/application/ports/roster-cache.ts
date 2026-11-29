/** The staff the station recognizes, kept on the device so it works without internet. */
import type { StaffMember } from '@/domain/staff/staff-member';

export interface RosterCache {
  read(): readonly StaffMember[];
  write(members: readonly StaffMember[]): void;
}
