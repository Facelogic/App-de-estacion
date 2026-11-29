/**
 * The students' side of the API (phase 2): the school's directory for the station, the
 * movements, the one-time codes and the restriction alerts. Proposed in docs/API.md until the
 * backend has them. Answers are validated with zod before the station trusts them.
 */
import { z } from 'zod';
import type { StudentMovement } from '@/domain/students/student-day';
import type { MovementRecord, PickupGateway, SchoolDirectory } from '@/application/ports';
import { ApiError } from '@/application/shared/errors';
import type { ApiClient } from './api-client';

const segment = (id: string) => encodeURIComponent(id);

const toInstant = (iso: string) => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new ApiError(200, `La API envió una fecha inválida: ${iso}`);
  return t;
};

const MovementDto = z.object({
  kind: z.enum(['ENTRY', 'EXIT']),
  at: z.string(),
  by: z.enum(['BADGE', 'DNI', 'GUARDIAN_FACE', 'PICKUP_CODE', 'STAFF']),
});

/** `GET /stations/:id/directory` → `data`. */
const DirectoryDto = z.object({
  students: z.array(
    z.object({
      id: z.string(),
      fullName: z.string(),
      classroom: z.string(),
      dni: z.string().nullable(),
      badgeCode: z.string(),
      canLeaveAlone: z.boolean(),
      movements: z.array(MovementDto).default([]),
    }),
  ),
  guardians: z.array(z.object({ id: z.string(), fullName: z.string(), relationship: z.string() })),
  authorizations: z.array(
    z.object({
      guardianId: z.string(),
      studentId: z.string(),
      dniVerified: z.boolean(),
      allowedWeekdays: z.array(z.number().int().min(0).max(6)).nullable(),
    }),
  ),
});

/** `GET /pickup-codes/:code` → `data`. */
const CodeDto = z.object({
  code: z.string(),
  studentId: z.string(),
  pickerName: z.string(),
  pickerDniLast4: z.string(),
  generatedBy: z.string(),
  generatedAt: z.string(),
});

const toMovement = (m: z.infer<typeof MovementDto>): StudentMovement => ({
  kind: m.kind,
  at: toInstant(m.at),
  by: m.by,
});

export function toDirectory(dto: z.infer<typeof DirectoryDto>): SchoolDirectory {
  return {
    students: dto.students.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      classroom: s.classroom,
      dni: s.dni,
      badgeCode: s.badgeCode,
      canLeaveAlone: s.canLeaveAlone,
    })),
    guardians: dto.guardians,
    authorizations: dto.authorizations,
    movements: Object.fromEntries(dto.students.map((s) => [s.id, s.movements.map(toMovement)])),
  };
}

const toMovementBody = (m: MovementRecord) => ({
  id: m.id,
  studentId: m.studentId,
  type: m.kind,
  at: new Date(m.at).toISOString(),
  by: m.by,
  guardianId: m.guardianId,
  code: m.code,
  authorizedBy: m.authorizedBy,
});

export function httpPickupGateway(api: ApiClient): PickupGateway {
  return {
    async directory(session, stationId) {
      const data = await api.request('GET', `/stations/${segment(stationId)}/directory`, {
        session,
      });
      return toDirectory(DirectoryDto.parse(data));
    },
    async sendMovement(session, movement) {
      await api.request('POST', `/stations/${segment(movement.stationId)}/movements`, {
        session,
        body: toMovementBody(movement),
      });
    },
    async checkCode(session, code) {
      try {
        const data = await api.request('GET', `/pickup-codes/${segment(code)}`, { session });
        const dto = CodeDto.parse(data);
        return { ...dto, generatedAt: toInstant(dto.generatedAt) };
      } catch (e) {
        // Unknown, used or expired: the API answers 404 (or 410).
        if (e instanceof ApiError && (e.status === 404 || e.status === 410)) return null;
        throw e;
      }
    },
    async reportRestriction(session, alert) {
      await api.request('POST', `/stations/${segment(alert.stationId)}/restriction-alerts`, {
        session,
        body: {
          guardianId: alert.guardianId,
          studentId: alert.studentId,
          at: new Date(alert.at).toISOString(),
        },
      });
    },
  };
}
