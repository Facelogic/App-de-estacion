/**
 * Which station this device is. Chosen once, after the first sign-in, among the stations the
 * panel registered for the school; with a single one, it is chosen by itself.
 */
import type { DeviceStore, StationGateway, StationRef, StationSession } from '../ports';

export interface StationSetup {
  current(): StationRef | null;
  /** The school's stations; with exactly one, it is chosen right away. */
  available(session: StationSession): Promise<readonly StationRef[]>;
  choose(station: StationRef): void;
  /** Forget the station (when the device moves to another door). */
  reset(): void;
}

export function stationSetup(gateway: StationGateway, device: DeviceStore): StationSetup {
  return {
    current: () => device.readStation(),
    async available(session) {
      const stations = await gateway.stations(session);
      const [only] = stations;
      if (only && stations.length === 1) device.writeStation(only);
      return stations;
    },
    choose: (station) => device.writeStation(station),
    reset() {
      device.clearStation();
      device.clearService();
    },
  };
}
