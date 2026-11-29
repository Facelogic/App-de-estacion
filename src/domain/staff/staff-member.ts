/** A person of the school's staff, as the station knows them to recognize and punch them. */
import type { Shift } from '../shifts/shift';

export interface StaffMember {
  readonly id: string;
  /** "Juan Ríos". */
  readonly fullName: string;
  /** "Juan": how the station greets them. */
  readonly firstName: string;
  /** Null when the school has not assigned a shift (or it was deleted): they cannot punch. */
  readonly shift: Shift | null;
}
