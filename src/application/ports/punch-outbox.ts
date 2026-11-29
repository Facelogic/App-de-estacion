/**
 * Records waiting to reach the server. Without internet the station works anyway: each record
 * waits here and is sent, in order, when the connection is back. One outbox per kind of record
 * (staff punches, student movements).
 */
import type { MovementRecord } from './pickup-gateway';
import type { PunchRecord } from './station-gateway';

export interface Outbox<T extends { readonly id: string }> {
  add(item: T): void;
  /** Oldest first. */
  pending(): readonly T[];
  remove(id: string): void;
}

export type PunchOutbox = Outbox<PunchRecord>;
export type MovementOutbox = Outbox<MovementRecord>;
