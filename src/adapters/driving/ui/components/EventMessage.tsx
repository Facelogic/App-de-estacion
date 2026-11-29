/** The message next to the camera: what happened, in the wireframe's order. */
import { es } from '@/adapters/i18n/es';
import type { EventAction, EventView } from '../presenters/event-view';
import { CheckIcon, SpeakerIcon } from './Icons';

const ACTION_LABEL: Record<EventAction, string> = {
  FORCE_EXIT: es.event.forceExit,
  VERIFY_FIRST_PICKUP: es.pickup.verifyDni,
  HOLD_DETAILS: es.pickup.holdStaff,
  CHOOSE_STUDENT: es.pickup.unknownAction,
  ANNOUNCE_AGAIN: es.pickup.announceAgain,
};

export function EventMessage({
  view,
  onAction,
}: {
  readonly view: EventView;
  readonly onAction: (action: EventAction) => void;
}) {
  return (
    <section className="message" aria-live="polite">
      {view.kicker ? (
        <div className="kicker" data-tone={view.kicker.tone}>
          {view.kicker.check ? <CheckIcon /> : null}
          {view.kicker.text}
        </div>
      ) : null}
      <h1 className="title">{view.title}</h1>
      {view.lines.map((line) => (
        <p key={line} className="line">
          {line}
        </p>
      ))}
      {view.details.map((d) =>
        typeof d === 'string' ? (
          <p key={d} className="detail">
            {d}
          </p>
        ) : (
          <p key={d.label} className="detail">
            <b style={{ color: 'var(--text)' }}>{d.label}</b> {d.text}
          </p>
        ),
      )}
      {view.callout ? <p className="callout">{view.callout}</p> : null}
      {view.greeting ? (
        <p className="greeting">
          <SpeakerIcon />
          {view.greeting}
        </p>
      ) : null}
      {view.actions.length > 0 ? (
        <div className="actions">
          {view.actions.map((action) => (
            <button key={action} type="button" className="button" onClick={() => onAction(action)}>
              {ACTION_LABEL[action]}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
