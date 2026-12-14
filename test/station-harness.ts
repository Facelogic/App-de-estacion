/**
 * A whole station for the tests: the demo backend (no latency), the device's stores in memory,
 * a clock fixed at a Lima time and a network switch. `show` plays a face to the camera.
 */
import { expect } from 'vitest';
import { createStation, type Station } from '@/application/create-station';
import type { StationEvent } from '@/application/attendance/station-event';
import type { Connectivity, FaceScanner } from '@/application/ports';
import type { FaceObservation } from '@/domain/recognition/recognition-policy';
import { demoBackend } from '@/adapters/driven/mock/demo-backend';
import { simulatedClock, simulatedNetwork } from '@/adapters/driven/simulator/simulator';
import {
  localAttendanceLog,
  localDeviceStore,
  localMovementOutbox,
  localPunchOutbox,
  localRosterCache,
  localSchoolCache,
  localStudentLog,
} from '@/adapters/driven/storage/local-stores';
import { TODAY, at, memoryStorage } from './helpers';

export const DOOR_STAFF = { email: 'pgomez@sanmartin.edu.pe', pin: '24681012' };
export const DIRECTOR = { email: 'rgutierrez@sanmartin.edu.pe', pin: '13579024' };

const alwaysOnline: Connectivity = { isOnline: () => true, subscribe: () => () => undefined };
const noCamera: FaceScanner = {
  subscribe: () => () => undefined,
  useGallery: () => undefined,
  describe: () => ({ engine: 'test', resolution: '-' }),
};

/** A station at `time` of `ymd` (Lima), not signed in yet. */
export function setup(time = '07:24', ymd = TODAY) {
  const storage = memoryStorage();
  const clock = simulatedClock(() => at(time, ymd));
  const network = simulatedNetwork(alwaysOnline);
  const announced: StationEvent['kind'][] = [];
  const backend = demoBackend(storage, clock, network, 0);
  const station: Station = createStation({
    ...backend,
    device: localDeviceStore(storage),
    roster: localRosterCache(storage),
    log: localAttendanceLog(storage),
    outbox: localPunchOutbox(storage),
    school: localSchoolCache(storage),
    studentLog: localStudentLog(storage),
    movements: localMovementOutbox(storage),
    clock,
    ids: { newId: () => crypto.randomUUID() },
    announcer: { announce: (e) => announced.push(e.kind) },
    connectivity: network,
    scanner: noCamera,
    badges: { subscribeBadges: () => () => undefined },
  });
  return { station, clock, network, announced };
}

/** The same face, three frames in a row, then it leaves: what the camera reports. */
export function show(
  station: Station,
  personId: string,
  extra: Partial<FaceObservation> = {},
): StationEvent | null {
  const face: FaceObservation = {
    faceCount: 1,
    realScore: 0.9,
    liveScore: 0.9,
    candidates: [{ personId, similarity: 0.9 }],
    ...extra,
  };
  let event: StationEvent | null = null;
  for (let i = 0; i < 3; i += 1) event = station.desk.handleFrame(face) ?? event;
  station.desk.handleFrame({ faceCount: 0, realScore: 0, liveScore: 0, candidates: [] });
  return event;
}

/** A station signed in by door staff, on its first station, with its lists loaded. */
export async function openStation(time?: string, ymd?: string) {
  const ctx = setup(time, ymd);
  const signed = await ctx.station.session.signIn(DOOR_STAFF.email, DOOR_STAFF.pin);
  expect(signed.ok).toBe(true);
  const session = ctx.station.session.current();
  if (!session) throw new Error('no session');
  const [first] = await ctx.station.setup.available(session);
  if (!first) throw new Error('no station');
  ctx.station.setup.choose(first);
  await ctx.station.desk.loadRoster();
  await ctx.station.gate.loadDirectory();
  return ctx;
}
