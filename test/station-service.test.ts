/** The menu's services: what is remembered, and whose faces count in each one. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { StationService } from '@/domain/station/station-service';
import { serviceForStudents } from '@/domain/station/station-service';
import type { StationEvent } from '@/application/attendance/station-event';
import { eventView } from '@/adapters/driving/ui/presenters/event-view';
import { memoryStorage } from './helpers';
import { DOOR_STAFF, openStation } from './station-harness';

beforeEach(() => {
  globalThis.localStorage = memoryStorage();
});

type Ctx = Awaited<ReturnType<typeof openStation>>;

/** Three frames of the same face, without leaving. */
function look(ctx: Ctx, personId: string, service: StationService): StationEvent | null {
  let event: StationEvent | null = null;
  for (let i = 0; i < 3; i += 1) {
    event =
      ctx.station.desk.handleFrame(
        {
          faceCount: 1,
          realScore: 0.9,
          liveScore: 0.9,
          candidates: [{ personId, similarity: 0.9 }],
        },
        service,
      ) ?? event;
  }
  return event;
}

const staffId = (ctx: Ctx) => {
  const member = ctx.station.desk.people().find((p) => p.fullName === 'Juan Ríos');
  if (!member) throw new Error('no Juan');
  return member.id;
};
const guardianId = (ctx: Ctx) => {
  const guardian = ctx.station.gate
    .directory()
    .guardians.find((g) => g.fullName === 'Jorge Quispe');
  if (!guardian) throw new Error('no Jorge');
  return guardian.id;
};

describe('choosing the service', () => {
  it('there is none after signing in, and the chosen one is remembered', async () => {
    const { station } = await openStation();
    expect(station.service.current()).toBeNull();
    station.service.choose('STUDENT_PICKUP');
    expect(station.service.current()).toBe('STUDENT_PICKUP');
  });

  it('signing out, signing in again or changing the station forgets it', async () => {
    const { station } = await openStation();
    station.service.choose('FULL_DOOR');
    station.setup.reset();
    expect(station.service.current()).toBeNull();
    station.service.choose('FULL_DOOR');
    await station.session.signIn(DOOR_STAFF.email, DOOR_STAFF.pin);
    expect(station.service.current()).toBeNull();
    station.service.choose('FULL_DOOR');
    await station.session.signOut();
    expect(station.service.current()).toBeNull();
  });

  it('the DNI and the code open in a service that attends students', () => {
    expect(serviceForStudents(null)).toBe('STUDENT_PICKUP');
    expect(serviceForStudents('STAFF_ATTENDANCE')).toBe('STUDENT_PICKUP');
    expect(serviceForStudents('FULL_DOOR')).toBe('FULL_DOOR');
  });
});

describe('whose faces count', () => {
  it('attendance: staff punch, guardians do not pick up', async () => {
    const ctx = await openStation('07:24');
    expect(look(ctx, staffId(ctx), 'STAFF_ATTENDANCE')?.kind).toBe('ENTRY');
    const inside = ctx.station.gate.studentsInside().length;
    const event = look(ctx, guardianId(ctx), 'STAFF_ATTENDANCE');
    expect(event?.kind).toBe('UNRECOGNIZED');
    expect(ctx.station.gate.studentsInside()).toHaveLength(inside);
    // Nor may the staff hand a student over from here.
    expect(event && eventView(event, 'STAFF_ATTENDANCE').actions).toEqual([]);
  });

  it('pickup: guardians pick up, staff do not punch', async () => {
    const ctx = await openStation('13:30');
    const before = ctx.station.sync.pendingCount();
    expect(look(ctx, staffId(ctx), 'STUDENT_PICKUP')?.kind).toBe('UNRECOGNIZED');
    expect(ctx.station.sync.pendingCount()).toBe(before);
    expect(look(ctx, guardianId(ctx), 'STUDENT_PICKUP')?.kind).toBe('PICKUP_AUTHORIZED');
  });

  it('both at once: as always', async () => {
    const ctx = await openStation('13:30');
    expect(look(ctx, staffId(ctx), 'FULL_DOOR')?.kind).toBe('ENTRY');
    expect(look(ctx, guardianId(ctx), 'FULL_DOOR')?.kind).toBe('PICKUP_AUTHORIZED');
  });

  it('a face still in front counts again when the service changes', async () => {
    const ctx = await openStation('07:24');
    expect(look(ctx, staffId(ctx), 'STUDENT_PICKUP')?.kind).toBe('UNRECOGNIZED');
    expect(look(ctx, staffId(ctx), 'STAFF_ATTENDANCE')?.kind).toBe('ENTRY');
  });
});
