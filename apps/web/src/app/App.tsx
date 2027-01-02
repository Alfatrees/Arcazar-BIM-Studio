/**
 * The application's pages (B0.5 T9): sign-in at `/sign-in`, the person's projects at `/`, a
 * project's workspace at `/projects/<id>`, settings at `/settings` and each part of them at
 * `/settings/<part>` (B0.29 R1), and the bye-law database at
 * `/bye-laws`, with an order in English at `/bye-laws/orders/<id>`, and the agents of a project at
 * `/projects/<id>/agents`. Every page but sign-in needs a session; without one the person is sent
 * to sign in.
 */
import { Notice } from "../design/parts.js";
import { Button } from "../design/controls.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AgentsPage } from "../agents/AgentsPage.js";
import { agentsPageOf } from "../agents/agentsPath.js";
import { useAgentDrafts } from "../agents/agentDrafts.js";
import { useChatChoice } from "../agents/chatChoice.js";
import { useInvitation } from "../agents/store.js";
import { useAnnotations, useSheetChoice } from "../annotations/store.js";
import { theShell } from "../auth/shell.js";
import { installedWindow } from "../shell/installed.js";
import {
  chosenSignIn,
  NameNeeded,
  SESSION_CHANNEL,
  SessionKeeper,
  type Session,
} from "../auth/signIn.js";
import { ServerClient } from "../state/server.js";
import { ByeLaws } from "../rules/ByeLaws.js";
import { Order } from "../rules/Order.js";
import { useDrafts } from "../rules/drafts.js";
import { BYE_LAWS, byeLawsFrom, orderOf } from "../rules/byeLawsPage.js";
import { Settings } from "../shell/Settings.js";
import { isSettings, partOfPath, SETTINGS, settingsPath } from "../shell/settingsPath.js";
import { UNITS_FAILED, unitsGate, useUnitsGate } from "../shell/unitsGate.js";
import { useShell } from "../shell/useShell.js";
import { ProjectList } from "./ProjectList.js";
import { ProjectScreen } from "./ProjectScreen.js";
import { SignInScreen } from "./SignInScreen.js";

const keeper = new SessionKeeper(
  sessionStorage,
  typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(SESSION_CHANNEL),
);
const LAST = "arcazar.lastProject";
const PROJECT_PATH = /^\/projects\/([^/]+)$/;

export function App() {
  const [path, setPath] = useState(location.pathname);
  const [session, setSession] = useState<Session | null>(() => keeper.current());
  // A tab with no session first asks the open tabs for theirs (B0.18 R19), briefly.
  const [asking, setAsking] = useState(() => keeper.current() === null);
  const [notice, setNotice] = useState<string | null>(null);
  // The page asked for before signing in, opened once signed in (B0.18 R19).
  const [wanted, setWanted] = useState<string | null>(null);
  const focusRequest = useShell((s) => s.focusRequest);
  const units = useUnitsGate();
  // Counted up to open the same project afresh, on another option (B0.7).
  const [opening, setOpening] = useState(0);
  const reopen = useCallback(() => {
    setOpening((n) => n + 1);
  }, []);
  const server = useMemo(
    () =>
      session === null
        ? null
        : new ServerClient(
            session.token,
            undefined,
            undefined,
            session.provider !== "desktop"
              ? undefined
              : async () => {
                  const again = await chosenSignIn().signIn("");
                  keeper.keep(again);
                  return again.token;
                },
          ),
    [session],
  );
  const go = (to: string, replace = false) => {
    if (replace) history.replaceState(null, "", to);
    else history.pushState(null, "", to);
    setPath(location.pathname);
  };
  const signOut = (why: string | null = null) => {
    keeper.end();
    sessionStorage.removeItem(LAST);
    useDrafts.getState().clear();
    useAgentDrafts.getState().clear();
    setSession(null);
    setNotice(why);
    go("/sign-in");
  };
  // Each person's own annotations (B0.21).
  useEffect(() => {
    if (session === null) return;
    const who = session.key ?? session.person;
    useAnnotations.getState().signedIn(who);
    useSheetChoice.getState().signedIn(who);
    useInvitation.getState().signedIn(who);
    useChatChoice.getState().signedIn(who);
  }, [session]);
  useEffect(() => {
    useInvitation.setState({
      keep: server === null ? null : (answered) => server.answerInvitation(answered),
    });
  }, [server]);
  useEffect(() => {
    if (asking && theShell() !== null) {
      // The installed application: each window signs in by itself, and a person is asked only
      // for their name, at the first start (B1.22 R9).
      chosenSignIn()
        .signIn("")
        .then(
          (s) => {
            keeper.keep(s);
            setSession(s);
          },
          (e: unknown) => {
            if (!(e instanceof NameNeeded)) setNotice(e instanceof Error ? e.message : String(e));
          },
        )
        .finally(() => {
          setAsking(false);
        });
    } else if (asking) {
      void keeper.handOver(undefined, setSession).then((handed) => {
        if (handed !== null) setSession(handed);
        setAsking(false);
      });
    }
    // Another tab signed out: this tab's session has ended too (it is not said again).
    return keeper.onEnded(() => {
      sessionStorage.removeItem(LAST);
      useDrafts.getState().clear();
      useAgentDrafts.getState().clear();
      setSession(null);
      go("/sign-in");
    });
  }, []);
  useEffect(installedWindow, []);
  useEffect(() => {
    const back = () => {
      setPath(location.pathname);
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
    };
  }, []);
  useEffect(() => {
    if (focusRequest?.startsWith("settings.") === true && !isSettings(path)) go(SETTINGS);
  }, [focusRequest, path]);
  const needsSession = path !== "/sign-in";
  useEffect(() => {
    if (asking) return;
    if (needsSession && session === null) {
      if (path !== "/") setWanted(path + location.hash);
      go("/sign-in", true);
    }
    if (!needsSession && session !== null) {
      go(wanted ?? "/", true);
      setWanted(null);
    }
  }, [needsSession, session, asking]);

  if (asking) return null;
  if (session === null) {
    if (needsSession) return null;
    return (
      <SignInScreen
        provider={chosenSignIn()}
        notice={notice}
        onSignedIn={(s) => {
          keeper.keep(s);
          setNotice(null);
          setSession(s);
        }}
      />
    );
  }
  if (!needsSession || server === null) return null;
  const ended = () => {
    signOut("Your sign-in has ended. Sign in again.");
  };
  const order = orderOf(path);
  if (order !== null)
    return (
      <Order
        server={server}
        id={order}
        onBack={() => {
          // The page before keeps its own way back.
          if (history.state === null) go(BYE_LAWS);
          else history.back();
        }}
        onSignedOut={ended}
      />
    );
  if (path === BYE_LAWS) {
    return (
      <ByeLaws
        server={server}
        onBack={() => {
          go(byeLawsFrom());
        }}
        onSignedOut={ended}
      />
    );
  }
  if (isSettings(path)) {
    return (
      <Settings
        server={server}
        part={partOfPath(path)}
        onPart={(part, setting, replace) => {
          go(settingsPath(part, setting), replace);
        }}
        project={sessionStorage.getItem(LAST)}
        account={{
          session,
          onSignOut: () => {
            signOut();
          },
        }}
        onBack={() => {
          const last = sessionStorage.getItem(LAST);
          go(last === null ? "/" : `/projects/${last}`);
        }}
      />
    );
  }
  const agents = agentsPageOf(path);
  if (agents !== null) {
    sessionStorage.setItem(LAST, agents.project);
    return (
      <AgentsPage
        key={agents.project}
        server={server}
        project={agents.project}
        agent={agents.agent}
        onBack={() => {
          go(`/projects/${agents.project}`);
        }}
        onSignedOut={ended}
      />
    );
  }
  const project = PROJECT_PATH.exec(path)?.[1];
  if (project !== undefined) {
    sessionStorage.setItem(LAST, project);
    // A project's screens format values: they wait for the units function (B0.18 T7).
    if (units === "loading") return null;
    if (units === "failed") {
      return (
        <main className="entry" data-page="failed">
          <section className="entry-card">
            <Notice role="alert">{UNITS_FAILED}</Notice>
            <Button tone="chip" onClick={unitsGate.retry}>
              Retry
            </Button>
          </section>
        </main>
      );
    }
    return (
      <ProjectScreen
        key={`${project}:${String(opening)}`}
        project={project}
        reopen={reopen}
        server={server}
        session={session}
        go={go}
        onSignedOut={ended}
        onSettings={() => {
          go(SETTINGS);
        }}
      />
    );
  }
  return (
    <ProjectList
      server={server}
      session={session}
      open={(id) => {
        go(`/projects/${id}`);
      }}
      onSignOut={() => {
        signOut();
      }}
      onSignedOut={ended}
    />
  );
}
