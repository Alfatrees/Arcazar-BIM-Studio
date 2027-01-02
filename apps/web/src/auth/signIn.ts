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

import { theShell, type DesktopShell } from "./shell.js";

/** A signed-in session: who, and the token the server checks. */
export interface Session {
  person: string;
  /** What this person's own choices are kept under; their name when it is not given. */
  key?: string;
  token: string;
  provider: SignInName;
}

export type SignInName = "development" | "identity-platform" | "desktop";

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

/** The server does not know the person's name yet: it is the first start. */
export class NameNeeded extends Error {}

/** The one person of this computer (B1.22 R9, R10). The shell gives a code, which the server takes
 * once. `person` is their name at the first start, and is empty from then on. */
export function desktopSignIn(
  shell: DesktopShell,
  fetcher: Fetcher = (u, i) => fetch(u, i),
): SignIn {
  return {
    name: "desktop",
    async signIn(person) {
      const code = await shell.sessionCode();
      let answer: Response;
      try {
        answer = await fetcher("/api/v1/desktop/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(person === "" ? { code } : { code, name: person }),
        });
      } catch {
        throw new Error("Arcazar's own server did not answer. Try again in a moment.");
      }
      const body = (await answer.json()) as {
        token?: string;
        name?: string;
        error?: { code: string; message: string };
      };
      if (body.error?.code === "server.accounts.name_needed")
        throw new NameNeeded(body.error.message);
      if (!answer.ok || body.token === undefined || body.name === undefined)
        throw new Error(body.error?.message ?? "This window could not sign in.");
      // The name may change; what the person has chosen stays theirs.
      return { person: body.name, key: "this-computer", token: body.token, provider: "desktop" };
    },
  };
}

/** The provider this build uses: the installed application's in its own window, and otherwise the deployment's, unless the build names the development one
 * (`VITE_SIGN_IN=development`). Only the test harness's build does (B0.5 review). */
export function chosenSignIn(): SignIn {
  const shell = theShell();
  if (shell !== null) return desktopSignIn(shell);
  return import.meta.env.VITE_SIGN_IN === "development"
    ? developmentSignIn()
    : identityPlatformSignIn();
}

const KEY = "arcazar.session";

/** What open tabs say to each other on the session channel. An answer names the ask it is for:
 * it signs in the tab that asked, and no other. */
type SessionMessage =
  { kind: "ask"; id: string } | { kind: "session"; session: Session; to: string } | { kind: "end" };

/** The name of the channel the application's tabs share. */
export const SESSION_CHANNEL = "arcazar-session";

/** Keeps the session in a storage, normally the tab's session storage. With a channel shared by
 * the browser's open tabs, it answers a new tab's request with its session, takes a session
 * handed over, and hears a sign-out made in another tab. */
export class SessionKeeper {
  private readonly ended = new Set<() => void>();
  /** Stops listening for the answer to this tab's own ask. */
  private stopAsking: () => void = () => undefined;

  constructor(
    private readonly storage: Storage,
    private readonly channel?: BroadcastChannel,
  ) {
    channel?.addEventListener("message", (e: MessageEvent<SessionMessage>) => {
      if (e.data.kind === "ask") {
        const own = this.current();
        if (own !== null) channel.postMessage({ kind: "session", session: own, to: e.data.id });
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
   * this tab's own; null when no open tab is signed in. A tab that is busy opening a project
   * answers later than that: `late` then hears of the session, unless this tab has signed in or
   * every tab has signed out in the meantime. */
  handOver(wait = 500, late?: (session: Session) => void): Promise<Session | null> {
    const own = this.current();
    const channel = this.channel;
    if (own !== null || channel === undefined) return Promise.resolve(own);
    const id = crypto.randomUUID();
    return new Promise((resolve) => {
      let waiting = true;
      const stop = () => {
        channel.removeEventListener("message", heard);
      };
      this.stopAsking = stop;
      const heard = (e: MessageEvent<SessionMessage>) => {
        if (e.data.kind === "end") stop();
        else if (e.data.kind === "session" && e.data.to === id) {
          const session = valid(e.data.session);
          if (session === null) return;
          clearTimeout(timer);
          this.keep(session);
          if (waiting) resolve(session);
          else late?.(session);
        }
      };
      const timer = setTimeout(() => {
        waiting = false;
        if (late === undefined) stop();
        resolve(null);
      }, wait);
      channel.addEventListener("message", heard);
      channel.postMessage({ kind: "ask", id } satisfies SessionMessage);
    });
  }

  /** Keeps the session as this tab's own. An answer still on its way is no longer wanted. */
  keep(session: Session): void {
    this.stopAsking();
    this.storage.setItem(KEY, JSON.stringify(session));
  }

  /** Ends the session in this tab and tells the other open tabs to end theirs. */
  end(): void {
    this.stopAsking();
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
