/**
 * The whole station against the demo backend: sign-in, choosing the station, punching by face,
 * working offline and sending later, the forced exit with a PIN and its lock.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryStorage } from './helpers';
import { DIRECTOR, DOOR_STAFF, openStation, setup, show } from './station-harness';

beforeEach(() => {
  globalThis.localStorage = memoryStorage();
});

describe('signing in', () => {
  it('door staff opens the station with email and PIN', async () => {
    const { station } = setup();
    const r = await station.session.signIn(` ${DOOR_STAFF.email.toUpperCase()} `, DOOR_STAFF.pin);
    expect(r.ok && r.value.user.fullName).toBe('Pedro Gómez');
    expect(station.session.current()?.school.name).toBe('Colegio San Martín');
  });

  it('only door staff: the director cannot', async () => {
    const { station } = setup();
    expect(await station.session.signIn(DIRECTOR.email, DIRECTOR.pin)).toEqual({
      ok: false,
      error: { kind: 'NOT_DOOR_STAFF' },
    });
  });

  it('checks the email and the PIN before asking the server', async () => {
    const { station } = setup();
    expect(station.session.checkEmail('no-es-correo').ok).toBe(false);
    expect((await station.session.signIn(DOOR_STAFF.email, '12')).ok).toBe(false);
  });

  it('three wrong PINs lock the sign-in for 5 minutes, even with the right PIN', async () => {
    const { station, clock } = setup();
    await station.session.signIn(DOOR_STAFF.email, '00000000');
    await station.session.signIn(DOOR_STAFF.email, '00000000');
    expect(await station.session.signIn(DOOR_STAFF.email, '00000000')).toEqual({
      ok: false,
      error: { kind: 'LOCKED', minutesLeft: 5 },
    });
    expect((await station.session.signIn(DOOR_STAFF.email, DOOR_STAFF.pin)).ok).toBe(false);
    clock.setOffsetMinutes(6);
    expect((await station.session.signIn(DOOR_STAFF.email, DOOR_STAFF.pin)).ok).toBe(true);
  });

  it('without internet it says so', async () => {
    const { station, network } = setup();
    network.setForcedOffline(true);
    expect(await station.session.signIn(DOOR_STAFF.email, DOOR_STAFF.pin)).toEqual({
      ok: false,
      error: { kind: 'OFFLINE' },
    });
  });
});

describe('punching by face', () => {
  it('Juan enters on time, then leaves: the punches reach the server', async () => {
    const { station, clock, announced } = await openStation('07:24');
    expect(show(station, 'staff-juan')).toMatchObject({ kind: 'ENTRY', lateMin: 0 });
    clock.setOffsetMinutes(6 * 60 + 17);
    expect(show(station, 'staff-juan')).toMatchObject({ kind: 'EXIT', workedMin: 377 });
    expect(announced).toEqual(['ENTRY', 'EXIT']);
    expect(station.sync.pendingCount()).toBe(2);
    expect(await station.sync.flush()).toBe(2);
    expect(station.sync.pendingCount()).toBe(0);
  });

  it('back before 10 minutes it is already registered; two faces or a photo punch nothing', async () => {
    const { station, clock } = await openStation('07:24');
    show(station, 'staff-juan');
    clock.setOffsetMinutes(5);
    expect(show(station, 'staff-juan')).toMatchObject({ kind: 'ALREADY_REGISTERED', waitMin: 5 });
    expect(show(station, 'staff-carmen', { faceCount: 2 })).toEqual({ kind: 'MULTIPLE_FACES' });
    expect(show(station, 'staff-carmen', { realScore: 0.1 })).toEqual({ kind: 'SPOOF' });
    expect(show(station, 'nobody')).toEqual({ kind: 'UNRECOGNIZED' });
    expect(station.sync.pendingCount()).toBe(1);
  });

  it('Elena has no shift: nothing is punched', async () => {
    const { station } = await openStation('07:35');
    expect(show(station, 'staff-elena')).toMatchObject({ kind: 'NO_SHIFT' });
    expect(station.sync.pendingCount()).toBe(0);
  });

  it('Hugo, the night watchman, entered yesterday and leaves this morning', async () => {
    const { station } = await openStation('07:04');
    expect(show(station, 'staff-hugo')).toMatchObject({ kind: 'EXIT', entryWasYesterday: true });
  });
});

describe('without internet', () => {
  it('punches anyway; the punches wait and are sent when the connection is back', async () => {
    const { station, network } = await openStation('07:24');
    network.setForcedOffline(true);
    expect(show(station, 'staff-juan')).toMatchObject({ kind: 'ENTRY' });
    expect(await station.sync.flush()).toBe(0);
    expect(station.sync.pendingCount()).toBe(1);
    expect(await station.desk.loadRoster()).toMatchObject({ fromCache: true });
    network.setForcedOffline(false);
    expect(await station.sync.flush()).toBe(1);
  });
});

describe('forced exit with the door staff PIN', () => {
  it('closes the entry right away and says who authorized it', async () => {
    const { station, clock } = await openStation('07:24');
    show(station, 'staff-juan');
    clock.setOffsetMinutes(7);
    const r = await station.desk.forceExit('staff-juan', DOOR_STAFF.pin);
    expect(r).toMatchObject({
      ok: true,
      value: { kind: 'EXIT', workedMin: 7, authorizedBy: 'Pedro Gómez' },
    });
  });

  it('a wrong PIN is refused; three lock it', async () => {
    const { station } = await openStation('07:24');
    show(station, 'staff-juan');
    expect(await station.desk.forceExit('staff-juan', '00000000')).toEqual({
      ok: false,
      error: { kind: 'WRONG_PIN' },
    });
    await station.desk.forceExit('staff-juan', '00000000');
    expect(await station.desk.forceExit('staff-juan', '00000000')).toEqual({
      ok: false,
      error: { kind: 'LOCKED', minutesLeft: 5 },
    });
    expect((await station.staff.unlock(DOOR_STAFF.pin)).ok).toBe(false);
  });
});

describe('diagnostics', () => {
  it('shows the last recognition and the thresholds', async () => {
    const { station } = await openStation('07:24');
    show(station, 'staff-juan');
    const snap = station.diagnostics();
    expect(snap.last).toMatchObject({ outcome: 'ENTRY', personName: 'Juan Ríos', similarity: 0.9 });
    expect(snap.thresholds).toMatchObject({ minSimilarity: 0.55, consecutiveFrames: 3 });
    expect(snap.enrolledPeople).toBe(6);
    expect(snap.stationName).toBe('Puerta principal');
  });
});
