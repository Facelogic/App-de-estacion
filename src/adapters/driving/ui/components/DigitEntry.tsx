/**
 * A number typed on the keypad or a keyboard that, unlike a PIN, shows its digits: a student's
 * DNI or a pickup code. `onSubmit` answers the error to show, if any.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { es } from '@/adapters/i18n/es';
import { Keypad } from './Keypad';

export function DigitEntry({
  title,
  help,
  length,
  format = (value) => value,
  busyText = es.pin.checking,
  onSubmit,
  onBack,
}: {
  readonly title: string;
  readonly help: string;
  readonly length: number;
  /** How the typed digits read on screen ("482 913"). */
  readonly format?: (value: string) => string;
  readonly busyText?: string;
  readonly onSubmit: (value: string) => Promise<string | null> | string | null;
  readonly onBack: () => void;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => root.current?.focus(), []);

  const add = (digit: string) => {
    if (busy) return;
    setError(null);
    setValue((v) => (v.length < length ? v + digit : v));
  };
  const remove = () => !busy && setValue((v) => v.slice(0, -1));

  async function submit() {
    if (busy || value.length !== length) return;
    setBusy(true);
    const problem = await onSubmit(value);
    setBusy(false);
    if (problem) setError(problem);
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (/^\d$/.test(e.key)) add(e.key);
    else if (e.key === 'Backspace') remove();
    else if (e.key === 'Enter') void submit();
    else if (e.key === 'Escape') onBack();
    else return;
    e.preventDefault();
  };

  const shown = format(value.padEnd(length, '_'));

  return (
    <div className="pin-layout" ref={root} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="pin-text">
        <h1 className="title" style={{ fontSize: 'clamp(26px, 3vw, 40px)' }}>
          {title}
        </h1>
        <p className="detail">{help}</p>
        <output className="digit-display" aria-label={title}>
          {shown}
        </output>
        <p role="alert" className="error-text" style={{ minHeight: '1.4em' }}>
          {busy ? busyText : (error ?? '')}
        </p>
        <div>
          <button type="button" className="button" onClick={onBack}>
            {es.dniEntry.back}
          </button>
        </div>
      </div>
      <Keypad
        onDigit={add}
        onDelete={remove}
        onOk={() => void submit()}
        okDisabled={busy || value.length !== length}
      />
    </div>
  );
}
