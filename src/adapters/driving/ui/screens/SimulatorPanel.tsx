/**
 * The camera simulator's panel: shows a face to the station, moves the clock and cuts the
 * internet, to try every case without the real camera. The installed station does not show it.
 */
import { useState, useSyncExternalStore } from 'react';
import { guardianLabel } from '@/domain/students/student';
import { localTime } from '@/domain/time/time';
import type { SimulatorControls } from '@/composition/station';
import { es } from '@/adapters/i18n/es';
import { useNow, useStation } from '../hooks/station-context';

const STEPS = [
  { label: es.simulator.plusMinutes(10), minutes: 10 },
  { label: es.simulator.plusHours(1), minutes: 60 },
  { label: es.simulator.plusHours(6), minutes: 360 },
] as const;

export function SimulatorPanel({ controls }: { readonly controls: SimulatorControls }) {
  const { station } = useStation();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const offline = useSyncExternalStore(
    (l) => controls.network.subscribe(l),
    () => controls.network.forcedOffline(),
  );
  const people = station.desk.people();
  const [first, second] = people;
  const { students, guardians } = station.gate.directory();

  return (
    <>
      <button
        type="button"
        className="simulator-toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? es.simulator.close : es.simulator.open}
      </button>
      {open ? (
        <section className="simulator" aria-label={es.simulator.title}>
          <h2>{es.simulator.title}</h2>
          <p className="hint">{es.simulator.hint}</p>
          {controls.playsFaces ? (
            <>
              <h3>{es.simulator.staffTitle}</h3>
              <div className="chips">
                {people.map((p) => (
                  <button key={p.id} type="button" onClick={() => controls.camera.showPerson(p.id)}>
                    {es.simulator.showFace(p.fullName)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="hint">{es.simulator.realCamera}</p>
          )}
          <h3>{es.simulator.badgesTitle}</h3>
          <div className="chips">
            {students.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => controls.camera.showBadge(s.badgeCode)}
              >
                {es.simulator.showBadge(s.fullName)}
              </button>
            ))}
            <button type="button" onClick={() => controls.camera.showBadge('SM-ANULADO')}>
              {es.simulator.unknownBadge}
            </button>
          </div>
          {controls.playsFaces ? (
            <>
              <h3>{es.simulator.guardiansTitle}</h3>
              <div className="chips">
                {guardians.map((g) => (
                  <button key={g.id} type="button" onClick={() => controls.camera.showPerson(g.id)}>
                    {es.simulator.showFace(guardianLabel(g))}
                  </button>
                ))}
              </div>
              <p className="hint">{es.simulator.codeHint}</p>
              <h3>{es.simulator.othersTitle}</h3>
              <div className="chips">
                <button type="button" onClick={() => controls.camera.showStranger()}>
                  {es.simulator.stranger}
                </button>
                <button type="button" onClick={() => controls.camera.showTwoFaces()}>
                  {es.simulator.twoFaces}
                </button>
                {first ? (
                  <button type="button" onClick={() => controls.camera.showPhoto(first.id)}>
                    {es.simulator.photo}
                  </button>
                ) : null}
                {first && second ? (
                  <button
                    type="button"
                    onClick={() => controls.camera.showLookAlike([first.id, second.id])}
                  >
                    {es.simulator.lookAlike}
                  </button>
                ) : null}
              </div>
            </>
          ) : null}
          <div className="clock-row">
            <b>
              {es.simulator.time}: {localTime(now)}
            </b>
            {STEPS.map((s) => (
              <div key={s.label} className="chips">
                <button
                  type="button"
                  onClick={() =>
                    controls.clock.setOffsetMinutes(controls.clock.offsetMinutes() + s.minutes)
                  }
                >
                  {s.label}
                </button>
              </div>
            ))}
            <div className="chips">
              <button type="button" onClick={() => controls.clock.setOffsetMinutes(0)}>
                {es.simulator.realTime}
              </button>
            </div>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={offline}
              onChange={(e) => controls.network.setForcedOffline(e.target.checked)}
            />
            {es.simulator.offline}
          </label>
        </section>
      ) : null}
    </>
  );
}
