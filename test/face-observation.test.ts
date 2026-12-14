/** What the real camera tells the station about a frame, compared with the enrolled faces. */
import { describe, expect, it } from 'vitest';
import {
  observe,
  type FaceReading,
  type Similarity,
} from '@/adapters/driven/face/face-observation';
import type { FaceGallery } from '@/application/ports';

/** A toy similarity: 1 for the same first number, less the further apart they are. */
const similarity: Similarity = (a, b) => Math.max(0, 1 - Math.abs((a[0] ?? 0) - (b[0] ?? 0)));

const gallery: FaceGallery = {
  engine: { name: 'human', version: '3.3.6' },
  parametersVersion: 3,
  faces: [
    { personId: 'juan', kind: 'STAFF', descriptors: [[0.1], [0.12]] },
    { personId: 'carmen', kind: 'STAFF', descriptors: [[0.5]] },
    { personId: 'silvia', kind: 'GUARDIAN', descriptors: [[0.9]] },
  ],
};

const reading = (descriptor: readonly number[] | null, extra: Partial<FaceReading> = {}) => ({
  detectionScore: 0.92,
  faceWidth: 0.31,
  yaw: 1.5,
  brightness: 130,
  real: 0.8,
  live: 0.7,
  descriptor,
  ...extra,
});

describe('a frame of the real camera', () => {
  it('no face: an empty frame', () => {
    expect(observe([], gallery, similarity)).toEqual({
      faceCount: 0,
      realScore: 0,
      liveScore: 0,
      candidates: [],
    });
  });

  it('one face: the most similar people (each by their best face) and what to learn from it', () => {
    const o = observe([reading([0.11])], gallery, similarity);
    expect(o.faceCount).toBe(1);
    expect(o.realScore).toBe(0.8);
    expect(o.liveScore).toBe(0.7);
    expect(o.candidates.map((c) => c.personId)).toEqual(['juan', 'carmen', 'silvia']);
    expect(o.candidates[0]?.similarity).toBeCloseTo(0.99);
    expect(o.capture).toEqual({
      engine: { name: 'human', version: '3.3.6' },
      parametersVersion: 3,
      descriptor: [0.11],
      poseSimilarity: 99,
      quality: {
        detectionScore: 0.92,
        yaw: 1.5,
        faceWidth: 0.31,
        brightness: 130,
        real: 0.8,
        live: 0.7,
      },
    });
  });

  it('two faces: nobody is compared', () => {
    const o = observe([reading([0.1]), reading([0.5])], gallery, similarity);
    expect(o).toMatchObject({ faceCount: 2, candidates: [] });
    expect(o.capture).toBeUndefined();
  });

  it('without faces of the same engine, or without a descriptor, it recognizes nobody', () => {
    const other = { ...gallery, engine: { name: 'human', version: '3.1.0' } };
    expect(observe([reading([0.1])], other, similarity).candidates).toEqual([]);
    expect(observe([reading([0.1])], null, similarity).candidates).toEqual([]);
    expect(observe([reading(null)], gallery, similarity)).toMatchObject({
      faceCount: 1,
      candidates: [],
    });
  });
});
