/**
 * One project's workspace (B0.5 T9 to T12, T20a).
 *
 * The project is asked of the server first: a project of another account, or one that does not
 * exist, is refused by the server, and its words are shown. While the server cannot be reached,
 * the screen says how many changes are kept on this computer and tries again.
 *
 * Once open, the project has a core worker of its own and a state link to the server (T10, T11).
 * Leaving it for another project first sends what is queued, then stops the link and ends the
 * worker (T12): nothing of it is kept, and no later request names it. If the model cannot be
 * opened or brought in step for a reason waiting will not mend, the screen says so and offers
 * to try again (B0.5 review, finding 7).
 *
 * The map and the Site panel (module D) work on the same worker and link: their commands are
 * queued and sent like any other, and what they show is asked of the worker.
 */
import { DrawingView } from "../views/DrawingView.js";
import { Notice } from "../design/parts.js";
import { FaultsProvider, PanelBoundary } from "../panels/PanelBoundary.js";
import { setServerOff } from "../shell/switches.js";
import { ReportsProvider, type ReportsServer } from "../reports/reportsContext.js";
import { RulesProvider, type RulesServer } from "../rules/rulesContext.js";
import { RulesNote3D } from "../rules/RulesOverlay3D.js";
import { useRules } from "../rules/store.js";
import { AgentsProvider, type AgentsServer } from "../agents/agentsContext.js";
import { useAi } from "../agents/store.js";
import { IssuesProvider, type IssuesServer } from "../issues/issuesContext.js";
import { useIssues } from "../issues/store.js";
import { FailedProject, type Failure } from "./FailedProject.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "../auth/signIn.js";
import { setGrouping } from "../format.js";
import { photonSearch } from "../map/address-search.js";
import type { ActionLog } from "../panels/CommandLine.js";
import { linkedPlotCore } from "../plot-entry/linked-core.js";
import type { PlotCore } from "../plot-entry/plot-core.js";
import { SiteProvider } from "../plot-entry/site.js";
import { PlanView } from "../concept-canvas/PlanView.js";
import { SitePanel } from "../plot-entry/SitePanel.js";
import { liveActionLog } from "../state/actionLog.js";
import { RegisterProvider, type Register } from "../elements/registerContext.js";
import { ModelProvider, type ModelTools } from "../state/modelContext.js";
import { linkedModelSource, ModelView } from "../state/modelView.js";
import { openIdbQueue } from "../state/idbQueue.js";
import { ProjectLink } from "../state/link.js";
import { ServerError, type Me, type ServerClient } from "../state/server.js";
import { CoreWorker } from "../state/worker/client.js";
import { afterHold, READY } from "../shell/store.js";
import { isOff } from "../shell/switches.js";
import { shellStore } from "../shell/useShell.js";
import { Workspace } from "../shell/Workspace.js";
import { View3D } from "../viewport3d/View3D.js";
import { setPageLink } from "../state/pageLink.js";

interface ProjectScreenProps {
  project: string;
  server: ServerClient;
  session: Session;
  go: (path: string) => void;
  /** Opens this project afresh: another option is its current one now. */
  reopen: () => void;
  onSignedOut: () => void;
  onSettings: () => void;
}

type Screen =
  | { state: "opening" }
  | { state: "waiting"; unsent: number | null }
  | { state: "refused"; message: string }
  | {
      state: "open";
      log: ActionLog;
      plot: PlotCore;
      model: ModelTools;
      /** Takes at once a change made on the server through another route. */
      check: () => Promise<void>;
      /** Makes such a change once the changes made here are stored (B0.26). */
      through: <T>(call: () => Promise<T>) => Promise<T>;
    };

const ME = "arcazar.me";
const SEARCH = photonSearch();

/** Who is signed in: from the server, kept for the session so a reload can count the queue
 * while the server cannot be reached. */
async function whoAmI(server: ServerClient, session: Session): Promise<Me> {
  const kept = sessionStorage.getItem(ME);
  if (kept !== null) {
    const me = JSON.parse(kept) as Me & { person?: string };
    if (me.person === session.person) return me;
  }
  const me = await server.me();
  sessionStorage.setItem(ME, JSON.stringify({ ...me, person: session.person }));
  return me;
}

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A change of this project waits for the drag whose own change is on its way (B0.26). */
const inTurn = <T,>(change: () => Promise<T>) => afterHold(shellStore, change);

export function ProjectScreen(props: ProjectScreenProps) {
  const { project, server, session, go, reopen, onSignedOut, onSettings } = props;
  const [screen, setScreen] = useState<Screen>({ state: "opening" });
  const check = screen.state === "open" ? screen.check : null;
  const link = screen.state === "open" ? screen.through : null;
  /** A change through another route of the server than the model's own: after a drag's own change,
   * and once every change made here is stored (B0.26). */
  const through = useCallback(
    <T,>(call: () => Promise<T>) => (link === null ? call() : inTurn(() => link(call))),
    [link],
  );
  /** The signed-in person's name, written on a rule value's confirmation (B0.6 module J). */
  const [who, setWho] = useState("");
  /** The project's register on the server, for the Elements table (B0.11 D2, D-098). An edit
   * is taken into the open model as soon as the route answers, not at the next check. */
  /** The rule routes for the Rules panel (B0.6 module J). A sheet attached or updated by the
   * server is taken into the open model at once, as an Elements edit is. */
  const rulesServer = useMemo<RulesServer>(
    () => ({
      project,
      person: who,
      governing: () => server.governing(project),
      govern: async (choice) => {
        await through(() => server.govern(project, choice));
        await check?.();
      },
      byeLaws: () => server.byeLaws(),
      questions: async () => (await server.openQuestions()).questions,
      sheets: () => server.ruleSheets(),
      store: (sheet) => server.storeRuleSheet(sheet),
      version: async (sheet, version) => (await server.ruleSheetVersion(sheet, version)).sheet,
      attach: async (sheet, version, update, authority) => {
        await through(() =>
          server.attachRuleSheet(project, {
            sheet,
            version,
            update,
            ...(authority === undefined ? {} : { authority }),
          }),
        );
        await check?.();
      },
      upload: (file) => server.upload(project, file),
      research: (ask) => server.research(project, ask),
      job: (job) => server.job(project, job),
      report: (job) => server.researchReport(project, job),
    }),
    [server, project, check, through, who],
  );
  // B0.8 module E: the report routes of this project.
  const reportsServer = useMemo<ReportsServer>(
    () => ({
      start: () => server.startReport(project),
      list: () => server.reports(project),
      file: (report, kind) => server.reportFile(project, report, kind),
    }),
    [server, project],
  );
  // B0.7 module D: the agents' routes of this project.
  const agentsServer = useMemo<AgentsServer>(
    () => ({
      model: () => server.aiModel(),
      team: () => server.agentTeam(project),
      write: (agent, body) => server.writeAgent(project, agent, body),
      log: (agent) => server.agentLog(project, agent),
      runs: () => server.agentRuns(project),
      work: async () => (await server.agentWork(project)).runs,
      look: () => server.agentWork(project),
      keys: server,
      answerInvitation: (answered) => server.answerInvitation(answered),
      run: (run) => server.agentRun(project, run),
      start: (request, tasks) => server.startAgents(project, request, tasks),
      stop: (run) => server.endAgents(project, run, "stop"),
      discard: (run, confirm) => server.endAgents(project, run, "discard", confirm),
      connect: (label) => server.connectAssistant(project, label),
      picture: (run, task) => server.agentPicture(project, run, task),
      shapes: (run, task) => server.agentShapes(project, run, task),
      keep: async (run, task, confirm) => {
        await through(() => server.keepOption(project, run, task, confirm));
        reopen();
      },
      back: async (run) => {
        await through(() => server.takeKeepBack(project, run));
        reopen();
      },
    }),
    [server, project, through, reopen],
  );
  const register = useMemo<Register>(() => {
    const route: Register = {
      rows: (needsInput) => server.elements(project, needsInput),
      edit: async (lines) => {
        const answer = await server.editElements(project, lines);
        return answer;
      },
    };
    return {
      ...route,
      edit: async (lines) => {
        const answer = await through(() => route.edit(lines));
        await check?.();
        return answer;
      },
    };
  }, [server, project, check, through]);
  const [failed, setFailed] = useState<Failure | null>(null);
  // B0.9: the self-audit's routes of this project, also when its design does not open.
  const opens = failed === null;
  const issuesServer = useMemo<IssuesServer>(
    () => ({
      list: () => server.issues(project),
      one: (issue) => server.issue(project, issue),
      repairs: () => server.repairs(project),
      counts: () => server.issueCounts(project),
      ready: () => server.ready(project),
      audit: () => server.audit(project),
      fix: (issue) => server.onIssue(project, issue, "fix"),
      dismiss: (issue, reason) => server.onIssue(project, issue, "dismiss", { reason }),
      reopen: (issue) => server.onIssue(project, issue, "reopen"),
      openEarlier: async (issue) => {
        const call = () => server.onIssue(project, issue, "open-earlier");
        if (opens) await through(call);
        else {
          // A design that does not open can store nothing more: what is unsent goes to the new one.
          const { option } = (await server.issue(project, issue)).issue;
          const { account } = await whoAmI(server, session);
          if (option !== null) await (await openIdbQueue()).release(account, project, option);
          await call();
        }
        reopen();
      },
      keep: async (repair) => {
        const call = () => server.onRepair(project, repair, "keep");
        await (opens ? through(call) : call());
        if (opens) await check?.();
        else reopen();
      },
      refuse: (repair) => server.onRepair(project, repair, "refuse"),
      runOf: (sequence) => server.runOf(project, sequence),
    }),
    [server, session, project, check, through, reopen, opens],
  );
  const reportFault = useCallback(
    (module: string, code: string) => server.reportFault(project, module, code),
    [server, project],
  );

  useEffect(() => {
    let live = true;
    let link: ProjectLink | null = null;
    let disposeLog: () => void = () => undefined;
    let stopModel: () => void = () => undefined;
    let unsent: number | null = null;
    const s = () => shellStore.getState();

    /** Calls the server until it answers; a refusal or an ended sign-in is not retried. */
    const untilAnswered = async <T,>(call: () => Promise<T>): Promise<T> => {
      for (let wait = 500; ; wait = Math.min(wait * 2, 8000)) {
        try {
          return await call();
        } catch (e) {
          if (!(e instanceof ServerError) || e.clientError || e.signedOut || !live) throw e;
          setScreen({ state: "waiting", unsent });
          await new Promise((r) => setTimeout(r, wait));
        }
      }
    };

    const open = async () => {
      const me = await untilAnswered(() => whoAmI(server, session));
      if (live) setWho(me.name || me.email);
      const queue = await openIdbQueue();
      unsent = (await queue.list(me.account, project)).length;
      const record = await untilAnswered(() => server.project(project));
      // The operator's module switches (B0.6 module J, R29). If they cannot be read, every
      // module stays on: a switch hides a module, it never stops the project opening.
      const off = await server.switches().catch(() => {
        // Review finding 6: said, so an operator's switch that did not take is seen.
        if (live) s().setStatus("The module switches could not be read; every module stays on.");
        return [];
      });
      // Not after the project is left: the cleanup has cleared the switches for the next one.
      if (live) setServerOff(off);
      void server.projects().then((all) => {
        if (live) s().setProjects(all.map((p) => ({ id: p.id, name: p.name })));
      });
      if (!live) return;
      const worker = CoreWorker.start();
      const opened = new ProjectLink({
        account: me.account,
        person: me.user,
        project,
        worker,
        server,
        queue,
        whenOnline: (callback) => {
          window.addEventListener("online", callback);
          return () => {
            window.removeEventListener("online", callback);
          };
        },
      });
      link = opened;
      let said: string | null = null;
      opened.subscribe(() => {
        const status = opened.status();
        s().setLink({
          connection: status.connection,
          unsent: status.unsent,
          retrying: status.retrying,
        });
        if (status.message !== null && status.message !== said) s().setStatus(status.message);
        said = status.message;
        if (live) {
          setFailed(
            status.failed
              ? {
                  message: status.message ?? "The project could not be opened.",
                  // Another engine on the server (B0.14 R18): only a new page can mend it.
                  reload: status.reload,
                  retry: () => {
                    opened.retry();
                  },
                }
              : null,
          );
        }
        if (status.connection === "signedOut") onSignedOut();
      });
      const tell = (e: unknown) => {
        s().setStatus(failure(e));
      };
      const leaveFor = (path: string) => {
        // The moment leaving the project begins, for B0.5's V15 (D-125 item 5), on the clock of
        // `Date.now()`.
        performance.mark("arcazar.leave", { detail: { project, at: Date.now() } });
        void inTurn(() => opened.leave()).then(({ left, message }) => {
          if (left) go(path);
          else if (message !== undefined) s().setStatus(message);
        });
      };
      s().setProject(
        { id: record.id, name: record.name },
        {
          undo: () => void opened.undo().catch(tell),
          redo: () => void opened.redo().catch(tell),
          switchTo: (id) => {
            leaveFor(`/projects/${id}`);
          },
          allProjects: () => {
            leaveFor("/");
          },
        },
      );
      const log = liveActionLog(opened, me.user);
      disposeLog = log.dispose;
      setPageLink({
        project,
        apply: (command) => inTurn(() => opened.apply(command)),
        undo: () => inTurn(() => opened.undo()),
        redo: () => inTurn(() => opened.redo()),
        query: (name, args) => opened.query(name, args),
        stateHash: () => opened.stateHash(),
        worker: () => opened.held(),
        selection: () => s().selection,
        select: (id) => {
          s().select(id);
        },
      });
      const view = new ModelView(linkedModelSource(opened));
      // F54: a project renamed in its information is renamed in the top row and in the lists too.
      // Only a change made while it is open counts: a name that differed before stays as it is.
      let first: string | undefined;
      let shown = record.name;
      let renaming = Promise.resolve();
      view.subscribe(() => {
        const held = view.current()?.project?.name;
        if (!live || held === undefined) return;
        first ??= held;
        const name = held === first ? record.name : held;
        if (name === shown || name.trim() === "") return;
        shown = name;
        s().renameProject({ id: record.id, name });
        // One after another, so that the last name given is the one that stays.
        renaming = renaming.then(() => server.renameProject(record.id, name).then(() => {}, tell));
      });
      const startView = () => {
        opened.start().then(
          () => {
            if (live) stopModel = view.start();
          },
          // Said on screen through the link's status, with a way to try again; the view starts
          // once the project opens.
          () => {
            const stop = opened.subscribe(() => {
              if (opened.status().opened) {
                stop();
                startView();
              }
            });
          },
        );
      };
      startView();
      // B0.18 R17 (fault 8): what the core refused is noted; when a later change succeeds and
      // the status bar still shows that refusal, the status bar goes back to Ready.
      let refusal: string | null = null;
      const noted = <T,>(answer: Promise<T>): Promise<T> =>
        answer.catch((e: unknown) => {
          refusal = failure(e);
          throw e;
        });
      const model: ModelTools = {
        view,
        apply: (command) =>
          noted(inTurn(() => opened.apply(command))).then((done) => {
            if (refusal !== null && refusal !== "" && s().status.includes(refusal)) {
              s().setStatus(READY);
            }
            refusal = null;
            return done;
          }),
        query: (name, args) => noted(opened.query(name, args)),
        call: (fn, request) => noted(worker.call(fn, request)),
        readTable: (bytes, request) => worker.readTable(bytes, request),
        writeTable: (request) => noted(worker.writeTable(request)),
      };
      const plot = linkedPlotCore(opened, worker);
      setScreen({
        state: "open",
        log,
        plot: { ...plot, apply: (name, args) => inTurn(() => plot.apply(name, args)) },
        model,
        check: () => opened.check(),
        through: (call) => opened.through(call),
      });
    };

    useAi.getState().opened(`${session.person}:${project}`);
    open().catch((e: unknown) => {
      if (!live) return;
      if (e instanceof ServerError && e.signedOut) onSignedOut();
      else setScreen({ state: "refused", message: failure(e) });
    });

    return () => {
      live = false;
      void link?.close();
      disposeLog();
      stopModel();
      setPageLink(null);
      s().setProject(null, null);
      s().setProjects([]);
      s().setLink({ connection: "connecting", unsent: 0 });
      setGrouping("international");
      // B0.6 module J (review finding 4): nothing of this project's rules, and no switch read
      // for it, stays for the next one.
      setServerOff([]);
      useRules.getState().clear();
      useAi.getState().clear();
      useIssues.getState().clear();
    };
  }, [project, server, session]);

  if (screen.state === "refused") {
    return (
      <main className="entry" data-page="refused">
        <section className="entry-card">
          <Notice role="alert">{screen.message}</Notice>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go("/");
            }}
          >
            Back to your projects
          </a>
        </section>
      </main>
    );
  }
  if (screen.state === "waiting") {
    const kept =
      screen.unsent === null || screen.unsent === 0
        ? ""
        : ` ${String(screen.unsent)} ${screen.unsent === 1 ? "change is" : "changes are"} kept on this computer and will be sent when it returns.`;
    return (
      <main className="entry" data-page="waiting">
        <section className="entry-card">
          <Notice>The server cannot be reached. Trying again.{kept}</Notice>
        </section>
      </main>
    );
  }
  if (screen.state === "opening") return null;
  if (failed !== null) {
    return (
      <FaultsProvider value={reportFault}>
        <IssuesProvider value={issuesServer}>
          <FailedProject failed={failed} />
        </IssuesProvider>
      </FaultsProvider>
    );
  }
  return (
    <FaultsProvider value={reportFault}>
      <IssuesProvider value={issuesServer}>
        <ModelProvider tools={screen.model}>
          <RegisterProvider value={register}>
            <RulesProvider value={rulesServer}>
              <ReportsProvider value={reportsServer}>
                <AgentsProvider value={agentsServer}>
                  <SiteProvider core={screen.plot} search={SEARCH}>
                    <Workspace
                      slots={{
                        // The plan in its own boundary: if it fails, the rest of the screen goes on and
                        // the work it held leaves no record behind (B0.19 R11).
                        plan: (
                          <PanelBoundary
                            code="web.canvas.failed"
                            message="The plan stopped working."
                            showError
                          >
                            <PlanView />
                          </PanelBoundary>
                        ),
                        elevation: (
                          <PanelBoundary
                            code="web.views.elevation_failed"
                            message="The elevation stopped working."
                            showError
                          >
                            <DrawingView kind="elevation" />
                          </PanelBoundary>
                        ),
                        section: (
                          <PanelBoundary
                            code="web.views.section_failed"
                            message="The section stopped working."
                            showError
                          >
                            <DrawingView kind="section" />
                          </PanelBoundary>
                        ),
                        "3d": (
                          <View3D>
                            {!isOff("web.rules") && (
                              <PanelBoundary code="web.rules.failed" quiet>
                                <RulesNote3D />
                              </PanelBoundary>
                            )}
                          </View3D>
                        ),
                      }}
                      panels={<SitePanel />}
                      actionLog={screen.log}
                      onSettings={onSettings}
                    />
                  </SiteProvider>
                </AgentsProvider>
              </ReportsProvider>
            </RulesProvider>
          </RegisterProvider>
        </ModelProvider>
      </IssuesProvider>
    </FaultsProvider>
  );
}
