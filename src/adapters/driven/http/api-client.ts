/**
 * The wire to the Recojo Seguro API: JSON bodies, the session (cookie and, when there is one,
 * a Bearer token) and its envelope (`{ status: true, data }` or `{ error }`).
 *
 * - No answer (no internet, timeout): `OfflineError`, so the station keeps working offline.
 * - 401 on a call with a session: `SessionExpiredError`.
 * - Any other error: `ApiError` with the API's message.
 */
import type { StationSession } from '@/application/ports';
import { ApiError, OfflineError, SessionExpiredError } from '@/application/shared/errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  readonly session?: StationSession | null;
  readonly body?: unknown;
  readonly query?: Readonly<Record<string, string | number | undefined>>;
  /** A sign-in: its 401 means wrong credentials, not an expired session. */
  readonly authenticating?: boolean;
}

export interface ApiClient {
  /** The `data` of the API's answer. */
  request(method: HttpMethod, path: string, options?: RequestOptions): Promise<unknown>;
}

const TIMEOUT_MS = 15_000;

function urlOf(base: string, path: string, query: RequestOptions['query']): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return `${base.replace(/\/$/, '')}${path}${search ? `?${search}` : ''}`;
}

const messageOf = (body: unknown, status: number): string => {
  if (body && typeof body === 'object') {
    const { error, message } = body as { error?: unknown; message?: unknown };
    if (typeof error === 'string') return error;
    if (typeof message === 'string') return message;
  }
  return `El servidor respondió ${String(status)}.`;
};

export function fetchApiClient(baseUrl: string, fetchFn: typeof fetch = fetch): ApiClient {
  return {
    async request(method, path, options = {}) {
      const token = options.session?.token;
      let response: Response;
      try {
        response = await fetchFn(urlOf(baseUrl, path, options.query), {
          method,
          credentials: 'include',
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: {
            Accept: 'application/json',
            ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        });
      } catch {
        throw new OfflineError();
      }
      const body: unknown =
        response.status === 204 ? null : await response.json().catch(() => null);
      if (response.status === 401 && !options.authenticating) throw new SessionExpiredError();
      if (!response.ok) throw new ApiError(response.status, messageOf(body, response.status));
      if (body && typeof body === 'object' && 'data' in body)
        return (body as { data: unknown }).data;
      return body;
    },
  };
}
