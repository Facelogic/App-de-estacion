/**
 * The station's menu, shown after signing in and from the door ("Menú"): what the station does
 * now (staff attendance, students' pickup, both), the enrollments and the shortcuts of the door.
 * Switching the service needs no PIN, so it also works without internet; what changes this
 * device (diagnostics, station, sign-out) asks for the door staff's PIN.
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { StationRef } from '@/application/ports';
import { serviceForStudents, type StationService } from '@/domain/station/station-service';
import { es } from '@/adapters/i18n/es';
import { BadgeIcon, ClockIcon, FamilyIcon, PickupIcon } from '../components/Icons';
import { StatusBar } from '../components/StatusBar';
import { useNow, useOnline } from '../hooks/station-context';
import { DiagnosticsOverlay } from './DiagnosticsOverlay';
import { StaffPinOverlay } from './StaffPinOverlay';
import type { DoorStart } from './StationScreen';

type DeviceAction = 'diagnostics' | 'changeStation' | 'signOut';
type Enrollment = 'enrollStaff' | 'enrollParents';

type View =
  | { readonly kind: 'menu' }
  | { readonly kind: 'pin'; readonly action: DeviceAction }
  | { readonly kind: 'diagnostics' }
  | { readonly kind: 'enrollment'; readonly enrollment: Enrollment };

const MENU: View = { kind: 'menu' };

/** Opened from the door, the menu goes back to it by itself after this long without use. */
const IDLE_MS = 2 * 60_000;

/** Calls `onIdle` (when there is one) once nobody touched the screen for a while. */
function useIdle(onIdle: (() => void) | null) {
  useEffect(() => {
    if (!onIdle) return undefined;
    let timer = setTimeout(onIdle, IDLE_MS);
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(onIdle, IDLE_MS);
    };
    window.addEventListener('pointerdown', restart);
    window.addEventListener('keydown', restart);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', restart);
      window.removeEventListener('keydown', restart);
    };
  }, [onIdle]);
}

export function StationMenuScreen({
  stationRef,
  current,
  onService,
  onBack,
  onChangeStation,
  onSignOut,
}: {
  readonly stationRef: StationRef;
  /** The service the station was giving; null right after signing in. */
  readonly current: StationService | null;
  readonly onService: (service: StationService, start?: DoorStart) => void;
  /** Back to the door; null when no service was chosen yet. */
  readonly onBack: (() => void) | null;
  readonly onChangeStation: () => void;
  readonly onSignOut: () => void;
}) {
  const now = useNow();
  const online = useOnline();
  const [view, setView] = useState<View>(MENU);
  useIdle(onBack);

  const backToMenu = () => setView(MENU);

  if (view.kind === 'pin') {
    const { action } = view;
    return (
      <StaffPinOverlay
        now={now}
        title={es.menu[action]}
        onUnlocked={() => {
          if (action === 'diagnostics') setView({ kind: 'diagnostics' });
          else if (action === 'changeStation') onChangeStation();
          else onSignOut();
        }}
        onCancel={backToMenu}
      />
    );
  }
  if (view.kind === 'diagnostics') return <DiagnosticsOverlay now={now} onClose={backToMenu} />;
  if (view.kind === 'enrollment') {
    const { enrollment } = view;
    return (
      <main className="screen">
        <StatusBar label={stationRef.name} now={now} online={online} />
        <div className="stage">
          <section className="message">
            <p className="kicker" data-tone="notice">
              {es.menu.soon}
            </p>
            <h1 className="title">{es.menu[enrollment].title}</h1>
            <p className="line">
              {enrollment === 'enrollStaff'
                ? es.enrollment.staffDetail
                : es.enrollment.parentsDetail}
            </p>
            <div className="actions">
              <button type="button" className="button primary" onClick={backToMenu}>
                {es.enrollment.back}
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const students = serviceForStudents(current);
  const device: readonly DeviceAction[] = ['diagnostics', 'changeStation', 'signOut'];
  return (
    <main className="screen">
      <StatusBar label={stationRef.name} now={now} online={online} />
      <div className="station-menu">
        <header className="station-menu-head">
          <h1>{es.menu.title}</h1>
          {onBack ? (
            <button type="button" className="button" onClick={onBack}>
              {es.menu.back}
            </button>
          ) : null}
        </header>

        <nav className="service-grid" aria-label={es.menu.servicesLabel}>
          <ServiceCard
            icon={<ClockIcon />}
            {...es.menu.services.STAFF_ATTENDANCE}
            tag={current === 'STAFF_ATTENDANCE' ? es.menu.inUse : null}
            onClick={() => onService('STAFF_ATTENDANCE')}
          />
          <ServiceCard
            icon={<PickupIcon />}
            {...es.menu.services.STUDENT_PICKUP}
            tag={current === 'STUDENT_PICKUP' ? es.menu.inUse : null}
            onClick={() => onService('STUDENT_PICKUP')}
          />
          <ServiceCard
            icon={<BadgeIcon />}
            {...es.menu.enrollStaff}
            tag={es.menu.soon}
            onClick={() => setView({ kind: 'enrollment', enrollment: 'enrollStaff' })}
          />
          <ServiceCard
            icon={<FamilyIcon />}
            {...es.menu.enrollParents}
            tag={es.menu.soon}
            onClick={() => setView({ kind: 'enrollment', enrollment: 'enrollParents' })}
          />
        </nav>

        <div className="menu-groups">
          <section>
            <h2>{es.menu.doorTitle}</h2>
            <button type="button" className="button wide" onClick={() => onService('FULL_DOOR')}>
              {es.menu.fullDoor}
              {current === 'FULL_DOOR' ? <span className="tag">{es.menu.inUse}</span> : null}
            </button>
            <button
              type="button"
              className="button wide"
              onClick={() => onService(students, 'dniEntry')}
            >
              {es.menu.dni}
            </button>
            <button
              type="button"
              className="button wide"
              onClick={() => onService(students, 'codeEntry')}
            >
              {es.menu.code}
            </button>
          </section>
          <section>
            <h2>{es.menu.deviceTitle}</h2>
            {device.map((action) => (
              <button
                key={action}
                type="button"
                className="button wide"
                onClick={() => setView({ kind: 'pin', action })}
              >
                {es.menu[action]}
              </button>
            ))}
          </section>
        </div>
        <p className="station-menu-note">{onBack ? es.menu.noteReturn : es.menu.note}</p>
      </div>
    </main>
  );
}

function ServiceCard({
  icon,
  title,
  detail,
  tag,
  onClick,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly detail: string;
  readonly tag: string | null;
  readonly onClick: () => void;
}) {
  return (
    <button type="button" className="service-card" onClick={onClick}>
      <span className="service-icon">{icon}</span>
      <span className="service-text">
        <span className="service-title">
          {title}
          {tag ? <span className="tag">{tag}</span> : null}
        </span>
        <span className="service-detail">{detail}</span>
      </span>
    </button>
  );
}
