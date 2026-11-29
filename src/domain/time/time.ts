/**
 * Date and time handling without reading the system clock.
 *
 * An instant is a number: milliseconds since 1970-01-01 UTC. "Wall clock" time is computed
 * with the zone offset. Peru has not used daylight saving time since 1994, so Lima is fixed UTC-5.
 * If we ever operate in a country with daylight saving time, `Zone` must be replaced by an
 * implementation with rules; nothing else in the domain changes.
 */

/** Milliseconds since 1970-01-01T00:00:00Z. */
export type Instant = number;

export interface Zone {
  readonly name: string;
  /** Minutes to add to UTC to get local time (Lima: -300). */
  readonly offsetMin: number;
}

export const LIMA_ZONE: Zone = { name: 'America/Lima', offsetMin: -300 };

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
export const MINUTES_PER_DAY = 1440;

export interface LocalDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  /** Minutes since local midnight, 0 to 1439. */
  readonly minuteOfDay: number;
  /** 0 = Sunday, 6 = Saturday. */
  readonly weekday: number;
  /** Date in YYYY-MM-DD format. */
  readonly ymd: string;
}

// Howard Hinnant's civil-day algorithms: convert date ↔ days since 1970 without `Date`.
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(days: number): { year: number; month: number; day: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year)}-${pad2(month)}-${pad2(day)}`;
}

function readYmd(ymd: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) throw new Error(`Invalid date: ${ymd}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const round = civilFromDays(daysFromCivil(year, month, day));
  if (round.month !== month || round.day !== day) throw new Error(`Invalid date: ${ymd}`);
  return { year, month, day };
}

/** Converts an instant to the zone's wall-clock date and time. */
export function toLocal(t: Instant, zone: Zone = LIMA_ZONE): LocalDate {
  const localMs = t + zone.offsetMin * MS_PER_MINUTE;
  const days = Math.floor(localMs / MS_PER_DAY);
  const msOfDay = localMs - days * MS_PER_DAY;
  const { year, month, day } = civilFromDays(days);
  return {
    year,
    month,
    day,
    minuteOfDay: Math.floor(msOfDay / MS_PER_MINUTE),
    weekday: (((days + 4) % 7) + 7) % 7,
    ymd: formatYmd(year, month, day),
  };
}

/** Instant at which the zone shows `ymd` at `minuteOfDay` (may be ≥ 1440 or negative). */
export function fromLocal(ymd: string, minuteOfDay: number, zone: Zone = LIMA_ZONE): Instant {
  const { year, month, day } = readYmd(ymd);
  return (
    daysFromCivil(year, month, day) * MS_PER_DAY +
    minuteOfDay * MS_PER_MINUTE -
    zone.offsetMin * MS_PER_MINUTE
  );
}

export function addDays(ymd: string, n: number): string {
  const { year, month, day } = readYmd(ymd);
  const r = civilFromDays(daysFromCivil(year, month, day) + n);
  return formatYmd(r.year, r.month, r.day);
}

/** "07:30" → 450. Throws if the text is not a valid time. */
export function hhmmToMinutes(hhmm: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error(`Invalid time: ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function isValidTime(hhmm: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(hhmm);
}

/** 450 → "07:30". Normalizes values outside 0–1439 into the day. */
export function minutesToHhmm(minutes: number): string {
  const m = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

/** Local "HH:MM" time of an instant. */
export function localTime(t: Instant, zone: Zone = LIMA_ZONE): string {
  return minutesToHhmm(toLocal(t, zone).minuteOfDay);
}

/** 377 → "6 h 17 min". */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${String(m)} min`;
  if (m === 0) return `${String(h)} h`;
  return `${String(h)} h ${String(m)} min`;
}

export function minutesBetween(from: Instant, to: Instant): number {
  return Math.floor((to - from) / MS_PER_MINUTE);
}
