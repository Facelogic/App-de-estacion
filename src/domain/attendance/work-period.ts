/** A stretch of work: from an entry punch to its exit punch. */
import type { Instant } from '../time/time';

export interface WorkPeriod {
  readonly entryAt: Instant;
  /** Null while the person is still in (no exit punch yet). */
  readonly exitAt: Instant | null;
  /** The exit was not punched: the station closed it at 16 hours from the entry. */
  readonly autoClosed: boolean;
}

/** The period still open (entry without exit), if any. */
export const openPeriod = (periods: readonly WorkPeriod[]): WorkPeriod | null =>
  periods.find((p) => p.exitAt === null) ?? null;
