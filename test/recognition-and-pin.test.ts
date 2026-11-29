/** When the station trusts a face, and how PIN attempts lock. */
import { describe, expect, it } from 'vitest';
import {
  EMPTY_STREAK,
  addFrame,
  judgeFrame,
  type FaceObservation,
  type FrameStreak,
} from '@/domain/recognition/recognition-policy';
import {
  NO_ATTEMPTS,
  afterFailure,
  afterSuccess,
  lockMinutesLeft,
} from '@/domain/security/pin-lockout';
import { at } from './helpers';

const face = (
  candidates: FaceObservation['candidates'],
  extra: Partial<FaceObservation> = {},
): FaceObservation => ({
  faceCount: 1,
  realScore: 0.92,
  liveScore: 0.88,
  candidates,
  ...extra,
});

describe('one frame', () => {
  it('recognizes with 55 % and 6 points ahead of the second', () => {
    expect(
      judgeFrame(
        face([
          { personId: 'juan', similarity: 0.91 },
          { personId: 'x', similarity: 0.53 },
        ]),
      ),
    ).toMatchObject({
      kind: 'MATCH',
      personId: 'juan',
    });
  });

  it('below 55 % it is not anyone enrolled', () => {
    expect(judgeFrame(face([{ personId: 'juan', similarity: 0.5 }])).kind).toBe('UNKNOWN');
  });

  it('two people too alike: ambiguous', () => {
    expect(
      judgeFrame(
        face([
          { personId: 'a', similarity: 0.7 },
          { personId: 'b', similarity: 0.66 },
        ]),
      ).kind,
    ).toBe('AMBIGUOUS');
  });

  it('two faces at once, or a photo: nothing is punched', () => {
    expect(judgeFrame(face([], { faceCount: 2 })).kind).toBe('MULTIPLE_FACES');
    expect(judgeFrame(face([{ personId: 'juan', similarity: 0.9 }], { realScore: 0.1 })).kind).toBe(
      'SPOOF',
    );
  });
});

describe('three frames in a row', () => {
  it('a verdict settles only on the third frame, and once', () => {
    const verdict = judgeFrame(face([{ personId: 'juan', similarity: 0.9 }]));
    let streak: FrameStreak = EMPTY_STREAK;
    const settled: unknown[] = [];
    for (let i = 0; i < 5; i += 1) {
      const next = addFrame(streak, verdict);
      streak = next.streak;
      settled.push(next.settled?.kind ?? null);
    }
    expect(settled).toEqual([null, null, 'MATCH', null, null]);
  });

  it('another face restarts the count; no face resets it', () => {
    const juan = judgeFrame(face([{ personId: 'juan', similarity: 0.9 }]));
    const ana = judgeFrame(face([{ personId: 'ana', similarity: 0.9 }]));
    let s = addFrame(EMPTY_STREAK, juan).streak;
    s = addFrame(s, juan).streak;
    s = addFrame(s, ana).streak;
    expect(s).toEqual({ key: 'MATCH:ana', count: 1 });
    expect(addFrame(s, { kind: 'NO_FACE' }).streak).toEqual(EMPTY_STREAK);
  });
});

describe('PIN attempts', () => {
  it('three wrong PINs lock for 5 minutes; then it can be tried again', () => {
    let s = afterFailure(NO_ATTEMPTS, at('07:30'));
    s = afterFailure(s, at('07:30'));
    expect(lockMinutesLeft(s, at('07:30'))).toBe(0);
    s = afterFailure(s, at('07:31'));
    expect(lockMinutesLeft(s, at('07:31'))).toBe(5);
    expect(lockMinutesLeft(s, at('07:36'))).toBe(0);
    expect(afterFailure(s, at('07:37')).failures).toBe(1);
  });

  it('a right PIN clears the count', () => {
    expect(afterSuccess()).toEqual(NO_ATTEMPTS);
  });
});
