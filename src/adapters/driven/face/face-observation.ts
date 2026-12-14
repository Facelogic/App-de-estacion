/**
 * What the camera saw in one frame → what the station's rules read (`FaceObservation`). Pure:
 * the face engine measures, this compares the face with the enrolled ones.
 */
import type { FaceGallery } from '@/application/ports';
import type { FaceCapture, FaceObservation } from '@/domain/recognition/recognition-policy';

/** The engine the station runs. Descriptors of another version are not comparable. */
export const ENGINE = { name: 'human', version: '3.3.6' } as const;

/** One face in the frame, as the engine measured it. */
export interface FaceReading {
  readonly detectionScore: number;
  /** Width of the face over the width of the frame, 0 to 1. */
  readonly faceWidth: number;
  /** Head turn in degrees; null when unknown. */
  readonly yaw: number | null;
  /** Average light of the face, 0 to 255; null when unknown. */
  readonly brightness: number | null;
  readonly real: number | null;
  readonly live: number | null;
  readonly descriptor: readonly number[] | null;
}

/** Similarity of two descriptors, 0 to 1 (Human's: above 0.5 it may be the same person). */
export type Similarity = (a: readonly number[], b: readonly number[]) => number;

/** The most similar people the station considers. */
const CANDIDATES = 3;

export const EMPTY_OBSERVATION: FaceObservation = {
  faceCount: 0,
  realScore: 0,
  liveScore: 0,
  candidates: [],
};

/** Whether the gallery's descriptors can be compared with the ones this engine makes. */
export const sameEngine = (gallery: FaceGallery) =>
  gallery.engine.name === ENGINE.name && gallery.engine.version === ENGINE.version;

/** Each enrolled person's best similarity to `descriptor`, best first. */
function rank(descriptor: readonly number[], gallery: FaceGallery, similarity: Similarity) {
  return gallery.faces
    .map((face) => ({
      personId: face.personId,
      similarity: Math.max(0, ...face.descriptors.map((d) => similarity(descriptor, d))),
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, CANDIDATES);
}

export function observe(
  readings: readonly FaceReading[],
  gallery: FaceGallery | null,
  similarity: Similarity,
): FaceObservation {
  const [face] = readings;
  if (!face) return EMPTY_OBSERVATION;
  const scores = { realScore: face.real ?? 0, liveScore: face.live ?? 0 };
  // Two faces or more: the station punches nobody, there is nothing to compare.
  if (readings.length > 1) return { faceCount: readings.length, ...scores, candidates: [] };
  const { descriptor } = face;
  if (!descriptor || !gallery || !sameEngine(gallery))
    return { faceCount: 1, ...scores, candidates: [] };

  const candidates = rank(descriptor, gallery, similarity);
  const best = candidates[0];
  const capture: FaceCapture | undefined = best
    ? {
        engine: ENGINE,
        parametersVersion: gallery.parametersVersion,
        descriptor,
        // The person's stored faces are their poses and what was learned from them.
        poseSimilarity: Math.round(best.similarity * 100),
        quality: {
          detectionScore: face.detectionScore,
          yaw: face.yaw ?? 0,
          faceWidth: face.faceWidth,
          brightness: face.brightness ?? 0,
          real: scores.realScore,
          live: scores.liveScore,
        },
      }
    : undefined;
  return { faceCount: 1, ...scores, candidates, capture };
}
