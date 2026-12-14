/** What each punch keeps for the server: shift, the entry an exit closes, confidence and face. */
import { describe, expect, it } from 'vitest';
import { punchRecorder } from '@/application/attendance/punch-recorder';
import { decideForcedExit, decidePunch } from '@/domain/attendance/punch-decision';
import type { FaceCapture } from '@/domain/recognition/recognition-policy';
import type { StaffMember } from '@/domain/staff/staff-member';
import { localAttendanceLog, localPunchOutbox } from '@/adapters/driven/storage/local-stores';
import { at, memoryStorage } from './helpers';

const juan: StaffMember = {
  id: 'staff-juan',
  fullName: 'Juan Ríos',
  firstName: 'Juan',
  shift: {
    kind: 'fixed',
    id: 'shift-morning',
    name: 'Mañana',
    start: '07:30',
    end: '13:30',
    toleranceMin: 10,
    countOvertimeHours: true,
  },
};

const capture: FaceCapture = {
  engine: { name: 'human', version: '3.3.6' },
  parametersVersion: 3,
  descriptor: [0.1, 0.2],
  poseSimilarity: 74,
  quality: {
    detectionScore: 0.92,
    yaw: 1.5,
    faceWidth: 0.31,
    brightness: 130,
    real: 0.8,
    live: 0.8,
  },
};

function setup() {
  const storage = memoryStorage();
  const log = localAttendanceLog(storage);
  const outbox = localPunchOutbox(storage);
  let n = 0;
  const recorder = punchRecorder(
    log,
    outbox,
    { newId: () => `p${String((n += 1))}` },
    () => 'st-1',
  );
  return { log, outbox, recorder };
}

describe('the punches the station keeps for the server', () => {
  it('a face entry carries the shift and the confidence, 0 to 100; no capture, no template', () => {
    const { log, outbox, recorder } = setup();
    const now = at('07:24');
    recorder.record(juan, decidePunch(juan, log.periodsOf(juan.id), now), {
      face: { similarity: 0.823, margin: 0.21, capture: null },
    });
    expect(outbox.pending()).toEqual([
      expect.objectContaining({
        kind: 'ENTRY',
        personId: 'staff-juan',
        shiftId: 'shift-morning',
        stationId: 'st-1',
        entryAt: null,
        confidence: 82,
        template: null,
      }),
    ]);
  });

  it('a face exit names its entry and carries the template the engine gave', () => {
    const { log, outbox, recorder } = setup();
    const face = { similarity: 0.82, margin: 0.21, capture };
    recorder.record(juan, decidePunch(juan, log.periodsOf(juan.id), at('07:24')), { face });
    const exitAt = at('13:41');
    recorder.record(juan, decidePunch(juan, log.periodsOf(juan.id), exitAt), { face });
    expect(outbox.pending()[1]).toMatchObject({
      kind: 'EXIT',
      at: exitAt,
      entryAt: at('07:24'),
      confidence: 82,
      template: {
        ...capture,
        capturedAt: exitAt,
        match: { confidence: 82, margin: 21, poseSimilarity: 74 },
      },
    });
  });

  it('a forced exit says who authorized it and has no confidence', () => {
    const { log, outbox, recorder } = setup();
    recorder.record(juan, decidePunch(juan, log.periodsOf(juan.id), at('07:24')), {
      face: { similarity: 0.9, margin: 0.3, capture: null },
    });
    recorder.record(juan, decideForcedExit(juan, log.periodsOf(juan.id), at('07:31')), {
      authorizedBy: 'Pedro Gómez',
    });
    expect(outbox.pending()[1]).toMatchObject({
      kind: 'EXIT',
      entryAt: at('07:24'),
      authorizedBy: 'Pedro Gómez',
      confidence: null,
      template: null,
    });
  });
});
