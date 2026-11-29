/**
 * The staff menu, behind a door staff PIN (wireframe "Menú del personal, tras el PIN"):
 * diagnostics, back to the door, change the station of this device, or sign out.
 */
import type { PinHolder } from '@/application/ports';
import type { Instant } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import { PinPad } from '../components/PinPad';
import { StatusBar } from '../components/StatusBar';
import { useStation } from '../hooks/station-context';
import { pinErrorText } from './ForceExitOverlay';

/** The door staff's PIN before anything only they may do: the menu, a handover, a detail. */
export function StaffPinOverlay({
  now,
  title = es.staffMenu.unlockTitle,
  detail = es.staffMenu.unlockDetail,
  onUnlocked,
  onCancel,
}: {
  readonly now: Instant;
  readonly title?: string;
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

export function StaffMenuOverlay({
  now,
  holder,
  onDiagnostics,
  onBack,
  onChangeStation,
  onSignOut,
}: {
  readonly now: Instant;
  readonly holder: PinHolder;
  readonly onDiagnostics: () => void;
  readonly onBack: () => void;
  readonly onChangeStation: () => void;
  readonly onSignOut: () => void;
}) {
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label={es.staffMenu.header(holder.fullName)}
    >
      <StatusBar label={es.staffMenu.header(holder.fullName)} tone="dark" now={now} online={null} />
      <div className="stage">
        <div className="menu-layout">
          <div className="menu-actions">
            <h1 className="title" style={{ fontSize: 'clamp(26px, 3vw, 40px)' }}>
              {es.staffMenu.question}
            </h1>
            <button type="button" className="button primary wide" onClick={onBack}>
              {es.staffMenu.back}
            </button>
            <button type="button" className="button wide" onClick={onDiagnostics}>
              {es.staffMenu.diagnostics}
            </button>
            <button type="button" className="button wide" onClick={onChangeStation}>
              {es.staffMenu.changeStation}
            </button>
            <button type="button" className="button wide" onClick={onSignOut}>
              {es.staffMenu.signOut}
            </button>
          </div>
          <aside className="menu-notes">
            {es.staffMenu.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </aside>
        </div>
      </div>
    </div>
  );
}
