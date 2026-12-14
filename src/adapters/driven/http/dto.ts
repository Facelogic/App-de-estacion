/**
 * What the API sends and receives, validated with zod before the station trusts it: a broken
 * answer fails here with a clear error instead of deep inside a screen.
 */
import { z } from 'zod';

/** `POST /auth/login` → `data` (the same answer the panel receives). */
export const LoginDto = z.object({
  token: z.string().nullish(),
  expiresAt: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.string(),
    schoolId: z.string().nullable(),
    school: z.object({ id: z.string(), name: z.string(), slug: z.string() }).nullable(),
  }),
});

/** `GET /stations` → `data`: the school's stations. */
export const StationListDto = z
  .array(z.object({ id: z.string(), name: z.string(), code: z.string() }))
  .nullable();

/** A shift as `GET /shifts` sends it. */
export const ShiftDto = z.object({
  id: z.string().nullish(),
  name: z.string(),
  type: z.enum(['FIXED', 'FLEXIBLE']),
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
  includesBreak: z.boolean(),
  breakStart: z.string().nullable(),
  breakEnd: z.string().nullable(),
  breakDeductionMin: z.number(),
  graceMin: z.number(),
  countOvertime: z.boolean(),
});

/** `GET /stations/:id/roster` → `data` (proposed): the staff the station recognizes. */
export const RosterDto = z
  .array(
    z.object({
      id: z.string(),
      fullName: z.string(),
      firstName: z.string().nullish(),
      shift: ShiftDto.nullable(),
      periods: z.array(
        z.object({
          entryAt: z.string(),
          exitAt: z.string().nullable(),
          autoClosed: z.boolean().default(false),
        }),
      ),
    }),
  )
  .nullable();

/** `GET /stations/:id/faces` → `data` (proposed): the enrolled faces the camera recognizes. */
export const FaceGalleryDto = z.object({
  engine: z.object({ name: z.string(), version: z.string() }),
  parametersVersion: z.number(),
  faces: z
    .array(
      z.object({
        personId: z.string(),
        kind: z.enum(['STAFF', 'GUARDIAN']),
        descriptors: z.array(z.array(z.number())),
      }),
    )
    .nullable()
    .transform((faces) => faces ?? []),
});

/** `POST /attendance/station` → `data` (201): the punch as the server recorded it. */
export const StationAttendanceDto = z.object({
  id: z.string(),
  lateMin: z.number().nullish(),
  workedMin: z.number().nullish(),
  overtimeMin: z.number().nullish(),
  /** "ON_TIME", "LATE"… */
  status: z.string().nullish(),
  /** The template the server learned from the face, or null with its reason ("NOT_ENROLLED"…). */
  templateId: z.string().nullish(),
  templateSkipReason: z.string().nullish(),
});

/** `POST /stations/pin-checks` → `data` (proposed): the door staff member of the PIN. */
export const PinHolderDto = z.object({ id: z.string(), fullName: z.string() });

export type ShiftDtoType = z.infer<typeof ShiftDto>;
