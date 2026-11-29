/**
 * What a punch of a recognized person means, from their shift and their work periods. Pure:
 * the use case records what this decides.
 *
 * Rules (wireframe "Reglas del marcaje", MKB):
 * - The first punch of the workday is the entry and the next one, the exit, with at least
 *   10 minutes between them. Before that, it is "already registered" (staff can force the exit).
 * - Lateness, break and overtime come from the assigned shift. A shift that crosses midnight
 *   counts as a single workday.
 * - If the exit is not punched, it closes by itself 16 hours after the entry.
 * - Flexible shift: entry and exit alternate several times a day and only add up hours.
 * - Without a shift, nothing is punched.
 */
import {
  lateMinutes,
  minutesWorked,
  overtimeMinutes,
  sessionStart,
  type Shift,
} from '../shifts/shift';
import type { StaffMember } from '../staff/staff-member';
import { MS_PER_HOUR, MS_PER_MINUTE, LIMA_ZONE, toLocal, type Instant } from '../time/time';
import { openPeriod, type WorkPeriod } from './work-period';

/** Minimum time between an entry and its exit. */
export const MIN_MINUTES_BETWEEN_PUNCHES = 10;
/** An entry this long before the shift starts still belongs to that workday (arriving early). */
export const EARLY_ARRIVAL_HOURS = 3;
/** An exit not punched closes by itself this long after the entry. */
export const AUTO_CLOSE_HOURS = 16;

/** The period that was left open closed by itself: what to record and to tell the person. */
export interface AutoClosedPeriod {
  readonly entryAt: Instant;
  readonly closedAt: Instant;
}

export type PunchDecision =
  | {
      readonly kind: 'ENTRY';
      readonly at: Instant;
      /** Lateness after the tolerance; 0 when on time (or a flexible shift). */
      readonly lateMin: number;
      readonly shift: Shift;
      /** The previous period, left open, that closed by itself before this entry. */
      readonly autoClosed: AutoClosedPeriod | null;
    }
  | {
      readonly kind: 'EXIT';
      readonly at: Instant;
      readonly entryAt: Instant;
      readonly workedMin: number;
      readonly overtimeMin: number;
      /** The entry was on a previous day (a shift that crosses midnight). */
      readonly entryWasYesterday: boolean;
      readonly shift: Shift;
      /** Flexible shift: what the person has worked today, this period included. */
      readonly workedTodayMin: number;
    }
  | {
      readonly kind: 'ALREADY_REGISTERED';
      readonly entryAt: Instant;
      /** Minutes left before the exit can be punched. */
      readonly waitMin: number;
    }
  | {
      readonly kind: 'DAY_COMPLETE';
      readonly entryAt: Instant;
      readonly exitAt: Instant;
      readonly shift: Shift;
    }
  | { readonly kind: 'NO_SHIFT' };

const sameLocalDay = (a: Instant, b: Instant) =>
  toLocal(a, LIMA_ZONE).ymd === toLocal(b, LIMA_ZONE).ymd;

/** Minutes worked today in closed periods of a flexible shift. */
function workedToday(periods: readonly WorkPeriod[], now: Instant, shift: Shift): number {
  return periods
    .filter((p) => p.exitAt !== null && sameLocalDay(p.entryAt, now))
    .reduce((sum, p) => sum + minutesWorked(p.entryAt, p.exitAt ?? p.entryAt, shift), 0);
}

/**
 * The punch of `member` at `now`, given their recent work periods (the open one, if any, and
 * the closed ones of this workday).
 */
export function decidePunch(
  member: StaffMember,
  periods: readonly WorkPeriod[],
  now: Instant,
): PunchDecision {
  const { shift } = member;
  if (!shift) return { kind: 'NO_SHIFT' };

  const open = openPeriod(periods);
  let autoClosed: AutoClosedPeriod | null = null;
  if (open) {
    const closesAt = open.entryAt + AUTO_CLOSE_HOURS * MS_PER_HOUR;
    if (now < closesAt) {
      const elapsedMin = Math.floor((now - open.entryAt) / MS_PER_MINUTE);
      if (elapsedMin < MIN_MINUTES_BETWEEN_PUNCHES) {
        return {
          kind: 'ALREADY_REGISTERED',
          entryAt: open.entryAt,
          waitMin: MIN_MINUTES_BETWEEN_PUNCHES - elapsedMin,
        };
      }
      return exitOf(open.entryAt, now, shift, periods);
    }
    // Left open for too long: it closed by itself; this punch starts a new workday.
    autoClosed = { entryAt: open.entryAt, closedAt: closesAt };
  }

  if (shift.kind === 'fixed') {
    // This workday: from a little before the shift starts (people arrive early).
    const workdayFrom = sessionStart(now, shift) - EARLY_ARRIVAL_HOURS * MS_PER_HOUR;
    const done = periods.find(
      (p) => p.exitAt !== null && !p.autoClosed && p.entryAt >= workdayFrom,
    );
    if (done && done.exitAt !== null) {
      return { kind: 'DAY_COMPLETE', entryAt: done.entryAt, exitAt: done.exitAt, shift };
    }
  }
  return { kind: 'ENTRY', at: now, lateMin: lateMinutes(now, shift), shift, autoClosed };
}

/** Forced exit (staff PIN): the open period closes now, however short it is. */
export function decideForcedExit(
  member: StaffMember,
  periods: readonly WorkPeriod[],
  now: Instant,
): PunchDecision {
  const open = openPeriod(periods);
  if (!member.shift) return { kind: 'NO_SHIFT' };
  if (!open) return decidePunch(member, periods, now);
  return exitOf(open.entryAt, now, member.shift, periods);
}

function exitOf(
  entryAt: Instant,
  now: Instant,
  shift: Shift,
  periods: readonly WorkPeriod[],
): PunchDecision {
  const workedMin = minutesWorked(entryAt, now, shift);
  return {
    kind: 'EXIT',
    at: now,
    entryAt,
    workedMin,
    overtimeMin: overtimeMinutes(entryAt, now, shift),
    entryWasYesterday: !sameLocalDay(entryAt, now),
    shift,
    workedTodayMin:
      shift.kind === 'flexible' ? workedToday(periods, now, shift) + workedMin : workedMin,
  };
}
