/**
 * Signing in (B0.5 T9, D-048). The application signs in through the `SignIn` interface. Until the
 * sign-in service is deployed (D-037, D-038), the development provider asks the test harness
 * (`tests/web/server/harness.py`) for a token for a named test person. The Identity Platform
 * provider is named here and arrives with the deployment.
 *
 * The session is kept in the browser's session storage: it ends when the tab is closed, and the
 * token is never written anywhere else.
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

/** Keeps the session in a storage, normally the browser's session storage. */
export class SessionKeeper {
  constructor(private readonly storage: Storage) {}

  /** The session, or null when signed out or when what is stored cannot be read. */
  current(): Session | null {
    try {
      const found = JSON.parse(this.storage.getItem(KEY) ?? "null") as Session | null;
      return typeof found?.token === "string" && typeof found.person === "string" ? found : null;
    } catch {
      return null;
    }
  }

  keep(session: Session): void {
    this.storage.setItem(KEY, JSON.stringify(session));
  }

  end(): void {
    this.storage.removeItem(KEY);
  }
}
