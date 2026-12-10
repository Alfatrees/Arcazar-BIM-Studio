/**
 * The sign-in screen (B0.5 T9). In development a person signs in by naming a test person; the
 * harness gives the token (D-048). The real sign-in arrives with the deployment.
 */
import { useState } from "react";
import { Brand } from "../design/controls.js";
import type { Session, SignIn } from "../auth/signIn.js";

interface SignInProps {
  provider: SignIn;
  /** Why the person is here again, such as a sign-in that ended. */
  notice: string | null;
  onSignedIn: (session: Session) => void;
}

export function SignInScreen({ provider, notice, onSignedIn }: SignInProps) {
  const [person, setPerson] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await provider.signIn(person.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  return (
    <main className="entry" data-page="sign-in">
      <section className="entry-card" aria-labelledby="sign-in-title">
        <Brand />
        <h1 id="sign-in-title" className="entry-title">
          Sign in
        </h1>
        <p className="entry-lead">
          {provider.name === "development"
            ? "Development sign-in: name a test person. Each test person has an account of their own. The real sign-in arrives with the deployment."
            : "Sign in with your account."}
        </p>
        {notice !== null && (
          <p className="entry-notice" role="status">
            {notice}
          </p>
        )}
        <form
          className="entry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="entry-field">
            <span>Test person</span>
            <input
              value={person}
              autoComplete="username"
              required
              onChange={(e) => {
                setPerson(e.target.value);
              }}
            />
          </label>
          <button type="submit" className="button tone-accent" disabled={busy}>
            Sign in
          </button>
        </form>
        {error !== null && (
          <p className="entry-alert" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
