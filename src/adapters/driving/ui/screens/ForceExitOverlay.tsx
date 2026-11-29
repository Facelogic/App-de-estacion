/** "Forzar la salida de Juan Ríos": door staff authorize an exit before 10 minutes with their PIN. */
import type { ForceExitError } from '@/application/attendance/attendance-desk';
import type { StationEvent } from '@/application/attendance/station-event';
import type { StaffMember } from '@/domain/staff/staff-member';
import type { Instant } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import { PinPad } from '../components/PinPad';
import { StatusBar } from '../components/StatusBar';
import { useStation } from '../hooks/station-context';

export function pinErrorText(error: ForceExitError): string {
  return error.kind === 'LOCKED'
    ? es.pin.errors.LOCKED(error.minutesLeft)
    : es.pin.errors[error.kind];
}

export function ForceExitOverlay({
  now,
  member,
  entryAt,
  minutesAgo,
  onDone,
  onCancel,
}: {
  readonly now: Instant;
  readonly member: StaffMember;
  readonly entryAt: Instant;
  readonly minutesAgo: number;
  readonly onDone: (exit: StationEvent) => void;
  readonly onCancel: () => void;
}) {
  const { station } = useStation();
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={es.forceExit.title(member.fullName)}
    >
      <StatusBar label={es.pin.staffOnly} tone="dark" now={now} online={null} />
      <div className="stage">
        <PinPad
          title={es.forceExit.title(member.fullName)}
          detail={es.forceExit.detail(entryAt, minutesAgo)}
          onSubmit={async (pin) => {
            const r = await station.desk.forceExit(member.id, pin);
            if (!r.ok) return pinErrorText(r.error);
            onDone(r.value);
            return null;
          }}
          onCancel={onCancel}
        />
      </div>
    </div>
  );
}
