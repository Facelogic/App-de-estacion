/** The touch keypad of the wireframe: 1–9, "Borrar", 0, "OK". */
import { es } from '@/adapters/i18n/es';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function Keypad({
  onDigit,
  onDelete,
  onOk,
  okDisabled = false,
}: {
  readonly onDigit: (digit: string) => void;
  readonly onDelete: () => void;
  readonly onOk: () => void;
  readonly okDisabled?: boolean;
}) {
  return (
    <div className="keypad" role="group" aria-label={es.pin.keypadLabel}>
      {DIGITS.map((d) => (
        <button key={d} type="button" onClick={() => onDigit(d)}>
          {d}
        </button>
      ))}
      <button type="button" className="key-word" onClick={onDelete}>
        {es.pin.delete}
      </button>
      <button type="button" onClick={() => onDigit('0')}>
        0
      </button>
      <button type="button" className="key-word key-ok" onClick={onOk} disabled={okDisabled}>
        {es.pin.ok}
      </button>
    </div>
  );
}
