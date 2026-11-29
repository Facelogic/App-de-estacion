/** Shared test fixtures: times in Lima and the wireframe's people and shifts. */
import type { FixedShift, FlexibleShift } from '@/domain/shifts/shift';
import type { StaffMember } from '@/domain/staff/staff-member';
import { addDays, fromLocal, type Instant } from '@/domain/time/time';

/** Wednesday 07/10/2026 in Lima. */
export const TODAY = '2026-10-07';
export const YESTERDAY = addDays(TODAY, -1);

/** Instant at a Lima time ("07:43") on `ymd`. */
export function at(hhmm: string, ymd: string = TODAY): Instant {
  const [h, m] = hhmm.split(':').map(Number);
  return fromLocal(ymd, (h ?? 0) * 60 + (m ?? 0));
}

export const MORNING_TEACHERS: FixedShift = {
  kind: 'fixed',
  name: 'Mañana docentes',
  start: '07:30',
  end: '13:30',
  toleranceMin: 10,
  countOvertimeHours: true,
};

export const NIGHT_WATCH: FixedShift = {
  kind: 'fixed',
  name: 'Vigilancia nocturna',
  start: '19:00',
  end: '07:00',
  mealBreak: { start: '00:00', end: '00:30' },
  toleranceMin: 5,
  countOvertimeHours: false,
};

export const FLEXIBLE: FlexibleShift = { kind: 'flexible', name: 'Marcado libre' };

const person = (id: string, fullName: string, shift: StaffMember['shift']): StaffMember => ({
  id,
  fullName,
  firstName: fullName.split(' ')[0] ?? fullName,
  shift,
});

export const JUAN = person('juan', 'Juan Ríos', MORNING_TEACHERS);
export const CARMEN = person('carmen', 'Carmen Salas', MORNING_TEACHERS);
export const HUGO = person('hugo', 'Hugo Paredes', NIGHT_WATCH);
export const ROSA = person('rosa', 'Rosa Medina', FLEXIBLE);
export const ELENA = person('elena', 'Elena Vargas', null);

/** localStorage for Node. */
export function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}
