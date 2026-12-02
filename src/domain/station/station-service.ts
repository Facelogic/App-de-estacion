/**
 * What the station is doing at the door, chosen in its menu:
 * - STAFF_ATTENDANCE: only the staff's entries and exits;
 * - STUDENT_PICKUP: only students and the adults who pick them up;
 * - FULL_DOOR: both at once.
 */
export const STATION_SERVICES = ['STAFF_ATTENDANCE', 'STUDENT_PICKUP', 'FULL_DOOR'] as const;

export type StationService = (typeof STATION_SERVICES)[number];

export const isStationService = (value: unknown): value is StationService =>
  (STATION_SERVICES as readonly unknown[]).includes(value);

/** Whether a staff member's face punches. */
export const attendsStaff = (service: StationService) => service !== 'STUDENT_PICKUP';

/** Whether badges, guardians, DNI and pickup codes work. */
export const attendsStudents = (service: StationService) => service !== 'STAFF_ATTENDANCE';

/** Where the students' screens (DNI, pickup code) open: the current service if it has them. */
export const serviceForStudents = (current: StationService | null): StationService =>
  current && attendsStudents(current) ? current : 'STUDENT_PICKUP';
