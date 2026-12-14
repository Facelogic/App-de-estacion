/**
 * Staff shifts: workday, break, tolerance, lateness and overtime.
 *
 * Same rules as the panel (Administrador, `src/domain/rules/shifts.ts`), taken from MKB, which
 * already worked in production. If a rule changes, it must change in both places.
 */
import {
  LIMA_ZONE,
  MINUTES_PER_DAY,
  addDays,
  fromLocal,
  hhmmToMinutes,
  minutesBetween,
  toLocal,
  type Instant,
  type Zone,
} from '../time/time';

export interface FixedShift {
  readonly kind: 'fixed';
  /** Id of the shift in the API (none in the demo). */
  readonly id?: string | undefined;
  readonly name: string;
  /** Start time "HH:MM". */
  readonly start: string;
  /** End time "HH:MM". If it is less than or equal to `start`, the shift crosses midnight. */
  readonly end: string;
  readonly mealBreak?: {
    readonly start: string;
    readonly end: string;
    /** Minutes deducted. If missing, the whole break is deducted. */
    readonly deductionMin?: number | undefined;
  };
  /** Minutes after the start during which there is no lateness yet. */
  readonly toleranceMin: number;
  readonly countOvertimeHours: boolean;
}

/** No schedule: comes and goes at any time, several times a day. Only adds up hours. */
export interface FlexibleShift {
  readonly kind: 'flexible';
  readonly id?: string | undefined;
  readonly name: string;
}

export type Shift = FixedShift | FlexibleShift;

/** Overtime only counts once the time worked exceeds the effective workday by this margin. */
export const OVERTIME_THRESHOLD_MIN = 60;

const cyclicDuration = (start: number, end: number): number =>
  end > start ? end - start : MINUTES_PER_DAY - start + end;

export function crossesMidnight(shift: Shift): boolean {
  if (shift.kind === 'flexible') return false;
  return hhmmToMinutes(shift.end) <= hhmmToMinutes(shift.start);
}

/** Scheduled presence, from start to end, in minutes. */
export function grossDurationMin(shift: Shift): number {
  if (shift.kind === 'flexible') return 0;
  return cyclicDuration(hhmmToMinutes(shift.start), hhmmToMinutes(shift.end));
}

export function breakMin(shift: Shift): number {
  if (shift.kind === 'flexible' || !shift.mealBreak) return 0;
  if (shift.mealBreak.deductionMin !== undefined) return Math.max(0, shift.mealBreak.deductionMin);
  return cyclicDuration(hhmmToMinutes(shift.mealBreak.start), hhmmToMinutes(shift.mealBreak.end));
}

/** Effective workday = presence − break. It is the basis for overtime. */
export function effectiveWorkMin(shift: Shift): number {
  return Math.max(0, grossDurationMin(shift) - breakMin(shift));
}

/**
 * Instant at which the shift session matching `now` started. If the shift crosses midnight and
 * it is early morning, the session started the previous day.
 */
export function sessionStart(now: Instant, shift: FixedShift, zone: Zone = LIMA_ZONE): Instant {
  const local = toLocal(now, zone);
  const start = hhmmToMinutes(shift.start);
  const today = fromLocal(local.ymd, start, zone);
  if (crossesMidnight(shift) && now < today) return fromLocal(addDays(local.ymd, -1), start, zone);
  return today;
}

/** Lateness that counts: the delay after the start minus the tolerance (MKB rule). */
export function lateMinutes(now: Instant, shift: Shift, zone: Zone = LIMA_ZONE): number {
  if (shift.kind === 'flexible') return 0;
  const delay = Math.round((now - sessionStart(now, shift, zone)) / 60_000);
  return delay > shift.toleranceMin ? delay - shift.toleranceMin : 0;
}

/** Minutes worked between an entry and its exit, deducting the shift break. */
export function minutesWorked(entry: Instant, exit: Instant, shift: Shift): number {
  return Math.max(0, minutesBetween(entry, exit) - breakMin(shift));
}

/** Overtime in minutes. Zero if the shift does not count it or the threshold was not exceeded. */
export function overtimeMinutes(
  entry: Instant,
  exit: Instant,
  shift: Shift,
  thresholdMin: number = OVERTIME_THRESHOLD_MIN,
): number {
  if (shift.kind === 'flexible' || !shift.countOvertimeHours) return 0;
  const workday = effectiveWorkMin(shift);
  if (workday === 0) return 0;
  const worked = minutesWorked(entry, exit, shift);
  return worked < workday + thresholdMin ? 0 : worked - workday;
}
