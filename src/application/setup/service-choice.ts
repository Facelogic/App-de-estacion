/**
 * Which service the station is giving. It is remembered, so a device that restarts by itself
 * keeps working without anybody at the menu; signing in or out, or changing the station,
 * forgets it and the menu is shown.
 */
import type { StationService } from '@/domain/station/station-service';
import type { DeviceStore } from '../ports';

export interface ServiceChoice {
  /** Null: nothing chosen yet, the menu is shown. */
  current(): StationService | null;
  choose(service: StationService): void;
}

export function serviceChoice(device: DeviceStore): ServiceChoice {
  return {
    current: () => device.readService(),
    choose: (service) => device.writeService(service),
  };
}
