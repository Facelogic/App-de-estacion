/**
 * The camera reading the QR of a student's badge (it holds only a random code). The real camera
 * and the simulator both implement this.
 */
export interface BadgeReader {
  /** Calls `listener` with every badge code read. Returns how to stop listening. */
  subscribeBadges(listener: (badgeCode: string) => void): () => void;
}
