/** "Diagnóstico técnico": the last recognition, the thresholds and the station's health. */
import { localTime, type Instant } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import { StatusBar } from '../components/StatusBar';
import { useStation } from '../hooks/station-context';

export function DiagnosticsOverlay({
  now,
  onClose,
}: {
  readonly now: Instant;
  readonly onClose: () => void;
}) {
  const { station } = useStation();
  const d = station.diagnostics();
  const t = d.thresholds;
  const items: readonly (readonly [string, string])[] = [
    [
      es.diagnostics.person,
      d.last
        ? es.diagnostics.outcome(d.last.personName, es.diagnostics.outcomes[d.last.outcome])
        : es.diagnostics.none,
    ],
    [
      es.diagnostics.confidence,
      d.last?.similarity != null ? es.diagnostics.percent(d.last.similarity, t.minSimilarity) : '—',
    ],
    [
      es.diagnostics.margin,
      d.last?.margin != null ? es.diagnostics.points(d.last.margin, t.minMargin) : '—',
    ],
    [
      es.diagnostics.antiFraud,
      d.last ? es.diagnostics.scores(d.last.realScore, d.last.liveScore) : '—',
    ],
    [es.diagnostics.frames, es.diagnostics.framesValue(t.consecutiveFrames)],
    [es.diagnostics.camera, d.resolution],
    [es.diagnostics.engine, d.engine],
    [es.diagnostics.enrolled, es.diagnostics.people(d.enrolledPeople)],
    [es.diagnostics.systemTime, localTime(d.systemTime)],
    [es.diagnostics.connection, es.diagnostics.connectionValue(d.online, d.pendingPunches)],
  ];
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={es.diagnostics.title}>
      <StatusBar label={es.diagnostics.title} tone="dark" now={now} online={null} />
      <div className="stage">
        <section className="diagnostics">
          <div>
            <h1 className="title" style={{ fontSize: 'clamp(26px, 3vw, 40px)' }}>
              {es.diagnostics.title}
            </h1>
            <p className="detail">{es.diagnostics.subtitle}</p>
          </div>
          <dl>
            {items.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <button type="button" className="button primary" onClick={onClose}>
              {es.diagnostics.close}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
