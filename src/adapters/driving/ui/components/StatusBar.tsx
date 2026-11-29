/** The top strip: which door, the connection, the time, and the way into the staff menu. */
import { localTime, type Instant } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import type { Tone } from '../presenters/event-view';

export function StatusBar({
  label,
  tone = 'neutral',
  now,
  online,
  queued = 0,
  onMenu,
}: {
  readonly label: string;
  readonly tone?: Tone;
  readonly now: Instant;
  /** Null hides the connection (screens only for the staff). */
  readonly online: boolean | null;
  readonly queued?: number;
  readonly onMenu?: () => void;
}) {
  return (
    <header className="status-bar" data-tone={tone}>
      <span>{label}</span>
      <span className="status-right">
        {online === null ? null : (
          <span className="connection" data-online={online}>
            {online ? es.status.online : es.status.offline}
            {queued > 0 ? `, ${es.status.queued(queued)}` : ''}
          </span>
        )}
        <time>{localTime(now)}</time>
        {onMenu ? (
          <button type="button" className="menu-button" onClick={onMenu}>
            {es.status.staffMenu}
          </button>
        ) : null}
      </span>
    </header>
  );
}
