/**
 * The composition root: which adapter plays each port.
 * - With `VITE_API_URL`, the real API; without it, the demo backend inside the browser.
 * - Until the real camera engine is in, the camera is the simulator (and so are the clock and
 *   the network switch, to try lateness, exits and working offline). `VITE_SIMULATOR=false`
 *   hides its panel.
 */
import { createStation, type Station } from '@/application/create-station';
import { fetchApiClient } from '@/adapters/driven/http/api-client';
import { httpAuthGateway, httpStationGateway } from '@/adapters/driven/http/http-gateways';
import { httpPickupGateway } from '@/adapters/driven/http/pickup-http';
import { demoBackend } from '@/adapters/driven/mock/demo-backend';
import { browserConnectivity, cryptoIds } from '@/adapters/driven/runtime/browser-runtime';
import { speechAnnouncer } from '@/adapters/driven/runtime/speech-announcer';
import {
  simulatedCamera,
  simulatedClock,
  simulatedNetwork,
  type SimulatedCamera,
  type SimulatedClock,
  type SimulatedNetwork,
} from '@/adapters/driven/simulator/simulator';
import {
  localAttendanceLog,
  localDeviceStore,
  localMovementOutbox,
  localPunchOutbox,
  localRosterCache,
  localSchoolCache,
  localStudentLog,
} from '@/adapters/driven/storage/local-stores';

/** The simulator's controls, for its panel; null when it is hidden. */
export interface SimulatorControls {
  readonly camera: SimulatedCamera;
  readonly clock: SimulatedClock;
  readonly network: SimulatedNetwork;
}

const apiUrl = import.meta.env.VITE_API_URL?.trim() ?? '';
const storage = window.localStorage;
const clock = simulatedClock();
const network = simulatedNetwork(browserConnectivity(window));
const camera = simulatedCamera();
const api = apiUrl ? fetchApiClient(apiUrl) : null;
const backend = api
  ? {
      auth: httpAuthGateway(api),
      gateway: httpStationGateway(api),
      pickups: httpPickupGateway(api),
    }
  : demoBackend(storage, clock, network);

export const usingDemoBackend = !apiUrl;

export const station: Station = createStation({
  auth: backend.auth,
  gateway: backend.gateway,
  pickups: backend.pickups,
  device: localDeviceStore(storage),
  roster: localRosterCache(storage),
  log: localAttendanceLog(storage),
  outbox: localPunchOutbox(storage),
  school: localSchoolCache(storage),
  studentLog: localStudentLog(storage),
  movements: localMovementOutbox(storage),
  clock,
  ids: cryptoIds,
  announcer: speechAnnouncer(window.speechSynthesis),
  connectivity: network,
  scanner: camera,
  badges: camera,
});

export const simulator: SimulatorControls | null =
  import.meta.env.VITE_SIMULATOR === 'false' ? null : { camera, clock, network };
