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

/** `POST /stations/pin-checks` → `data` (proposed): the door staff member of the PIN. */
export const PinHolderDto = z.object({ id: z.string(), fullName: z.string() });

export type ShiftDtoType = z.infer<typeof ShiftDto>;
