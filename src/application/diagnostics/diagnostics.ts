/**
 * The technical diagnostics, hidden from the staff: support opens it with a PIN to check the
 * recognition on site (wireframe "Diagnóstico técnico").
 */
import {
  CONSECUTIVE_FRAMES,
  MIN_LIVENESS,
  MIN_MARGIN,
  MIN_SIMILARITY,
} from '@/domain/recognition/recognition-policy';
import type { Instant } from '@/domain/time/time';
import type { AttendanceDesk, LastRecognition } from '../attendance/attendance-desk';
import type { PunchSync } from '../attendance/punch-sync';
import type { Clock, Connectivity, DeviceStore, FaceScanner } from '../ports';

export interface DiagnosticsSnapshot {
  readonly last: LastRecognition | null;
  readonly thresholds: {
    readonly minSimilarity: number;
    readonly minMargin: number;
    readonly minLiveness: number;
    readonly consecutiveFrames: number;
  };
  readonly engine: string;
  readonly resolution: string;
  readonly enrolledPeople: number;
  readonly systemTime: Instant;
  readonly online: boolean;
  readonly pendingPunches: number;
  readonly stationName: string | null;
}

export function diagnostics(
  desk: AttendanceDesk,
  sync: PunchSync,
  scanner: FaceScanner,
  connectivity: Connectivity,
  clock: Clock,
  device: DeviceStore,
): () => DiagnosticsSnapshot {
  return () => {
    const { engine, resolution } = scanner.describe();
    return {
      last: desk.lastRecognition(),
      thresholds: {
        minSimilarity: MIN_SIMILARITY,
        minMargin: MIN_MARGIN,
        minLiveness: MIN_LIVENESS,
        consecutiveFrames: CONSECUTIVE_FRAMES,
      },
      engine,
      resolution,
      enrolledPeople: desk.rosterSize(),
      systemTime: clock.now(),
      online: connectivity.isOnline(),
      pendingPunches: sync.pendingCount(),
      stationName: device.readStation()?.name ?? null,
    };
  };
}
