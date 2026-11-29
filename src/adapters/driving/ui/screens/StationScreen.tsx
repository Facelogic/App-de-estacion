/**
 * The station at the door: waits for a face or a badge, shows what happened for a few seconds
 * and goes back to waiting. Punches and student movements are sent as they happen (or when the
 * connection is back). The staff menu, the forced exit and the students' screens (DNI, pickup
 * code, handovers) open over it; while one is open, the camera does not record anything.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { StationEvent } from '@/application/attendance/station-event';
import type { RosterLoad } from '@/application/attendance/attendance-desk';
import type { CodeCheck, DniMatch } from '@/application/pickup/gate-desk';
import type { PinHolder, StationRef } from '@/application/ports';
import { SessionExpiredError } from '@/application/shared/errors';
import { MS_PER_MINUTE } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import { CameraFrame } from '../components/CameraFrame';
import { EventMessage } from '../components/EventMessage';
import { StatusBar } from '../components/StatusBar';
import { eventView, holdMs, type EventAction } from '../presenters/event-view';
import { useNow, useOnline, useStation } from '../hooks/station-context';
import { DiagnosticsOverlay } from './DiagnosticsOverlay';
import { ForceExitOverlay } from './ForceExitOverlay';
import {
  ChooseStudentOverlay,
  CodeAlertOverlay,
  CodeEntryOverlay,
  DniConfirmOverlay,
  DniEntryOverlay,
  HoldDetailsOverlay,
} from './GateOverlays';
import { StaffMenuOverlay, StaffPinOverlay } from './StaffMenuOverlay';

type EventOf<K extends StationEvent['kind']> = Extract<StationEvent, { kind: K }>;

type Overlay =
  | null
  | { readonly kind: 'forceExit'; readonly event: EventOf<'ALREADY_REGISTERED'> }
  | { readonly kind: 'menuPin' }
  | { readonly kind: 'menu'; readonly holder: PinHolder }
  | { readonly kind: 'diagnostics'; readonly holder: PinHolder }
  // Students (phase 2).
  | { readonly kind: 'dniEntry' }
  | { readonly kind: 'dniConfirm'; readonly match: DniMatch }
  | { readonly kind: 'codeEntry' }
  | { readonly kind: 'codeAlert'; readonly check: CodeCheck }
  | { readonly kind: 'codePin'; readonly check: CodeCheck }
  | { readonly kind: 'firstPickupPin'; readonly event: EventOf<'PICKUP_FIRST'> }
  | { readonly kind: 'holdPin'; readonly event: EventOf<'PICKUP_HOLD'> }
  | { readonly kind: 'holdDetails'; readonly event: EventOf<'PICKUP_HOLD'> }
  | { readonly kind: 'choosePin' }
  | { readonly kind: 'choose'; readonly holder: PinHolder };

/** The staff menu closes by itself after this long. */
const MENU_IDLE_MS = 2 * 60_000;

export function StationScreen({
  stationRef,
  onSignOut,
  onChangeStation,
}: {
  readonly stationRef: StationRef;
  readonly onSignOut: () => void;
  readonly onChangeStation: () => void;
}) {
  const { station } = useStation();
  const now = useNow();
  const online = useOnline();
  const [event, setEvent] = useState<StationEvent | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [pending, setPending] = useState(() => station.sync.pendingCount());
  const [roster, setRoster] = useState<RosterLoad | null>(null);
  // The camera listener reads it: while an overlay is open, the station does not punch.
  const overlayRef = useRef<Overlay>(null);
  useEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);

  /** A session that expired on the server: back to the sign-in. */
  const guard = useCallback(
    (e: unknown) => {
      if (e instanceof SessionExpiredError) onSignOut();
      else throw e;
    },
    [onSignOut],
  );

  const flush = useCallback(() => {
    station.sync
      .flush()
      .then(() => setPending(station.sync.pendingCount()))
      .catch(guard);
  }, [station, guard]);

  /** Shows what just happened at the door and sends it. */
  const show = useCallback(
    (next: StationEvent) => {
      setOverlay(null);
      setEvent(next);
      setPending(station.sync.pendingCount());
      flush();
    },
    [station, flush],
  );

  // On opening: the staff and the students (or their saved copies) and whatever was waiting.
  useEffect(() => {
    station.desk.loadRoster().then(setRoster).catch(guard);
    station.gate.loadDirectory().catch(guard);
    flush();
  }, [station, flush, guard]);

  // When the connection is back, the waiting punches go.
  useEffect(() => {
    if (online) flush();
  }, [online, flush]);

  // The camera: every frame goes to the attendance desk, except while an overlay is open.
  useEffect(
    () =>
      station.scanner.subscribe((observation) => {
        if (overlayRef.current) return;
        const next = station.desk.handleFrame(observation);
        if (next) show(next);
      }),
    [station, show],
  );

  // The badges' QR: a student's entry or exit.
  useEffect(
    () =>
      station.badges.subscribeBadges((badgeCode) => {
        if (overlayRef.current) return;
        show(station.gate.scanBadge(badgeCode));
      }),
    [station, show],
  );

  // An event stays on screen for a while, then the station waits for the next face.
  useEffect(() => {
    if (!event || overlay) return undefined;
    const timer = setTimeout(() => setEvent(null), holdMs(event));
    return () => clearTimeout(timer);
  }, [event, overlay]);

  // The staff menu closes by itself when nobody uses it.
  useEffect(() => {
    if (!overlay || overlay.kind === 'forceExit') return undefined;
    const timer = setTimeout(() => setOverlay(null), MENU_IDLE_MS);
    return () => clearTimeout(timer);
  }, [overlay]);

  if (overlay?.kind === 'forceExit') {
    const minutesAgo = Math.max(0, Math.floor((now - overlay.event.entryAt) / MS_PER_MINUTE));
    return (
      <ForceExitOverlay
        now={now}
        member={overlay.event.member}
        entryAt={overlay.event.entryAt}
        minutesAgo={minutesAgo}
        onDone={show}
        onCancel={() => setOverlay(null)}
      />
    );
  }
  if (overlay?.kind === 'menuPin') {
    return (
      <StaffPinOverlay
        now={now}
        onUnlocked={(holder) => setOverlay({ kind: 'menu', holder })}
        onCancel={() => setOverlay(null)}
      />
    );
  }
  if (overlay?.kind === 'menu') {
    return (
      <StaffMenuOverlay
        now={now}
        holder={overlay.holder}
        onDiagnostics={() => setOverlay({ kind: 'diagnostics', holder: overlay.holder })}
        onBack={() => setOverlay(null)}
        onChangeStation={onChangeStation}
        onSignOut={onSignOut}
      />
    );
  }
  if (overlay?.kind === 'diagnostics') {
    return (
      <DiagnosticsOverlay
        now={now}
        onClose={() => setOverlay({ kind: 'menu', holder: overlay.holder })}
      />
    );
  }

  const stationName = es.status.stationLabel(stationRef.name);
  const backToDoor = () => setOverlay(null);
  switch (overlay?.kind) {
    case 'dniEntry':
      return (
        <DniEntryOverlay
          now={now}
          stationName={stationName}
          onFound={(match) => setOverlay({ kind: 'dniConfirm', match })}
          onBack={backToDoor}
        />
      );
    case 'dniConfirm':
      return (
        <DniConfirmOverlay
          now={now}
          stationName={stationName}
          match={overlay.match}
          onYes={() => show(station.gate.confirmByDni(overlay.match.student.id))}
          onNo={() => setOverlay({ kind: 'dniEntry' })}
        />
      );
    case 'codeEntry':
      return (
        <CodeEntryOverlay
          now={now}
          stationName={stationName}
          onChecked={(check) => setOverlay({ kind: 'codeAlert', check })}
          onBack={backToDoor}
          onSessionError={guard}
        />
      );
    case 'codeAlert':
      return (
        <CodeAlertOverlay
          now={now}
          check={overlay.check}
          onValidate={() => setOverlay({ kind: 'codePin', check: overlay.check })}
          onReject={backToDoor}
        />
      );
    case 'codePin':
      return (
        <StaffPinOverlay
          now={now}
          title={es.codeEntry.pinTitle}
          detail={es.codeEntry.pinDetail(
            overlay.check.info.pickerName,
            overlay.check.student.fullName,
          )}
          onUnlocked={(holder) => show(station.gate.handOverWithCode(overlay.check, holder))}
          onCancel={() => setOverlay({ kind: 'codeAlert', check: overlay.check })}
        />
      );
    case 'firstPickupPin':
      return (
        <StaffPinOverlay
          now={now}
          title={es.pickup.verifyTitle(overlay.event.guardian.fullName)}
          detail={es.pickup.verifyDetail}
          onUnlocked={(holder) =>
            show(station.gate.handOverFirstPickup(overlay.event.guardian.id, holder))
          }
          onCancel={backToDoor}
        />
      );
    case 'holdPin':
      return (
        <StaffPinOverlay
          now={now}
          title={es.pickup.holdPinTitle}
          detail={es.pickup.holdPinDetail}
          onUnlocked={() => setOverlay({ kind: 'holdDetails', event: overlay.event })}
          onCancel={backToDoor}
        />
      );
    case 'holdDetails':
      return (
        <HoldDetailsOverlay
          now={now}
          event={overlay.event}
          onBack={() => {
            setOverlay(null);
            setEvent(null);
          }}
        />
      );
    case 'choosePin':
      return (
        <StaffPinOverlay
          now={now}
          title={es.pickup.choosePinTitle}
          detail={es.pickup.choosePinDetail}
          onUnlocked={(holder) => setOverlay({ kind: 'choose', holder })}
          onCancel={backToDoor}
        />
      );
    case 'choose':
      return (
        <ChooseStudentOverlay
          now={now}
          holder={overlay.holder}
          onChoose={(student) => show(station.gate.handOverByStaff(student.id, overlay.holder))}
          onBack={backToDoor}
        />
      );
    default:
      break;
  }

  /** A staff button under the message: each one asks for the door staff PIN. */
  const onAction = (action: EventAction) => {
    if (!event) return;
    if (action === 'ANNOUNCE_AGAIN') station.gate.announceAgain(event);
    else if (action === 'FORCE_EXIT' && event.kind === 'ALREADY_REGISTERED') {
      setOverlay({ kind: 'forceExit', event });
    } else if (action === 'VERIFY_FIRST_PICKUP' && event.kind === 'PICKUP_FIRST') {
      setOverlay({ kind: 'firstPickupPin', event });
    } else if (action === 'HOLD_DETAILS' && event.kind === 'PICKUP_HOLD') {
      setOverlay({ kind: 'holdPin', event });
    } else if (action === 'CHOOSE_STUDENT') {
      setOverlay({ kind: 'choosePin' });
    }
  };

  const view = event ? eventView(event) : null;
  const idleTone = online ? 'neutral' : 'notice';
  return (
    <main className="screen">
      <StatusBar
        label={stationName}
        tone={view?.tone ?? idleTone}
        now={now}
        online={online}
        queued={pending}
        onMenu={() => setOverlay({ kind: 'menuPin' })}
      />
      <div className="stage">
        <CameraFrame variant={view?.camera.variant ?? 'idle'} label={view?.camera.label} />
        {view ? (
          <EventMessage view={view} onAction={onAction} />
        ) : (
          <section className="message" aria-live="polite">
            <h1 className="title">{es.idle.title}</h1>
            <p className="line">{es.idle.staffHint}</p>
            <p className="line">{es.idle.studentHint}</p>
            <div className="idle-options">
              <button
                type="button"
                className="button"
                onClick={() => setOverlay({ kind: 'dniEntry' })}
              >
                {es.idle.noBadge}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => setOverlay({ kind: 'codeEntry' })}
              >
                {es.idle.haveCode}
              </button>
            </div>
            {!online ? <p className="detail">{es.idle.offlineHint}</p> : null}
            {pending > 0 ? <p className="callout">{es.idle.queuedHint(pending)}</p> : null}
            {roster?.fromCache ? <p className="detail">{es.idle.rosterFromCache}</p> : null}
          </section>
        )}
      </div>
    </main>
  );
}
