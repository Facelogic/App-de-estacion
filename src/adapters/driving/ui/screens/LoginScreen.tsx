/**
 * Opening the station: the door staff writes their email, then their PIN on the keypad.
 * Only door staff can; three wrong PINs lock it for 5 minutes.
 */
import { useState, type FormEvent } from 'react';
import type { SignInError } from '@/application/auth/sign-in';
import type { StationSession } from '@/application/ports';
import { es } from '@/adapters/i18n/es';
import { ShieldIcon } from '../components/Icons';
import { PinPad } from '../components/PinPad';
import { useStation } from '../hooks/station-context';

/** What the person reads for each failure. */
export function signInErrorText(error: SignInError): string {
  if (error.kind === 'LOCKED') return es.login.errors.LOCKED(error.minutesLeft);
  if (error.kind === 'REFUSED') return error.message;
  return es.login.errors[error.kind];
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-logo">
        <ShieldIcon />
      </span>
      {es.app.name}
    </div>
  );
}

export function LoginScreen({
  onSignedIn,
}: {
  readonly onSignedIn: (session: StationSession) => void;
}) {
  const { station } = useStation();
  const [email, setEmail] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);

  function goToPin(e: FormEvent) {
    e.preventDefault();
    const checked = station.session.checkEmail(typed);
    if (!checked.ok) {
      setError(signInErrorText(checked.error));
      return;
    }
    setError(null);
    setEmail(checked.value);
  }

  if (email === null) {
    return (
      <main className="screen">
        <div className="centered">
          <form className="card" onSubmit={goToPin} noValidate>
            <Brand />
            <h1>{es.login.title}</h1>
            <p className="subtitle">{es.login.subtitle}</p>
            <div className="field">
              <label htmlFor="email">{es.login.emailLabel}</label>
              <input
                id="email"
                className="entry"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoFocus
                placeholder={es.login.emailPlaceholder}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'email-error' : undefined}
              />
              {error ? (
                <p id="email-error" className="error-text">
                  {error}
                </p>
              ) : null}
            </div>
            <button type="submit" className="button primary">
              {es.login.continue}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="screen">
      <div className="centered">
        <div className="card wide">
          <Brand />
          <PinPad
            title={es.login.pinTitle}
            detail={es.login.pinHelp(email)}
            note={es.login.pinChecked}
            onSubmit={async (pin) => {
              const r = await station.session.signIn(email, pin);
              if (!r.ok) return signInErrorText(r.error);
              onSignedIn(r.value);
              return null;
            }}
          >
            <div>
              <button type="button" className="button quiet" onClick={() => setEmail(null)}>
                {es.login.changeEmail}
              </button>
            </div>
          </PinPad>
        </div>
      </div>
    </main>
  );
}
