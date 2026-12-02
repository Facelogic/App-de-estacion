/** Signing in against the real API: what the station sends and how it reads each answer. */
import { describe, expect, it } from 'vitest';
import { fetchApiClient } from '@/adapters/driven/http/api-client';
import { httpAuthGateway } from '@/adapters/driven/http/http-gateways';

const CREDENTIALS = { email: 'pgomez@sanmartin.edu.pe', pin: '24681012' };

const answer = (role: string) => ({
  status: true,
  data: {
    expiresAt: '2026-12-01T22:00:00.000Z',
    user: {
      id: 'u1',
      email: CREDENTIALS.email,
      name: 'Pedro Gómez',
      roleId: 'r1',
      role,
      schoolId: 's1',
      status: 1,
      lastLoginAt: null,
      school: { id: 's1', slug: 'sanmartin', name: 'Colegio San Martín' },
    },
  },
});

/** A gateway whose API always answers the same, and the calls it received. */
function gatewayAnswering(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fetchFn: typeof fetch = (input, init) => {
    calls.push({ url: input as string, init });
    return Promise.resolve(Response.json(body, { status }));
  };
  return { gateway: httpAuthGateway(fetchApiClient('/api/', fetchFn)), calls };
}

describe('POST /auth/login from the station', () => {
  it('sends the body of the panel, with the PIN as password, and keeps the cookie', async () => {
    const { gateway, calls } = gatewayAnswering(200, answer('DOOR_STAFF'));
    const r = await gateway.signIn(CREDENTIALS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('/api/auth/login');
    expect(calls[0]?.init?.method).toBe('POST');
    expect(calls[0]?.init?.credentials).toBe('include');
    expect(JSON.parse(calls[0]?.init?.body as string)).toEqual({
      email: CREDENTIALS.email,
      password: CREDENTIALS.pin,
    });
    expect(r).toMatchObject({
      ok: true,
      value: {
        token: null,
        expiresAt: Date.parse('2026-12-01T22:00:00.000Z'),
        user: { fullName: 'Pedro Gómez', role: 'DOOR_STAFF' },
        school: { id: 's1', name: 'Colegio San Martín' },
      },
    });
  });

  it.each(['APP_ADMIN', 'SUPERADMIN', 'GATE'])('closes the session of a %s', async (role) => {
    const { gateway, calls } = gatewayAnswering(200, answer(role));
    expect(await gateway.signIn(CREDENTIALS)).toEqual({
      ok: false,
      error: { kind: 'NOT_DOOR_STAFF' },
    });
    expect(calls.map((c) => c.url)).toEqual(['/api/auth/login', '/api/auth/logout']);
  });

  it.each([
    [401, { kind: 'WRONG_CREDENTIALS' }],
    [403, { kind: 'NOT_DOOR_STAFF' }],
    [422, { kind: 'REFUSED', message: 'Datos inválidos' }],
  ])('reads a %i', async (status, error) => {
    const { gateway } = gatewayAnswering(status, { error: 'Datos inválidos' });
    expect(await gateway.signIn(CREDENTIALS)).toEqual({ ok: false, error });
  });
});
