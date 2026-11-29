/**
 * The camera with its face engine: it reports what it sees, frame by frame. The real engine
 * (Human with the 2K camera) and the simulator both implement this.
 */
import type { FaceObservation } from '@/domain/recognition/recognition-policy';

export interface FaceScanner {
  /** Calls `listener` with every analyzed frame. Returns how to stop listening. */
  subscribe(listener: (observation: FaceObservation) => void): () => void;
  /** Technical details for the diagnostics screen. */
  describe(): { readonly engine: string; readonly resolution: string };
}
