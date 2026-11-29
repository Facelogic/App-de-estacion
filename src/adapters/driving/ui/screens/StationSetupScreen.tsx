/**
 * Which door this device is, chosen once after the first sign-in. With a single station it is
 * chosen by itself.
 */
import { useEffect, useState } from 'react';
import type { StationRef, StationSession } from '@/application/ports';
import { es } from '@/adapters/i18n/es';
import { useStation } from '../hooks/station-context';

type Load =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'ready'; readonly stations: readonly StationRef[] };

export function StationSetupScreen({
  session,
  onChosen,
  onSignOut,
}: {
  readonly session: StationSession;
  readonly onChosen: (station: StationRef) => void;
  readonly onSignOut: () => void;
}) {
  const { station } = useStation();
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    station.setup.available(session).then(
      (stations) => {
        if (!alive) return;
        const chosen = station.setup.current();
        if (chosen) onChosen(chosen);
        else setLoad({ kind: 'ready', stations });
      },
      () => alive && setLoad({ kind: 'failed' }),
    );
    return () => {
      alive = false;
    };
  }, [station, session, attempt, onChosen]);

  const choose = (s: StationRef) => {
    station.setup.choose(s);
    onChosen(s);
  };

  return (
    <main className="screen">
      <div className="centered">
        <div className="card">
          <h1>{es.setup.title}</h1>
          <p className="subtitle">{es.setup.subtitle}</p>
          {load.kind === 'loading' ? <p role="status">{es.setup.loading}</p> : null}
          {load.kind === 'failed' ? (
            <>
              <p role="alert" className="error-text">
                {es.setup.failed}
              </p>
              <button
                type="button"
                className="button"
                onClick={() => {
                  setLoad({ kind: 'loading' });
                  setAttempt((n) => n + 1);
                }}
              >
                {es.setup.retry}
              </button>
            </>
          ) : null}
          {load.kind === 'ready' ? (
            load.stations.length === 0 ? (
              <p className="callout">{es.setup.none}</p>
            ) : (
              <div className="station-options">
                {load.stations.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="button wide"
                    onClick={() => choose(s)}
                  >
                    {s.name}
                    <span style={{ fontWeight: 400, color: 'var(--text-3)' }}>· {s.code}</span>
                  </button>
                ))}
              </div>
            )
          ) : null}
          <button type="button" className="button quiet" onClick={onSignOut}>
            {es.setup.signOut}
          </button>
        </div>
      </div>
    </main>
  );
}
