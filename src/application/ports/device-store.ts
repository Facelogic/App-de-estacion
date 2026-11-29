/**
 * What this device keeps between restarts: the session and which station it is. A small,
 * synchronous key-value store (localStorage in the browser, memory in the tests).
 */
import type { StationSession } from './auth-gateway';
import type { StationRef } from './station-gateway';

export interface DeviceStore {
  readSession(): StationSession | null;
  writeSession(session: StationSession): void;
  clearSession(): void;
  /** The station this device is (chosen once after the first sign-in). */
  readStation(): StationRef | null;
  writeStation(station: StationRef): void;
  clearStation(): void;
}
