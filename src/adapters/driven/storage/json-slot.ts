/**
 * One JSON value under one key of a `Storage` (localStorage in the browser). Reading a missing
 * or broken value gives the fallback; a full or blocked storage does not stop the station.
 */
export interface JsonSlot<T> {
  read(): T;
  write(value: T): void;
  clear(): void;
}

export function jsonSlot<T>(storage: Storage, key: string, fallback: () => T): JsonSlot<T> {
  return {
    read() {
      try {
        const raw = storage.getItem(key);
        return raw === null ? fallback() : (JSON.parse(raw) as T);
      } catch {
        return fallback();
      }
    },
    write(value) {
      try {
        storage.setItem(key, JSON.stringify(value));
      } catch {
        // Without storage the station keeps working until it restarts.
      }
    },
    clear() {
      try {
        storage.removeItem(key);
      } catch {
        // Nothing to clear.
      }
    },
  };
}
