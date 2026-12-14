/**
 * When the station trusts what the camera sees (wireframe "Reglas del marcaje"):
 * - it recognizes with 55 % or more and 6 points ahead of the second most similar person;
 * - 3 frames in a row must agree before anything happens;
 * - anti-fraud: the face must be real and live with 0.30 or more;
 * - with two faces at once, nothing is punched.
 */

/** What the face engine saw in one camera frame. */
export interface FaceObservation {
  readonly faceCount: number;
  /** Anti-fraud: how real (not a photo or a screen) the face is, 0 to 1. */
  readonly realScore: number;
  /** Anti-fraud: how live (not a still image) the face is, 0 to 1. */
  readonly liveScore: number;
  /** Enrolled people most similar to the face, best first; similarity 0 to 1. */
  readonly candidates: readonly { readonly personId: string; readonly similarity: number }[];
  /**
   * The face itself, when the engine gives it (the real one; not the simulator): it travels with
   * the punch so the server can learn a template of the person.
   */
  readonly capture?: FaceCapture | undefined;
}

/** What the face engine measured of the face in a frame. */
export interface FaceCapture {
  readonly engine: { readonly name: string; readonly version: string };
  /** Version of the face parameters (`GET /face-parameters`) the engine used. */
  readonly parametersVersion: number;
  /** The face's descriptor (1024 numbers). */
  readonly descriptor: readonly number[];
  /** How alike the face is to the person's enrollment poses, 0 to 100. */
  readonly poseSimilarity: number;
  readonly quality: {
    readonly detectionScore: number;
    /** Head turn in degrees. */
    readonly yaw: number;
    /** Width of the face over the width of the frame, 0 to 1. */
    readonly faceWidth: number;
    /** 0 to 255. */
    readonly brightness: number;
    readonly real: number;
    readonly live: number;
  };
}

export const MIN_SIMILARITY = 0.55;
export const MIN_MARGIN = 0.06;
export const MIN_LIVENESS = 0.3;
export const CONSECUTIVE_FRAMES = 3;
/** Handing a student over is stricter than punching: a guardian needs 65 % or more. */
export const GUARDIAN_MIN_SIMILARITY = 0.65;

/** Whether a match is good enough for a guardian to pick up a student. */
export const strongEnoughForPickup = (similarity: number) => similarity >= GUARDIAN_MIN_SIMILARITY;

export type FrameVerdict =
  | { readonly kind: 'NO_FACE' }
  | { readonly kind: 'MULTIPLE_FACES' }
  | { readonly kind: 'SPOOF' }
  | { readonly kind: 'UNKNOWN' }
  /** Two enrolled people too alike for this face: the station asks to come closer. */
  | { readonly kind: 'AMBIGUOUS' }
  | {
      readonly kind: 'MATCH';
      readonly personId: string;
      readonly similarity: number;
      readonly margin: number;
    };

/** What one frame says, on its own. */
export function judgeFrame(o: FaceObservation): FrameVerdict {
  if (o.faceCount === 0) return { kind: 'NO_FACE' };
  if (o.faceCount > 1) return { kind: 'MULTIPLE_FACES' };
  if (o.realScore < MIN_LIVENESS || o.liveScore < MIN_LIVENESS) return { kind: 'SPOOF' };
  const [best, second] = o.candidates;
  if (!best || best.similarity < MIN_SIMILARITY) return { kind: 'UNKNOWN' };
  const margin = best.similarity - (second?.similarity ?? 0);
  if (margin < MIN_MARGIN) return { kind: 'AMBIGUOUS' };
  return { kind: 'MATCH', personId: best.personId, similarity: best.similarity, margin };
}

/** The same verdict, frame after frame: what makes it trustworthy. */
export interface FrameStreak {
  readonly key: string;
  readonly count: number;
}

export const EMPTY_STREAK: FrameStreak = { key: '', count: 0 };

const keyOf = (v: FrameVerdict) => (v.kind === 'MATCH' ? `MATCH:${v.personId}` : v.kind);

/**
 * Adds a frame to the streak. Returns the verdict once it held for `CONSECUTIVE_FRAMES` frames
 * in a row (and only that once: the streak then waits for the face to leave). An empty frame
 * resets it.
 */
export function addFrame(
  streak: FrameStreak,
  verdict: FrameVerdict,
): { streak: FrameStreak; settled: FrameVerdict | null } {
  if (verdict.kind === 'NO_FACE') return { streak: EMPTY_STREAK, settled: null };
  const key = keyOf(verdict);
  const count = key === streak.key ? streak.count + 1 : 1;
  return { streak: { key, count }, settled: count === CONSECUTIVE_FRAMES ? verdict : null };
}
