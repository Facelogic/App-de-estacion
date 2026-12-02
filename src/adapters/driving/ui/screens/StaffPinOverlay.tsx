/**
 * The door staff's PIN before anything only they may do: a handover, a detail, or this
 * device's options in the menu.
 */
import type { PinHolder } from '@/application/ports';
import type { Instant } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import { PinPad } from '../components/PinPad';
import { StatusBar } from '../components/StatusBar';
import { useStation } from '../hooks/station-context';
import { pinErrorText } from './ForceExitOverlay';

export function StaffPinOverlay({
  now,
  title,
  detail = es.pin.staffDetail,
  onUnlocked,
  onCancel,
}: {
  readonly now: Instant;
  readonly title: string;
  readonly detail?: string;
  readonly onUnlocked: (holder: PinHolder) => void;
  readonly onCancel: () => void;
}) {
  const { station } = useStation();
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <StatusBar label={es.pin.staffOnly} tone="dark" now={now} online={null} />
      <div className="stage">
        <PinPad
          title={title}
          detail={detail}
          onSubmit={async (pin) => {
            const r = await station.staff.unlock(pin);
            if (!r.ok) return pinErrorText(r.error);
            onUnlocked(r.value);
            return null;
          }}
          onCancel={onCancel}
        />
      </div>
    </div>
  );
}
