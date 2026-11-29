/**
 * The school's students and guardians, and today's movements, kept on the device so the door
 * keeps working without internet. Every entry or exit updates it at once.
 */
import type { StudentMovement } from '@/domain/students/student-day';
import type { SchoolDirectory } from './pickup-gateway';

export interface SchoolCache {
  read(): SchoolDirectory;
  write(directory: SchoolDirectory): void;
}

export interface StudentLog {
  movementsOf(studentId: string): readonly StudentMovement[];
  save(studentId: string, movements: readonly StudentMovement[]): void;
}
