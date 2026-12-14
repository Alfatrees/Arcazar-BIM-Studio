/**
 * Signing in (B0.5 T9, D-048). The application signs in through the `SignIn` interface. Until the
 * sign-in service is deployed (D-037, D-038), the development provider asks the test harness
 * (`tests/web/server/harness.py`) for a token for a named test person. The Identity Platform
 * provider is named here and arrives with the deployment.
 *
 * The session is kept in the tab's session storage and, so that a project's address opened in a
 * new tab of the same browser needs no second sign-in (B0.18 R19), in the browser's local
 * storage too. Signing out removes it from both; the token is never written anywhere else.
 */

/** A signed-in session: who, and the token the server checks. */
export interface Session {
  person: string;
  token: string;
  provider: SignInName;
}

export type SignInName = "development" | "identity-platform";

/** A way of signing in. `signIn` rejects with an `Error` whose message a person can act on. */
export interface SignIn {
  name: SignInName;
  signIn(person: string): Promise<Session>;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Signs in a test person through the harness's `/dev/sign-in` route. */
export function developmentSignIn(fetcher: Fetcher = (u, i) => fetch(u, i)): SignIn {
  return {
    name: "development",
    async signIn(person) {
      let answer: Response;
      try {
        answer = await fetcher("/dev/sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ person }),
        });
      } catch {
        throw new Error("The development sign-in cannot be reached. Is the test server running?");
      }
      const body = (await answer.json()) as {
        token?: string;
        error?: { message: string };
      };
      if (!answer.ok || body.token === undefined) {
        throw new Error(body.error?.message ?? "The development sign-in refused.");
      }
      return { person, token: body.token, provider: "development" };
    },
  };
}

/** Google Identity Platform (D-037). Not yet: it arrives with the deployment (D-038, D-048). */
export function identityPlatformSignIn(): SignIn {
  return {
    name: "identity-platform",
    signIn: () =>
      Promise.reject(
        new Error("Sign-in with Google Identity Platform arrives with the deployment (D-048)."),
      ),
  };
}

/** The provider this build uses: the deployment's, unless the build names the development one
 * (`VITE_SIGN_IN=development`). Only the test harness's build does (B0.5 review). */
export function chosenSignIn(): SignIn {
  return import.meta.env.VITE_SIGN_IN === "development"
    ? developmentSignIn()
    : identityPlatformSignIn();
}

const KEY = "arcazar.session";

/** Keeps the session in the tab's storage, normally the browser's session storage, and in a
 * storage shared by the browser's tabs, normally its local storage. A tab keeps the person it
 * signed in as; a new tab starts with the browser's last sign-in. */
export class SessionKeeper {
  constructor(
    private readonly storage: Storage,
    private readonly shared?: Storage,
  ) {}

  /** The session, or null when signed out or when what is stored cannot be read. */
  current(): Session | null {
    const own = read(this.storage);
    if (own !== null) return own;
    const found = this.shared === undefined ? null : read(this.shared);
    if (found !== null) this.storage.setItem(KEY, JSON.stringify(found));
    return found;
  }

  keep(session: Session): void {
    this.storage.setItem(KEY, JSON.stringify(session));
    this.shared?.setItem(KEY, JSON.stringify(session));
  }

  end(): void {
    this.storage.removeItem(KEY);
    this.shared?.removeItem(KEY);
  }
}

function read(storage: Storage): Session | null {
  try {
    const found = JSON.parse(storage.getItem(KEY) ?? "null") as Session | null;
    return typeof found?.token === "string" && typeof found.person === "string" ? found : null;
  } catch {
    return null;
  }
}
