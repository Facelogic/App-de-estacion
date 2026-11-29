/**
 * The work periods the station keeps on the device, so it decides entries and exits even
 * without internet. Seeded from the server's roster; every punch updates it at once.
 */
import type { WorkPeriod } from '@/domain/attendance/work-period';

export interface AttendanceLog {
  periodsOf(personId: string): readonly WorkPeriod[];
  /** Replaces the periods of a person (after a punch, or with the server's view). */
  savePeriods(personId: string, periods: readonly WorkPeriod[]): void;
}
