/**
 * Phase 2 against the demo backend: students' entry and exit by badge or DNI, pickups by a
 * guardian's face (first pickup, judicial restriction), by a one-time code and by the staff.
 * TODAY is a Wednesday: Luis Rojas may only pick up on Saturdays.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { allowedOn, decideGuardianPickup } from '@/domain/pickup/pickup-rules';
import { decideStudentScan } from '@/domain/students/student-day';
import { memoryStorage, at } from './helpers';
import { openStation, show } from './station-harness';

const PEDRO = { id: 'acc-pedro', fullName: 'Pedro Gómez' };
const SATURDAY = '2026-10-10';

beforeEach(() => {
  globalThis.localStorage = memoryStorage();
});

describe('rules', () => {
  it('a student enters, then leaves alone only with permission', () => {
    const entered = [{ kind: 'ENTRY' as const, at: at('07:40'), by: 'BADGE' as const }];
    expect(decideStudentScan([], false, at('07:40')).kind).toBe('ENTRY');
    expect(decideStudentScan(entered, false, at('13:30')).kind).toBe('NEEDS_ADULT');
    expect(decideStudentScan(entered, true, at('13:30')).kind).toBe('EXIT_ALONE');
  });

  it('a judicial restriction only allows its weekdays, and wins over the rest', () => {
    const a = { guardianId: 'g', studentId: 's', dniVerified: true, allowedWeekdays: [6] };
    expect(allowedOn(a, at('13:00'))).toBe(false);
    expect(allowedOn(a, at('13:00', SATURDAY))).toBe(true);
    const guardian = { id: 'g', fullName: 'Luis Rojas', relationship: 'papá' };
    const student = {
      id: 's',
      fullName: 'V',
      classroom: '1.° A',
      dni: null,
      badgeCode: 'b',
      canLeaveAlone: false,
    };
    expect(decideGuardianPickup(guardian, [a], [student], () => true, at('13:00')).kind).toBe(
      'RESTRICTED',
    );
  });
});

describe('students at the door', () => {
  it('Sofía enters with her badge, dropped off by her mother recognized just before', async () => {
    const { station } = await openStation('07:50');
    expect(show(station, 'gua-carla')).toMatchObject({
      kind: 'GUARDIAN_DROP_OFF',
      students: [{ fullName: 'Sofía Torres' }],
    });
    expect(station.gate.scanBadge('SM-2026-0418')).toMatchObject({
      kind: 'STUDENT_ENTRY',
      student: { fullName: 'Sofía Torres' },
      droppedBy: { fullName: 'Carla Torres' },
    });
  });

  it('Mateo cannot leave alone; Diego can, once', async () => {
    const { station } = await openStation('13:30');
    expect(station.gate.scanBadge('SM-2026-0347')).toMatchObject({ kind: 'STUDENT_NEEDS_ADULT' });
    expect(station.gate.scanBadge('SM-2026-0560')).toMatchObject({
      kind: 'STUDENT_EXIT',
      pickedUpBy: null,
    });
    expect(station.gate.scanBadge('SM-2026-0560')).toMatchObject({ kind: 'STUDENT_ALREADY_LEFT' });
    expect(station.gate.scanBadge('OLD-BADGE')).toEqual({ kind: 'BADGE_UNKNOWN' });
  });

  it('without a badge, the DNI finds the student; nothing is recorded until confirmed', async () => {
    const { station } = await openStation('13:30');
    expect(station.gate.findByDni('123')).toEqual({ ok: false, error: { kind: 'INVALID_DNI' } });
    expect(station.gate.findByDni('11111111')).toEqual({ ok: false, error: { kind: 'NOT_FOUND' } });
    const found = station.gate.findByDni('73452118');
    expect(found).toMatchObject({
      ok: true,
      value: { student: { fullName: 'Diego Mamani' }, decision: { kind: 'EXIT_ALONE' } },
    });
    expect(station.sync.pendingCount()).toBe(0);
    expect(station.gate.confirmByDni('stu-diego')).toMatchObject({
      kind: 'STUDENT_EXIT',
      by: 'DNI',
    });
    expect(station.sync.pendingCount()).toBe(1);
  });
});

describe('pickup by a guardian’s face', () => {
  it('Jorge picks Mateo up; then there is nothing left to pick up', async () => {
    const { station, announced } = await openStation('13:30');
    expect(show(station, 'gua-jorge')).toMatchObject({
      kind: 'PICKUP_AUTHORIZED',
      guardian: { fullName: 'Jorge Quispe' },
      students: [{ fullName: 'Mateo Quispe' }],
    });
    expect(announced).toContain('PICKUP_AUTHORIZED');
    expect(station.gate.scanBadge('SM-2026-0347')).toMatchObject({ kind: 'STUDENT_ALREADY_LEFT' });
    expect(show(station, 'gua-jorge')).toMatchObject({ kind: 'GUARDIAN_NOTHING_TO_PICK_UP' });
  });

  it('handing over needs 65 %: a weaker match is not recognized', async () => {
    const { station } = await openStation('13:30');
    expect(
      show(station, 'gua-jorge', { candidates: [{ personId: 'gua-jorge', similarity: 0.6 }] }),
    ).toEqual({ kind: 'UNRECOGNIZED' });
  });

  it('María’s first pickup waits for the staff to check her DNI, once', async () => {
    const { station } = await openStation('13:30');
    expect(show(station, 'gua-maria')).toMatchObject({ kind: 'PICKUP_FIRST' });
    expect(station.sync.pendingCount()).toBe(0);
    expect(station.gate.handOverFirstPickup('gua-maria', PEDRO)).toMatchObject({
      kind: 'PICKUP_AUTHORIZED',
      verifiedBy: 'Pedro Gómez',
      students: [{ fullName: 'Mateo Quispe' }],
    });
    await station.sync.flush();
    await station.gate.loadDirectory();
    // Verified: on her next pickup the face is enough (Mateo already left, so nothing to pick up).
    expect(show(station, 'gua-maria')).toMatchObject({ kind: 'GUARDIAN_NOTHING_TO_PICK_UP' });
  });

  it('Luis has a judicial restriction: on Wednesday the student is held; on Saturday he picks up', async () => {
    const weekday = await openStation('13:30');
    expect(show(weekday.station, 'gua-luis')).toMatchObject({
      kind: 'PICKUP_HOLD',
      student: { fullName: 'Valentina Rojas' },
    });
    expect(weekday.station.sync.pendingCount()).toBe(0);
    const saturday = await openStation('13:30', SATURDAY);
    expect(show(saturday.station, 'gua-luis')).toMatchObject({ kind: 'PICKUP_AUTHORIZED' });
  });
});

describe('pickup with a one-time code', () => {
  it('the code shows who comes and for whom; the staff hands Valentina over', async () => {
    const { station } = await openStation('13:30');
    const check = await station.gate.checkCode('482913');
    expect(check).toMatchObject({
      ok: true,
      value: {
        info: { pickerName: 'Silvia Paredes', pickerDniLast4: '5521', generatedBy: 'Ana Torres' },
        student: { fullName: 'Valentina Rojas' },
      },
    });
    if (!check.ok) throw new Error('code');
    expect(station.gate.handOverWithCode(check.value, PEDRO)).toMatchObject({
      kind: 'STUDENT_EXIT',
      by: 'PICKUP_CODE',
      pickedUpBy: 'Silvia Paredes',
      authorizedBy: 'Pedro Gómez',
    });
    // She already left: the code no longer hands anyone over.
    expect(await station.gate.checkCode('482913')).toMatchObject({
      ok: false,
      error: { kind: 'NOT_INSIDE' },
    });
  });

  it('three wrong codes lock it for 5 minutes', async () => {
    const { station } = await openStation('13:30');
    expect(await station.gate.checkCode('12')).toEqual({
      ok: false,
      error: { kind: 'INVALID_CODE' },
    });
    expect(await station.gate.checkCode('000000')).toEqual({
      ok: false,
      error: { kind: 'WRONG_CODE' },
    });
    await station.gate.checkCode('000000');
    expect(await station.gate.checkCode('000000')).toEqual({
      ok: false,
      error: { kind: 'LOCKED', minutesLeft: 5 },
    });
    expect(await station.gate.checkCode('482913')).toMatchObject({
      ok: false,
      error: { kind: 'LOCKED' },
    });
  });
});

describe('the staff hands a student over', () => {
  it('for an unrecognized adult, choosing among the students inside', async () => {
    const { station } = await openStation('13:30');
    expect(station.gate.studentsInside().map((s) => s.fullName)).toEqual([
      'Mateo Quispe',
      'Valentina Rojas',
      'Diego Mamani',
    ]);
    expect(station.gate.handOverByStaff('stu-mateo', PEDRO)).toMatchObject({
      kind: 'STUDENT_EXIT',
      by: 'STAFF',
      authorizedBy: 'Pedro Gómez',
    });
    expect(station.gate.studentsInside()).toHaveLength(2);
  });
});

describe('without internet', () => {
  it('movements wait with the punches and go when the connection is back', async () => {
    const { station, network } = await openStation('13:30');
    network.setForcedOffline(true);
    show(station, 'gua-jorge');
    show(station, 'staff-juan');
    expect(station.sync.pendingCount()).toBe(2);
    expect(await station.sync.flush()).toBe(0);
    network.setForcedOffline(false);
    expect(await station.sync.flush()).toBe(2);
  });
});
