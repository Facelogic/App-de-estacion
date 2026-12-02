/**
 * The real API behind the station's ports. Sign-in and the station list use the endpoints the
 * panel already has; the roster, the punches and the PIN check are the station's own
 * (proposed in docs/API.md until the backend has them).
 */
import type { AuthGateway, StationGateway } from '@/application/ports';
import { ApiError } from '@/application/shared/errors';
import { fail, ok } from '@/application/shared/result';
import type { ApiClient } from './api-client';
import { LoginDto, PinHolderDto, RosterDto, StationListDto } from './dto';
import { toLoginBody, toPunchBody, toRoster, toSession } from './mappers';

const segment = (id: string) => encodeURIComponent(id);

export function httpAuthGateway(api: ApiClient): AuthGateway {
  return {
    async signIn({ email, pin }) {
      try {
        const data = await api.request('POST', '/auth/login', {
          body: toLoginBody(email, pin),
          authenticating: true,
        });
        const session = toSession(LoginDto.parse(data));
        if (session) return ok(session);
        // The API did open a session for that account: its cookie must not stay on this device.
        await api.request('POST', '/auth/logout').catch(() => null);
        return fail({ kind: 'NOT_DOOR_STAFF' });
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return fail({ kind: 'WRONG_CREDENTIALS' });
        if (e instanceof ApiError && e.status === 403) return fail({ kind: 'NOT_DOOR_STAFF' });
        if (e instanceof ApiError) return fail({ kind: 'REFUSED', message: e.message });
        throw e;
      }
    },
    async signOut(session) {
      await api.request('POST', '/auth/logout', { session });
    },
  };
}

export function httpStationGateway(api: ApiClient): StationGateway {
  return {
    async stations(session) {
      const data = await api.request('GET', '/stations', {
        session,
        query: { schoolId: session.school.id, status: 1, page: 1, pageSize: 100 },
      });
      return StationListDto.parse(data) ?? [];
    },
    async roster(session, stationId) {
      const data = await api.request('GET', `/stations/${segment(stationId)}/roster`, { session });
      return toRoster(RosterDto.parse(data));
    },
    async sendPunch(session, punch) {
      await api.request('POST', `/stations/${segment(punch.stationId)}/punches`, {
        session,
        body: toPunchBody(punch),
      });
    },
    async verifyStaffPin(session, pin) {
      try {
        const data = await api.request('POST', '/stations/pin-checks', { session, body: { pin } });
        return PinHolderDto.parse(data);
      } catch (e) {
        // A wrong PIN: the API refuses it (401 is handled as an expired session, so 403/422).
        if (e instanceof ApiError && (e.status === 403 || e.status === 422)) return null;
        throw e;
      }
    },
  };
}
