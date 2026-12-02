/**
 * The demo school: the people and shifts of the wireframe, two stations and the accounts to
 * sign in with. Only the demo backend uses it.
 */
import type { FixedShift, FlexibleShift } from '@/domain/shifts/shift';
import type { StaffMember } from '@/domain/staff/staff-member';
import type { Guardian, PickupAuthorization, Student } from '@/domain/students/student';
import type { Role } from '@/domain/security/account';
import type { SchoolRef, StationRef } from '@/application/ports';

export const DEMO_SCHOOL: SchoolRef = {
  id: 'school-sm',
  name: 'Colegio San Martín',
  slug: 'sanmartin',
};

export const DEMO_STATIONS: readonly StationRef[] = [
  { id: 'station-sm-01', name: 'Puerta principal', code: 'EST-SM-01' },
  { id: 'station-sm-02', name: 'Puerta de inicial', code: 'EST-SM-02' },
];

export interface DemoAccount {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly pin: string;
  readonly role: Role;
}

/** Door staff signs in to the station; the director cannot (not door staff). */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: 'acc-pedro',
    fullName: 'Pedro Gómez',
    email: 'pgomez@sanmartin.edu.pe',
    pin: '24681012',
    role: 'DOOR_STAFF',
  },
  {
    id: 'acc-raul',
    fullName: 'Raúl Gutiérrez',
    email: 'rgutierrez@sanmartin.edu.pe',
    pin: '13579024',
    role: 'APP_ADMIN',
  },
];

const MORNING_TEACHERS: FixedShift = {
  kind: 'fixed',
  name: 'Mañana docentes',
  start: '07:30',
  end: '13:30',
  toleranceMin: 10,
  countOvertimeHours: true,
};

const DOOR_SHIFT: FixedShift = {
  kind: 'fixed',
  name: 'Puerta',
  start: '06:45',
  end: '15:15',
  mealBreak: { start: '12:00', end: '12:30' },
  toleranceMin: 0,
  countOvertimeHours: true,
};

const NIGHT_WATCH: FixedShift = {
  kind: 'fixed',
  name: 'Vigilancia nocturna',
  start: '19:00',
  end: '07:00',
  mealBreak: { start: '00:00', end: '00:30' },
  toleranceMin: 5,
  countOvertimeHours: false,
};

const FLEXIBLE: FlexibleShift = { kind: 'flexible', name: 'Marcado libre' };

const member = (id: string, fullName: string, shift: StaffMember['shift']): StaffMember => ({
  id,
  fullName,
  firstName: fullName.split(' ')[0] ?? fullName,
  shift,
});

export const DEMO_STAFF: readonly StaffMember[] = [
  member('staff-juan', 'Juan Ríos', MORNING_TEACHERS),
  member('staff-carmen', 'Carmen Salas', MORNING_TEACHERS),
  member('staff-hugo', 'Hugo Paredes', NIGHT_WATCH),
  member('staff-rosa', 'Rosa Medina', FLEXIBLE),
  member('staff-elena', 'Elena Vargas', null),
  member('staff-pedro', 'Pedro Gómez', DOOR_SHIFT),
];

// ───────── Phase 2: students and the adults who pick them up ─────────

export const DEMO_STUDENTS: readonly Student[] = [
  {
    id: 'stu-mateo',
    fullName: 'Mateo Quispe',
    classroom: '3.° B',
    dni: '73452101',
    badgeCode: 'SM-2026-0347',
    canLeaveAlone: false,
  },
  {
    id: 'stu-valentina',
    fullName: 'Valentina Rojas',
    classroom: '1.° A',
    dni: '74125896',
    badgeCode: 'SM-2026-0102',
    canLeaveAlone: false,
  },
  {
    id: 'stu-diego',
    fullName: 'Diego Mamani',
    classroom: '5.° C',
    dni: '73452118',
    badgeCode: 'SM-2026-0560',
    canLeaveAlone: true,
  },
  {
    id: 'stu-sofia',
    fullName: 'Sofía Torres',
    classroom: '4.° B',
    dni: '75896321',
    badgeCode: 'SM-2026-0418',
    canLeaveAlone: false,
  },
];

export const DEMO_GUARDIANS: readonly Guardian[] = [
  { id: 'gua-jorge', fullName: 'Jorge Quispe', relationship: 'papá' },
  { id: 'gua-maria', fullName: 'María López', relationship: 'mamá' },
  { id: 'gua-ana', fullName: 'Ana Torres', relationship: 'mamá' },
  { id: 'gua-luis', fullName: 'Luis Rojas', relationship: 'papá' },
  { id: 'gua-carla', fullName: 'Carla Torres', relationship: 'mamá' },
];

const SATURDAY = 6;

export const DEMO_AUTHORIZATIONS: readonly PickupAuthorization[] = [
  { guardianId: 'gua-jorge', studentId: 'stu-mateo', dniVerified: true, allowedWeekdays: null },
  // First pickup: the staff checks her DNI once.
  { guardianId: 'gua-maria', studentId: 'stu-mateo', dniVerified: false, allowedWeekdays: null },
  { guardianId: 'gua-ana', studentId: 'stu-valentina', dniVerified: true, allowedWeekdays: null },
  // Judicial restriction: only on Saturdays.
  {
    guardianId: 'gua-luis',
    studentId: 'stu-valentina',
    dniVerified: true,
    allowedWeekdays: [SATURDAY],
  },
  { guardianId: 'gua-carla', studentId: 'stu-sofia', dniVerified: true, allowedWeekdays: null },
];

/** Students already in at the start of the demo day (Sofía has not arrived). */
export const DEMO_ENTERED_AT_0740 = ['stu-mateo', 'stu-valentina', 'stu-diego'] as const;

export interface DemoPickupCode {
  readonly code: string;
  readonly studentId: string;
  readonly pickerName: string;
  readonly pickerDniLast4: string;
  readonly generatedBy: string;
}

/** Made by Ana Torres in the app so that Silvia Paredes picks Valentina up. */
export const DEMO_CODES: readonly DemoPickupCode[] = [
  {
    code: '482913',
    studentId: 'stu-valentina',
    pickerName: 'Silvia Paredes',
    pickerDniLast4: '5521',
    generatedBy: 'Ana Torres',
  },
];
