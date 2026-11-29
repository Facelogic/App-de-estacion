/**
 * Sends what waits on the device to the server: staff punches and student movements, each queue
 * oldest first. A queue stops at its first failure (its records keep their order) and the next
 * call tries again.
 */
import type { DeviceStore, Outbox, StationSession } from '../ports';
import { OfflineError } from '../shared/errors';

/** One queue to send, whatever its records are. */
export interface SyncQueue {
  pendingCount(): number;
  /** Sends its records in order; stops at the first one that cannot reach the server. */
  sendAll(session: StationSession): Promise<number>;
}

/** A queue made of an outbox and how each of its records reaches the server. */
export function syncQueue<T extends { readonly id: string }>(
  outbox: Outbox<T>,
  send: (session: StationSession, item: T) => Promise<void>,
): SyncQueue {
  return {
    pendingCount: () => outbox.pending().length,
    async sendAll(session) {
      let sent = 0;
      for (const item of outbox.pending()) {
        try {
          await send(session, item);
        } catch (e) {
          if (e instanceof OfflineError) break;
          throw e;
        }
        outbox.remove(item.id);
        sent += 1;
      }
      return sent;
    },
  };
}

export interface PunchSync {
  /** How many records still wait to be sent, in every queue. */
  pendingCount(): number;
  /** Sends what it can. Returns how many were sent. */
  flush(): Promise<number>;
}

export function outboxSync(queues: readonly SyncQueue[], device: DeviceStore): PunchSync {
  let flushing: Promise<number> | null = null;

  async function send(): Promise<number> {
    const session = device.readSession();
    if (!session) return 0;
    let sent = 0;
    for (const queue of queues) sent += await queue.sendAll(session);
    return sent;
  }

  return {
    pendingCount: () => queues.reduce((n, q) => n + q.pendingCount(), 0),
    // One flush at a time: a second call waits for the running one.
    flush() {
      flushing ??= send().finally(() => {
        flushing = null;
      });
      return flushing;
    },
  };
}
