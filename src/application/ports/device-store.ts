/**
 * What this device keeps between restarts: the session, which station it is and the service
 * it is giving. A small, synchronous key-value store (localStorage in the browser, memory in the tests).
 */
import type { StationService } from '@/domain/station/station-service';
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
  /** The service chosen in the menu; null when there is none. */
  readService(): StationService | null;
  writeService(service: StationService): void;
  clearService(): void;
}
