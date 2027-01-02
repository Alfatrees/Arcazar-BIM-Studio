/**
 * The sign-in screen (B0.5 T9). In development a person signs in by naming a test person; the
 * harness gives the token (D-048). The real sign-in arrives with the deployment.
 */
import { FormRow, Notice, TextInput } from "../design/parts.js";
import { useState } from "react";
import { Button, Brand } from "../design/controls.js";
import type { Session, SignIn, SignInName } from "../auth/signIn.js";

/** What the screen says for each way of signing in. */
const WORDS: Record<SignInName, { title: string; lead: string; field: string; act: string }> = {
  development: {
    title: "Sign in",
    lead: "Development sign-in: name a test person. Each test person has an account of their own. The real sign-in arrives with the deployment.",
    field: "Test person",
    act: "Sign in",
  },
  "identity-platform": {
    title: "Sign in",
    lead: "Sign in with your account.",
    field: "Test person",
    act: "Sign in",
  },
  // The first start of the installed application (B1.22 R9).
  desktop: {
    title: "Welcome",
    lead: "What is your name? It stands on your reports, and you can change it in Settings. Arcazar will not ask again.",
    field: "Your name",
    act: "Open Arcazar",
  },
};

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
  const words = WORDS[provider.name];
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
          {words.title}
        </h1>
        <p className="entry-lead">{words.lead}</p>
        {notice !== null && <Notice>{notice}</Notice>}
        <form
          className="entry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <FormRow label={words.field}>
            {" "}
            <TextInput
              value={person}
              autoComplete="username"
              required
              onChange={(e) => {
                setPerson(e.target.value);
              }}
            />
          </FormRow>
          <Button type="submit" tone="accent" ready={!busy}>
            {words.act}
          </Button>
        </form>
        {error !== null && <Notice role="alert">{error}</Notice>}
      </section>
    </main>
  );
}
