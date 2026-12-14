/**
 * The camera simulator: plays what the face engine would report, so the station can be tried
 * without the 2K camera. It implements the same ports as the real devices (FaceScanner, Clock,
 * Connectivity): the application cannot tell the difference.
 */
import type { FaceObservation } from '@/domain/recognition/recognition-policy';
import { CONSECUTIVE_FRAMES } from '@/domain/recognition/recognition-policy';
import { MS_PER_MINUTE, type Instant } from '@/domain/time/time';
import type { BadgeReader, Clock, Connectivity, FaceScanner } from '@/application/ports';

/** Time between two analyzed frames. */
const FRAME_MS = 140;
/** How long the face stays in front of the camera before leaving. */
const STAY_MS = 1600;

const REAL = { realScore: 0.92, liveScore: 0.88 } as const;

/** The camera, played by hand. */
export interface SimulatedCamera extends FaceScanner, BadgeReader {
  /** A student shows their badge's QR to the camera. */
  showBadge(badgeCode: string): void;
  showPerson(personId: string): void;
  showStranger(): void;
  showTwoFaces(): void;
  showPhoto(personId: string): void;
  showLookAlike(personIds: readonly [string, string]): void;
}

export function simulatedCamera(): SimulatedCamera {
  const listeners = new Set<(o: FaceObservation) => void>();
  const badgeListeners = new Set<(badgeCode: string) => void>();
  const timers: ReturnType<typeof setTimeout>[] = [];
  const emit = (o: FaceObservation) => listeners.forEach((l) => l(o));

  const EMPTY: FaceObservation = { faceCount: 0, realScore: 0, liveScore: 0, candidates: [] };

  /**
   * Whoever was in front of the camera leaves (an empty frame); the new face stays for a few
   * frames, then leaves too.
   */
  function play(observation: FaceObservation) {
    timers.splice(0).forEach(clearTimeout);
    emit(EMPTY);
    for (let i = 1; i <= CONSECUTIVE_FRAMES; i += 1) {
      timers.push(setTimeout(() => emit(observation), i * FRAME_MS));
    }
    timers.push(setTimeout(() => emit(EMPTY), STAY_MS));
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    subscribeBadges(listener) {
      badgeListeners.add(listener);
      return () => badgeListeners.delete(listener);
    },
    showBadge: (badgeCode) => badgeListeners.forEach((l) => l(badgeCode)),
    // It plays the faces by hand: it does not compare descriptors.
    useGallery: () => undefined,
    describe: () => ({ engine: 'Simulador (sin cámara)', resolution: 'Simulada, 2560 × 1440' }),
    showPerson: (personId) =>
      play({
        faceCount: 1,
        ...REAL,
        candidates: [
          { personId, similarity: 0.91 },
          { personId: '?', similarity: 0.53 },
        ],
      }),
    showStranger: () =>
      play({ faceCount: 1, ...REAL, candidates: [{ personId: '?', similarity: 0.41 }] }),
    showTwoFaces: () => play({ faceCount: 2, ...REAL, candidates: [] }),
    showPhoto: (personId) =>
      play({
        faceCount: 1,
        realScore: 0.12,
        liveScore: 0.08,
        candidates: [{ personId, similarity: 0.9 }],
      }),
    showLookAlike: ([a, b]) =>
      play({
        faceCount: 1,
        ...REAL,
        candidates: [
          { personId: a, similarity: 0.7 },
          { personId: b, similarity: 0.66 },
        ],
      }),
  };
}

/** A clock that can be moved forward, to try lateness, exits and night shifts. */
export interface SimulatedClock extends Clock {
  /** Minutes ahead of the real time. */
  offsetMinutes(): number;
  setOffsetMinutes(minutes: number): void;
  subscribe(listener: () => void): () => void;
}

export function simulatedClock(real: () => Instant = Date.now): SimulatedClock {
  let offset = 0;
  const listeners = new Set<() => void>();
  return {
    now: () => real() + offset * MS_PER_MINUTE,
    offsetMinutes: () => offset,
    setOffsetMinutes(minutes) {
      offset = minutes;
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The device's connection, with a switch to try the station without internet. */
export interface SimulatedNetwork extends Connectivity {
  setForcedOffline(offline: boolean): void;
  forcedOffline(): boolean;
}

export function simulatedNetwork(device: Connectivity): SimulatedNetwork {
  let forced = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  return {
    isOnline: () => !forced && device.isOnline(),
    subscribe(listener) {
      listeners.add(listener);
      const stop = device.subscribe(listener);
      return () => {
        listeners.delete(listener);
        stop();
      };
    },
    setForcedOffline(offline) {
      forced = offline;
      notify();
    },
    forcedOffline: () => forced,
  };
}
