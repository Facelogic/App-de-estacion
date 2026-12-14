/**
 * The demo backend: answers like the API would, from the demo school, inside the browser.
 * It keeps the punches it receives (in localStorage) so the roster reflects them after a
 * reload. Without internet (the simulator's switch), every call fails like the real API.
 */
import type { WorkPeriod } from '@/domain/attendance/work-period';
import { MS_PER_MINUTE, addDays, fromLocal, toLocal } from '@/domain/time/time';
import type {
  AuthGateway,
  Clock,
  Connectivity,
  PickupGateway,
  PunchRecord,
  RestrictionAlert,
  StationGateway,
  StationSession,
} from '@/application/ports';
import { OfflineError, SessionExpiredError } from '@/application/shared/errors';
import { fail, ok } from '@/application/shared/result';
import { jsonSlot } from '../storage/json-slot';
import type { StudentMovement } from '@/domain/students/student-day';
import {
  DEMO_ACCOUNTS,
  DEMO_AUTHORIZATIONS,
  DEMO_CODES,
  DEMO_ENTERED_AT_0740,
  DEMO_GUARDIANS,
  DEMO_SCHOOL,
  DEMO_STAFF,
  DEMO_STATIONS,
  DEMO_STUDENTS,
} from './demo-data';

/** How long the demo API takes to answer by default, like a real network. */
const LATENCY_MS = 250;
const SESSION_HOURS = 12;

interface DemoState {
  /** Work periods per person, as the server knows them. */
  readonly periods: Record<string, WorkPeriod[]>;
  readonly tokens: string[];
}

/** The school's side of the demo: today's student movements, used codes and alerts. */
interface DemoSchoolState {
  readonly movements: Record<string, StudentMovement[]>;
  readonly usedCodes: string[];
  readonly dniVerified: string[];
  readonly alerts: RestrictionAlert[];
}

export interface DemoBackend {
  readonly auth: AuthGateway;
  readonly gateway: StationGateway;
  readonly pickups: PickupGateway;
}

export function demoBackend(
  storage: Storage,
  clock: Clock,
  network: Connectivity,
  latencyMs: number = LATENCY_MS,
): DemoBackend {
  /** Hugo, the night watchman, entered yesterday at 18:56 and has not left yet. */
  const seed = (): DemoState => {
    const yesterday = addDays(toLocal(clock.now()).ymd, -1);
    return {
      periods: {
        'staff-hugo': [
          { entryAt: fromLocal(yesterday, 18 * 60 + 56), exitAt: null, autoClosed: false },
        ],
      },
      tokens: [],
    };
  };
  const state = jsonSlot<DemoState>(storage, 'rs_station_demo_server', seed);

  /** Every call: the latency, and the network must be up. */
  async function reach(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    if (!network.isOnline()) throw new OfflineError();
  }

  function requireSession(session: StationSession): void {
    if (!session.token || !state.read().tokens.includes(session.token))
      throw new SessionExpiredError();
  }

  /** The server's periods after a punch. */
  function applyPunch(periods: readonly WorkPeriod[], punch: PunchRecord): WorkPeriod[] {
    if (punch.kind === 'ENTRY')
      return [...periods, { entryAt: punch.at, exitAt: null, autoClosed: false }];
    return periods.map((p) =>
      p.exitAt === null ? { ...p, exitAt: punch.at, autoClosed: punch.autoClosed } : p,
    );
  }

  const auth: AuthGateway = {
    async signIn({ email, pin }) {
      await reach();
      const account = DEMO_ACCOUNTS.find((a) => a.email === email && a.pin === pin);
      if (!account) return fail({ kind: 'WRONG_CREDENTIALS' });
      if (account.role !== 'DOOR_STAFF') return fail({ kind: 'NOT_DOOR_STAFF' });
      const token = crypto.randomUUID();
      const s = state.read();
      state.write({ ...s, tokens: [...s.tokens, token] });
      return ok({
        token,
        expiresAt: clock.now() + SESSION_HOURS * 60 * MS_PER_MINUTE,
        user: {
          id: account.id,
          fullName: account.fullName,
          email: account.email,
          role: account.role,
        },
        school: DEMO_SCHOOL,
      });
    },
    async signOut(session) {
      await reach();
      const s = state.read();
      state.write({ ...s, tokens: s.tokens.filter((t) => t !== session.token) });
    },
  };

  const gateway: StationGateway = {
    async stations(session) {
      await reach();
      requireSession(session);
      return DEMO_STATIONS;
    },
    async roster(session) {
      await reach();
      requireSession(session);
      const { periods } = state.read();
      return DEMO_STAFF.map((member) => ({ member, periods: periods[member.id] ?? [] }));
    },
    async faces(session) {
      await reach();
      requireSession(session);
      // The demo has no real faces: the simulator plays them by hand.
      return { engine: { name: 'human', version: '3.3.6' }, parametersVersion: 0, faces: [] };
    },
    async sendPunch(session, punch) {
      await reach();
      requireSession(session);
      const s = state.read();
      state.write({
        ...s,
        periods: {
          ...s.periods,
          [punch.personId]: applyPunch(s.periods[punch.personId] ?? [], punch),
        },
      });
    },
    async verifyStaffPin(session, pin) {
      await reach();
      requireSession(session);
      const holder = DEMO_ACCOUNTS.find((a) => a.pin === pin && a.role === 'DOOR_STAFF');
      return holder ? { id: holder.id, fullName: holder.fullName } : null;
    },
  };

  /** Mateo, Valentina and Diego entered at 07:40 today; Sofía has not arrived yet. */
  const seedSchool = (): DemoSchoolState => {
    const today = toLocal(clock.now()).ymd;
    const entry: StudentMovement = {
      kind: 'ENTRY',
      at: fromLocal(today, 7 * 60 + 40),
      by: 'BADGE',
    };
    return {
      movements: Object.fromEntries(DEMO_ENTERED_AT_0740.map((id) => [id, [entry]])),
      usedCodes: [],
      dniVerified: [],
      alerts: [],
    };
  };
  const school = jsonSlot<DemoSchoolState>(storage, 'rs_station_demo_school', seedSchool);

  const pickups: PickupGateway = {
    async directory(session) {
      await reach();
      requireSession(session);
      const s = school.read();
      return {
        students: DEMO_STUDENTS,
        guardians: DEMO_GUARDIANS,
        authorizations: DEMO_AUTHORIZATIONS.map((a) =>
          s.dniVerified.includes(a.guardianId) ? { ...a, dniVerified: true } : a,
        ),
        movements: s.movements,
      };
    },
    async sendMovement(session, m) {
      await reach();
      requireSession(session);
      const s = school.read();
      const movement: StudentMovement = { kind: m.kind, at: m.at, by: m.by };
      school.write({
        ...s,
        movements: {
          ...s.movements,
          [m.studentId]: [...(s.movements[m.studentId] ?? []), movement],
        },
        usedCodes: m.code ? [...s.usedCodes, m.code] : s.usedCodes,
        // A first pickup checked by the staff: from now on, by face alone.
        dniVerified:
          m.guardianId && m.authorizedBy && m.by === 'GUARDIAN_FACE'
            ? [...s.dniVerified, m.guardianId]
            : s.dniVerified,
      });
    },
    async checkCode(session, code) {
      await reach();
      requireSession(session);
      const found = DEMO_CODES.find((c) => c.code === code);
      if (!found || school.read().usedCodes.includes(code)) return null;
      return { ...found, generatedAt: clock.now() - 30 * MS_PER_MINUTE };
    },
    async reportRestriction(session, alert) {
      await reach();
      requireSession(session);
      const s = school.read();
      school.write({ ...s, alerts: [...s.alerts, alert] });
    },
  };

  return { auth, gateway, pickups };
}
