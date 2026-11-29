/** What the station needs from the device it runs on: time, ids, voice and the network. */
import type { Instant } from '@/domain/time/time';
import type { StationEvent } from '../attendance/station-event';

export interface Clock {
  now(): Instant;
}

export interface IdGenerator {
  newId(): string;
}

/** Says out loud what happened at the door ("Buenos días, Juan"). */
export interface Announcer {
  announce(event: StationEvent): void;
}

/** Whether the device has a network connection, and when it changes. */
export interface Connectivity {
  isOnline(): boolean;
  subscribe(listener: () => void): () => void;
}
