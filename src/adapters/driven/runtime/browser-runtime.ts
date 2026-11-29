/** The device the station runs on: its clock, random ids and its network connection. */
import type { Clock, Connectivity, IdGenerator } from '@/application/ports';

export const systemClock: Clock = { now: () => Date.now() };

export const cryptoIds: IdGenerator = { newId: () => crypto.randomUUID() };

/** `navigator.onLine` and its online/offline events. */
export function browserConnectivity(win: Window): Connectivity {
  return {
    isOnline: () => win.navigator.onLine,
    subscribe(listener) {
      win.addEventListener('online', listener);
      win.addEventListener('offline', listener);
      return () => {
        win.removeEventListener('online', listener);
        win.removeEventListener('offline', listener);
      };
    },
  };
}
