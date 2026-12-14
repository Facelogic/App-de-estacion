/** The API's shapes → the station's domain, and back. Pure functions. */
import type { Shift } from '@/domain/shifts/shift';
import type { Instant } from '@/domain/time/time';
import type { PunchRecord, StationSession } from '@/application/ports';
import { canOpenStation } from '@/domain/security/account';
import { ApiError } from '@/application/shared/errors';
import type { LoginDto, RosterDto, ShiftDtoType } from './dto';
import type { z } from 'zod';

const toInstant = (iso: string) => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new ApiError(200, `La API envió una fecha inválida: ${iso}`);
  return t;
};

/** A shift of the API → the domain's. A break the shift does not include is none. */
export function toShift(dto: ShiftDtoType): Shift {
  const id = dto.id ?? undefined;
  if (dto.type === 'FLEXIBLE' || !dto.startTime || !dto.endTime)
    return { kind: 'flexible', id, name: dto.name };
  return {
    kind: 'fixed',
    id,
    name: dto.name,
    start: dto.startTime,
    end: dto.endTime,
    ...(dto.includesBreak && dto.breakStart && dto.breakEnd
      ? {
          mealBreak: {
            start: dto.breakStart,
            end: dto.breakEnd,
            deductionMin: dto.breakDeductionMin,
          },
        }
      : {}),
    toleranceMin: dto.graceMin,
    countOvertimeHours: dto.countOvertime,
  };
}

/**
 * The sign-in → the body of `POST /auth/login`, the same one the panel sends: for the API, the
 * PIN of a door staff account is its password (it is set like that when the account is activated).
 */
export const toLoginBody = (email: string, pin: string) => ({ email, password: pin });

/**
 * The login answer → the station's session. The station only opens for an account with a
 * school and the door staff role; otherwise, null.
 */
export function toSession(dto: z.infer<typeof LoginDto>): StationSession | null {
  const { user } = dto;
  if (!user.school || !canOpenStation(user.role)) return null;
  return {
    token: dto.token ?? null,
    expiresAt: toInstant(dto.expiresAt),
    user: { id: user.id, fullName: user.name, email: user.email, role: user.role },
    school: user.school,
  };
}

export function toRoster(dto: z.infer<typeof RosterDto>) {
  return (dto ?? []).map((p) => ({
    member: {
      id: p.id,
      fullName: p.fullName,
      firstName: p.firstName ?? p.fullName.split(' ')[0] ?? p.fullName,
      shift: p.shift ? toShift(p.shift) : null,
    },
    periods: p.periods.map((w) => ({
      entryAt: toInstant(w.entryAt),
      exitAt: w.exitAt ? toInstant(w.exitAt) : null,
      autoClosed: w.autoClosed,
    })),
  }));
}

const iso = (t: Instant) => new Date(t).toISOString();

/** What the person who reviews the attendance reads about an exit nobody punched by face. */
function remarksOf(p: PunchRecord): string | null {
  if (p.autoClosed) return 'Salida cerrada por la estación: no marcó su salida en 16 horas.';
  if (p.authorizedBy) return `Salida forzada con el PIN de ${p.authorizedBy}.`;
  return null;
}

/**
 * A punch → the body of `POST /attendance/station`. An entry sends `clockInAt`; an exit, also
 * the entry it closes. The template goes only when the face engine gave one.
 */
export const toAttendanceBody = (p: PunchRecord, session: StationSession) => ({
  staffId: p.personId,
  shiftId: p.shiftId,
  schoolId: session.school.id,
  stationId: p.stationId,
  clockInAt: iso(p.kind === 'ENTRY' ? p.at : (p.entryAt ?? p.at)),
  clockOutAt: p.kind === 'EXIT' ? iso(p.at) : null,
  source: 'STATION',
  remarks: remarksOf(p),
  confidence: p.confidence,
  ...(p.template
    ? {
        template: {
          person: { kind: 'STAFF', id: p.personId },
          capturedAt: iso(p.template.capturedAt),
          engine: p.template.engine,
          parametersVersion: p.template.parametersVersion,
          descriptor: p.template.descriptor,
          match: p.template.match,
          quality: p.template.quality,
        },
      }
    : {}),
});
