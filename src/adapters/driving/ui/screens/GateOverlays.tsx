/**
 * The students' screens over the door (wireframe phase 2): the DNI when there is no badge, the
 * one-time pickup code and its alert for the staff, the detail of a held pickup (only the staff
 * reads it) and the list to hand a student over to an adult the camera does not know.
 */
import { useMemo, useState, type ReactNode } from 'react';
import type { StationEvent } from '@/application/attendance/station-event';
import type { CodeCheck, CodeError, DniError, DniMatch } from '@/application/pickup/gate-desk';
import type { PinHolder } from '@/application/ports';
import { formatCode, PICKUP_CODE_LENGTH } from '@/domain/pickup/pickup-rules';
import { studentLabel, type Student } from '@/domain/students/student';
import { STUDENT_DNI_LENGTH } from '@/domain/students/student-day';
import type { Instant } from '@/domain/time/time';
import { es } from '@/adapters/i18n/es';
import { CameraFrame } from '../components/CameraFrame';
import { DigitEntry } from '../components/DigitEntry';
import { StatusBar } from '../components/StatusBar';
import { useStation } from '../hooks/station-context';

type HoldEvent = Extract<StationEvent, { kind: 'PICKUP_HOLD' }>;

const dniErrorText = (error: DniError) => es.dniEntry.errors[error.kind];

function codeErrorText(error: CodeError): string {
  switch (error.kind) {
    case 'LOCKED':
      return es.codeEntry.errors.LOCKED(error.minutesLeft);
    case 'NOT_INSIDE':
      return es.codeEntry.errors.NOT_INSIDE(studentLabel(error.student));
    default:
      return es.codeEntry.errors[error.kind];
  }
}

/** The frame every screen of the door shares: its status bar and its stage. */
function DoorOverlay({
  label,
  barLabel = label,
  tone,
  now,
  children,
}: {
  readonly label: string;
  readonly barLabel?: string;
  readonly tone: 'neutral' | 'dark' | 'alert';
  readonly now: Instant;
  readonly children: ReactNode;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={label}>
      <StatusBar label={barLabel} tone={tone} now={now} online={null} />
      <div className="stage">{children}</div>
    </div>
  );
}

export function DniEntryOverlay({
  now,
  stationName,
  onFound,
  onBack,
}: {
  readonly now: Instant;
  readonly stationName: string;
  readonly onFound: (match: DniMatch) => void;
  readonly onBack: () => void;
}) {
  const { station } = useStation();
  return (
    <DoorOverlay label={es.dniEntry.title} barLabel={stationName} tone="neutral" now={now}>
      <DigitEntry
        title={es.dniEntry.title}
        help={es.dniEntry.help}
        length={STUDENT_DNI_LENGTH}
        onSubmit={(dni) => {
          const r = station.gate.findByDni(dni);
          if (!r.ok) return dniErrorText(r.error);
          onFound(r.value);
          return null;
        }}
        onBack={onBack}
      />
    </DoorOverlay>
  );
}

export function DniConfirmOverlay({
  now,
  stationName,
  match,
  onYes,
  onNo,
}: {
  readonly now: Instant;
  readonly stationName: string;
  readonly match: DniMatch;
  readonly onYes: () => void;
  readonly onNo: () => void;
}) {
  const { kind } = match.decision;
  const [detail, yes] =
    kind === 'ENTRY'
      ? [es.dniEntry.confirmEntry, es.dniEntry.yesEntry]
      : kind === 'EXIT_ALONE'
        ? [es.dniEntry.confirmExit, es.dniEntry.yesExit]
        : [es.dniEntry.confirmOther, es.dniEntry.yesOther];
  const title = es.dniEntry.confirmTitle(studentLabel(match.student));
  return (
    <DoorOverlay label={title} barLabel={stationName} tone="neutral" now={now}>
      <CameraFrame variant="noMatch" label={es.dniEntry.photo} />
      <section className="message">
        <h1 className="title">{title}</h1>
        <p className="detail">{detail}</p>
        <div className="actions">
          <button type="button" className="button primary" onClick={onYes}>
            {yes}
          </button>
          <button type="button" className="button" onClick={onNo}>
            {es.dniEntry.no}
          </button>
        </div>
      </section>
    </DoorOverlay>
  );
}

export function CodeEntryOverlay({
  now,
  stationName,
  onChecked,
  onBack,
  onSessionError,
}: {
  readonly now: Instant;
  readonly stationName: string;
  readonly onChecked: (check: CodeCheck) => void;
  readonly onBack: () => void;
  readonly onSessionError: (e: unknown) => void;
}) {
  const { station } = useStation();
  return (
    <DoorOverlay label={es.codeEntry.title} barLabel={stationName} tone="neutral" now={now}>
      <DigitEntry
        title={es.codeEntry.title}
        help={es.codeEntry.help}
        length={PICKUP_CODE_LENGTH}
        format={formatCode}
        busyText={es.codeEntry.checking}
        onSubmit={async (code) => {
          try {
            const r = await station.gate.checkCode(code);
            if (!r.ok) return codeErrorText(r.error);
            onChecked(r.value);
            return null;
          } catch (e) {
            onSessionError(e);
            return null;
          }
        }}
        onBack={onBack}
      />
    </DoorOverlay>
  );
}

/** The yellow alert of the wireframe: the staff compares the physical DNI and hands over. */
export function CodeAlertOverlay({
  now,
  check,
  onValidate,
  onReject,
}: {
  readonly now: Instant;
  readonly check: CodeCheck;
  readonly onValidate: () => void;
  readonly onReject: () => void;
}) {
  const { info, student } = check;
  return (
    <DoorOverlay label={es.codeEntry.alertBar} tone="alert" now={now}>
      <CameraFrame variant="noMatch" label={es.codeEntry.photo} />
      <section className="message" aria-live="assertive">
        <p className="detail">
          {es.codeEntry.codeLine(formatCode(info.code), info.generatedBy, info.generatedAt)}
        </p>
        <h1 className="title">{es.codeEntry.pickerTitle(info.pickerName)}</h1>
        <p className="line">
          <b>{es.codeEntry.pickerDni(info.pickerDniLast4)}</b>
        </p>
        <p className="line">{es.codeEntry.studentLine(studentLabel(student))}</p>
        <p className="callout">{es.codeEntry.compare}</p>
        <div className="actions">
          <button type="button" className="button primary" onClick={onValidate}>
            {es.codeEntry.validate}
          </button>
          <button type="button" className="button" onClick={onReject}>
            {es.codeEntry.reject}
          </button>
        </div>
        <p className="detail">{es.codeEntry.needsPin}</p>
      </section>
    </DoorOverlay>
  );
}

/** Why a pickup is held: only after the staff's PIN, never to the adult at the door. */
export function HoldDetailsOverlay({
  now,
  event,
  onBack,
}: {
  readonly now: Instant;
  readonly event: HoldEvent;
  readonly onBack: () => void;
}) {
  return (
    <DoorOverlay
      label={es.pickup.holdStaffTitle}
      barLabel={es.pickup.holdStaffBar}
      tone="dark"
      now={now}
    >
      <section className="message">
        <div className="kicker" data-tone="danger">
          {es.pickup.holdStaffTitle}
        </div>
        <h1 className="title">{studentLabel(event.student)}</h1>
        <p className="line">
          {es.pickup.holdStaffDetail(event.guardian.fullName, event.student.fullName)}
        </p>
        <p className="callout">{es.pickup.holdStaffNote}</p>
        <div className="actions">
          <button type="button" className="button" onClick={onBack}>
            {es.pickup.backToDoor}
          </button>
        </div>
      </section>
    </DoorOverlay>
  );
}

/** "¿A quién entrega?": the students inside, to hand one over by the staff's word. */
export function ChooseStudentOverlay({
  now,
  holder,
  onChoose,
  onBack,
}: {
  readonly now: Instant;
  readonly holder: PinHolder;
  readonly onChoose: (student: Student) => void;
  readonly onBack: () => void;
}) {
  const { station } = useStation();
  const inside = useMemo(() => station.gate.studentsInside(), [station]);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase('es');
  const shown = needle
    ? inside.filter((s) => studentLabel(s).toLocaleLowerCase('es').includes(needle))
    : inside;

  return (
    <DoorOverlay label={es.pickup.chooseTitle} barLabel={es.pin.staffOnly} tone="dark" now={now}>
      <section className="message">
        <h1 className="title">{es.pickup.chooseTitle}</h1>
        <p className="detail">{es.pickup.chooseDetail(holder.fullName)}</p>
        {inside.length === 0 ? (
          <p className="callout">{es.pickup.chooseNone}</p>
        ) : (
          <>
            <input
              className="entry"
              type="search"
              aria-label={es.pickup.chooseSearch}
              placeholder={es.pickup.chooseSearch}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <ul className="student-list">
              {shown.map((s) => (
                <li key={s.id}>
                  <button type="button" className="button wide" onClick={() => onChoose(s)}>
                    {studentLabel(s)}
                  </button>
                </li>
              ))}
            </ul>
            {shown.length === 0 ? <p className="detail">{es.pickup.chooseEmpty}</p> : null}
          </>
        )}
        <div className="actions">
          <button type="button" className="button" onClick={onBack}>
            {es.pickup.backToDoor}
          </button>
        </div>
      </section>
    </DoorOverlay>
  );
}
