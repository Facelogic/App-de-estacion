/** Sending a punch to `POST /attendance/station`: the body each punch makes and its answer. */
import { describe, expect, it } from 'vitest';
import { fetchApiClient } from '@/adapters/driven/http/api-client';
import { httpStationGateway } from '@/adapters/driven/http/http-gateways';
import type { PunchRecord, PunchTemplate, StationSession } from '@/application/ports';
import { ApiError } from '@/application/shared/errors';

const session: StationSession = {
  token: null,
  expiresAt: Date.parse('2026-12-02T23:00:00Z'),
  user: { id: 'u1', fullName: 'Pedro Gómez', email: 'pgomez@sanmartin.edu.pe', role: 'DOOR_STAFF' },
  school: { id: 'school-1', name: 'Colegio San Martín', slug: 'sanmartin' },
};

const ENTRY_AT = Date.parse('2026-12-02T12:24:00Z');
const EXIT_AT = Date.parse('2026-12-02T18:41:00Z');

const entry: PunchRecord = {
  id: 'p1',
  stationId: 'station-1',
  personId: 'staff-1',
  shiftId: 'shift-1',
  kind: 'ENTRY',
  at: ENTRY_AT,
  entryAt: null,
  lateMin: 0,
  workedMin: 0,
  overtimeMin: 0,
  autoClosed: false,
  authorizedBy: null,
  confidence: 82,
  template: null,
};

const template: PunchTemplate = {
  capturedAt: ENTRY_AT,
  engine: { name: 'human', version: '3.3.6' },
  parametersVersion: 3,
  descriptor: [0.1, -0.2, 0.3],
  poseSimilarity: 74,
  match: { confidence: 82, margin: 21, poseSimilarity: 74 },
  quality: {
    detectionScore: 0.92,
    yaw: 1.5,
    faceWidth: 0.31,
    brightness: 130,
    real: 0.8,
    live: 0.8,
  },
};

const CREATED = {
  status: true,
  data: {
    id: 'att-1',
    lateMin: 0,
    workedMin: 0,
    overtimeMin: 0,
    status: 'ON_TIME',
    templateId: null,
    templateSkipReason: 'NOT_ENROLLED',
  },
};

/** A gateway whose API always answers the same, and the bodies it received. */
function gatewayAnswering(status: number, body: unknown) {
  const calls: { url: string; method: string | undefined; body: unknown }[] = [];
  const fetchFn: typeof fetch = (input, init) => {
    calls.push({
      url: input as string,
      method: init?.method,
      body: JSON.parse(init?.body as string) as unknown,
    });
    return Promise.resolve(Response.json(body, { status }));
  };
  return { gateway: httpStationGateway(fetchApiClient('/api', fetchFn)), calls };
}

describe('POST /attendance/station', () => {
  it('an entry by face: clockInAt, no clockOutAt, its confidence and no template', async () => {
    const { gateway, calls } = gatewayAnswering(201, CREATED);
    await gateway.sendPunch(session, entry);
    expect(calls).toEqual([
      {
        url: '/api/attendance/station',
        method: 'POST',
        body: {
          staffId: 'staff-1',
          shiftId: 'shift-1',
          schoolId: 'school-1',
          stationId: 'station-1',
          clockInAt: '2026-12-02T12:24:00.000Z',
          clockOutAt: null,
          source: 'STATION',
          remarks: null,
          confidence: 82,
        },
      },
    ]);
  });

  it('an exit sends the entry it closes; the template goes when the engine gave one', async () => {
    const { gateway, calls } = gatewayAnswering(201, CREATED);
    await gateway.sendPunch(session, {
      ...entry,
      kind: 'EXIT',
      at: EXIT_AT,
      entryAt: ENTRY_AT,
      template: { ...template, capturedAt: EXIT_AT },
    });
    expect(calls[0]?.body).toMatchObject({
      clockInAt: '2026-12-02T12:24:00.000Z',
      clockOutAt: '2026-12-02T18:41:00.000Z',
      template: {
        person: { kind: 'STAFF', id: 'staff-1' },
        capturedAt: '2026-12-02T18:41:00.000Z',
        engine: { name: 'human', version: '3.3.6' },
        parametersVersion: 3,
        descriptor: [0.1, -0.2, 0.3],
        match: { confidence: 82, margin: 21, poseSimilarity: 74 },
        quality: { detectionScore: 0.92, real: 0.8, live: 0.8 },
      },
    });
    expect(calls[0]?.body).not.toHaveProperty('template.poseSimilarity');
  });

  it('a forced or auto-closed exit says why, without confidence', async () => {
    const { gateway, calls } = gatewayAnswering(201, CREATED);
    const exit = {
      ...entry,
      kind: 'EXIT' as const,
      at: EXIT_AT,
      entryAt: ENTRY_AT,
      confidence: null,
    };
    await gateway.sendPunch(session, { ...exit, authorizedBy: 'Pedro Gómez' });
    await gateway.sendPunch(session, { ...exit, autoClosed: true });
    expect(calls.map((c) => c.body)).toMatchObject([
      { confidence: null, remarks: 'Salida forzada con el PIN de Pedro Gómez.' },
      { confidence: null, remarks: expect.stringContaining('16 horas') as unknown },
    ]);
  });

  it('a refused punch is an error of the API', async () => {
    const { gateway } = gatewayAnswering(400, { error: 'El personal no tiene turno.' });
    await expect(gateway.sendPunch(session, entry)).rejects.toBeInstanceOf(ApiError);
  });
});
