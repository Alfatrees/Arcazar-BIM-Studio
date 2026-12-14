/**
 * Signing in (B0.5 T9, D-048). The application signs in through the `SignIn` interface. Until the
 * sign-in service is deployed (D-037, D-038), the development provider asks the test harness
 * (`tests/web/server/harness.py`) for a token for a named test person. The Identity Platform
 * provider is named here and arrives with the deployment.
 *
 * The session is kept in the tab's session storage only: it ends when the tab is closed, and the
 * token is never written anywhere else. So that a project's address opened in a new tab of the
 * same browser needs no second sign-in (B0.18 R19), a new tab with no session asks the open tabs
 * over a broadcast channel, and an open signed-in tab hands its session over. Signing out in one
 * tab tells every tab to end its session.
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

/** What open tabs say to each other on the session channel. */
type SessionMessage = { kind: "ask" } | { kind: "session"; session: Session } | { kind: "end" };

/** The name of the channel the application's tabs share. */
export const SESSION_CHANNEL = "arcazar-session";

/** Keeps the session in a storage, normally the tab's session storage. With a channel shared by
 * the browser's open tabs, it answers a new tab's request with its session, takes a session
 * handed over, and hears a sign-out made in another tab. */
export class SessionKeeper {
  private readonly ended = new Set<() => void>();

  constructor(
    private readonly storage: Storage,
    private readonly channel?: BroadcastChannel,
  ) {
    channel?.addEventListener("message", (e: MessageEvent<SessionMessage>) => {
      if (e.data.kind === "ask") {
        const own = this.current();
        if (own !== null) channel.postMessage({ kind: "session", session: own });
      } else if (e.data.kind === "end") {
        this.storage.removeItem(KEY);
        for (const told of this.ended) told();
      }
    });
  }

  /** The session, or null when signed out or when what is stored cannot be read. */
  current(): Session | null {
    try {
      return valid(JSON.parse(this.storage.getItem(KEY) ?? "null"));
    } catch {
      return null;
    }
  }

  /** The tab's session, or else one an open tab hands over within `wait` milliseconds, kept as
   * this tab's own; null when no open tab is signed in. */
  handOver(wait = 500): Promise<Session | null> {
    const own = this.current();
    const channel = this.channel;
    if (own !== null || channel === undefined) return Promise.resolve(own);
    return new Promise((resolve) => {
      const done = (session: Session | null) => {
        clearTimeout(timer);
        channel.removeEventListener("message", heard);
        if (session !== null) this.keep(session);
        resolve(session);
      };
      const heard = (e: MessageEvent<SessionMessage>) => {
        if (e.data.kind === "session") {
          const session = valid(e.data.session);
          if (session !== null) done(session);
        }
      };
      const timer = setTimeout(() => {
        done(null);
      }, wait);
      channel.addEventListener("message", heard);
      channel.postMessage({ kind: "ask" } satisfies SessionMessage);
    });
  }

  keep(session: Session): void {
    this.storage.setItem(KEY, JSON.stringify(session));
  }

  /** Ends the session in this tab and tells the other open tabs to end theirs. */
  end(): void {
    this.storage.removeItem(KEY);
    this.channel?.postMessage({ kind: "end" } satisfies SessionMessage);
  }

  /** Calls `told` when another tab signs out; returns the way to stop. */
  onEnded(told: () => void): () => void {
    this.ended.add(told);
    return () => {
      this.ended.delete(told);
    };
  }
}

function valid(found: unknown): Session | null {
  const s = found as Partial<Session> | null;
  return typeof s?.token === "string" && typeof s.person === "string" ? (s as Session) : null;
}
