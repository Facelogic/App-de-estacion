/**
 * The camera with its face engine: it reports what it sees, frame by frame. The real engine
 * (Human with the 2K camera) and the simulator both implement this.
 */
import type { FaceObservation } from '@/domain/recognition/recognition-policy';

/** One enrolled person the camera can recognize: their face prints (poses and learned ones). */
export interface EnrolledFace {
  readonly personId: string;
  /** Staff punch; guardians pick up students. */
  readonly kind: 'STAFF' | 'GUARDIAN';
  readonly descriptors: readonly (readonly number[])[];
}

/** The faces of the station's school, as the server stores them. */
export interface FaceGallery {
  /** The engine the descriptors were made with: they only compare within the same one. */
  readonly engine: { readonly name: string; readonly version: string };
  /** Version of the face parameters (`GET /face-parameters`) they were captured with. */
  readonly parametersVersion: number;
  readonly faces: readonly EnrolledFace[];
}

export interface FaceScanner {
  /** Calls `listener` with every analyzed frame. Returns how to stop listening. */
  subscribe(listener: (observation: FaceObservation) => void): () => void;
  /** The faces to recognize from now on (the simulator does not need them). */
  useGallery(gallery: FaceGallery): void;
  /** Technical details for the diagnostics screen. */
  describe(): { readonly engine: string; readonly resolution: string };
}
