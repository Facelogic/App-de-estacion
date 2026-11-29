/**
 * A PIN of 6 digits, typed on the keypad or a keyboard. The dots show how many digits there
 * are, never which. `onSubmit` checks it (on the server) and answers the error to show, if any.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { PIN_LENGTH } from '@/domain/security/pin-lockout';
import { es } from '@/adapters/i18n/es';
import { Keypad } from './Keypad';

export function PinPad({
  title,
  detail,
  note = es.pin.lockRule,
  onSubmit,
  onCancel,
  children,
}: {
  readonly title: string;
  readonly detail: ReactNode;
  readonly note?: string;
  /** Checks the PIN. Resolves with the error to show, or null when it was right. */
  readonly onSubmit: (pin: string) => Promise<string | null>;
  readonly onCancel?: () => void;
  readonly children?: ReactNode;
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // The keyboard works as soon as the pad opens.
  useEffect(() => root.current?.focus(), []);

  const add = (digit: string) => {
    if (busy) return;
    setError(null);
    setPin((p) => (p.length < PIN_LENGTH ? p + digit : p));
  };
  const remove = () => !busy && setPin((p) => p.slice(0, -1));

  async function submit() {
    if (busy || pin.length !== PIN_LENGTH) return;
    setBusy(true);
    const problem = await onSubmit(pin);
    setBusy(false);
    if (problem) {
      setError(problem);
      setPin('');
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (/^\d$/.test(e.key)) add(e.key);
    else if (e.key === 'Backspace') remove();
    else if (e.key === 'Enter') void submit();
    else if (e.key === 'Escape') onCancel?.();
    else return;
    e.preventDefault();
  };

  const dots = '●'.repeat(pin.length) + '○'.repeat(PIN_LENGTH - pin.length);

  return (
    <div className="pin-layout" ref={root} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="pin-text">
        <h1 className="title" style={{ fontSize: 'clamp(26px, 3vw, 40px)' }}>
          {title}
        </h1>
        <div className="detail">{detail}</div>
        <div className="pin-dots" role="img" aria-label={es.pin.filled(pin.length, PIN_LENGTH)}>
          {dots}
        </div>
        <p role="alert" className="error-text" style={{ minHeight: '1.4em' }}>
          {busy ? es.pin.checking : (error ?? '')}
        </p>
        <p className="detail" style={{ fontSize: 14 }}>
          {note}
        </p>
        {children}
        {onCancel ? (
          <div>
            <button type="button" className="button" onClick={onCancel}>
              {es.pin.cancel}
            </button>
          </div>
        ) : null}
      </div>
      <Keypad
        onDigit={add}
        onDelete={remove}
        onOk={() => void submit()}
        okDisabled={busy || pin.length !== PIN_LENGTH}
      />
    </div>
  );
}
