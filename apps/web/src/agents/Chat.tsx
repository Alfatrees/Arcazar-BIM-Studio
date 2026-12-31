/**
 * B0.24 point 14: the chat of the new screen, at the bottom middle over the drawing: folded to its
 * line, or open. It says in every state whether an AI can answer (`chatState.ts`), finds tools by
 * name without one, and holds what the present panel holds: the work, the agents with their log,
 * earlier work, and the ways to connect. It works no figure out.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import "./agents.css";
import "./chat.css";
import { Button, Icon, IconButton } from "../design/controls.js";
import type { IconName } from "../design/icons.js";
import { ListItem, Notice, TextArea } from "../design/parts.js";
import { Tabs } from "../design/Tabs.js";
import { planted } from "../panels/PanelBoundary.js";
import { control, laterOnNew } from "../shell/commands.js";
import { openSettings } from "../shell/settingsPath.js";
import { useCueSpeaks } from "../shell/frame/Cue.js";
import type { FrameSizes } from "../shell/frame/measure.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useDrawnProposal, useProposal } from "../state/proposal.js";
import { ServerError, type ModelInfo } from "../state/server.js";
import type { AgentsServer } from "./agentsContext.js";
import { openAgent } from "./agentsPath.js";
import {
  chatState,
  everConnected,
  SIGNED_OUT,
  stateWords,
  whyNot,
  type ChatState,
} from "./chatState.js";
import { Connect } from "./Connect.js";
import { ProposalBar } from "./Proposal.js";
import { useChoice } from "./useChoice.js";
import { useGhost } from "./useGhost.js";
import { findTools, type Found } from "./find.js";
import { LONGEST, ReadyJobs, TOO_LONG } from "./Jobs.js";
import { Log } from "./Log.js";
import { RoomBeside } from "./RoomBeside.js";
import { GoBack, RunView, StopRun } from "./RunView.js";
import { useChatChoice } from "./chatChoice.js";
import { useAi, useInvitation, type AiTab } from "./store.js";
import { Team } from "./Team.js";
import { Remedy } from "./Remedy.js";
import { OFF, useHeard, useSeen } from "./useSeen.js";
import { useWork } from "./useWork.js";
import { Earlier } from "./Work.js";
import { useFinished } from "./useFinished.js";
import { inShort, isBusy, offered, runWords } from "./words.js";

const LIST = (server: AgentsServer) => server.work();
const c = (name: string) => control(`panels.arcazar-ai.${name}`);
const MODEL_AND_KEYS = "settings.arcazar-ai.model-and-keys";
const INVITATION =
  "Connect an AI to let the agents work with you. Everything else works without one.";
/** The longest task the server takes for one agent. */
const LONGEST_TASK = 2000;
const TOO_LONG_TASK =
  "One agent takes at most 2,000 characters. Make it shorter, or let the supervisor answer first: AI settings, Chat.";
const NOT_CONNECTED = "AI is not connected";
const TITLES: Record<AiTab, string> = {
  work: "Arcazar AI",
  team: "Agents",
  log: "Agents",
  earlier: "Earlier",
  connect: "Connect",
};
const THINKS: Record<ModelInfo["kind"], string> = {
  none: "",
  test: "Test model. It follows a fixed script.",
  "own-plan": "Arcazar AI thinks with your own Claude plan.",
  real: "Arcazar AI thinks with a model of Anthropic. Your key pays, within your caps.",
};
/** Refusals that are a state of the AI: its words say more than the refusal's (R36). */
const STATES = new Set([
  OFF,
  "server.gateway.key_missing",
  "server.gateway.plan_limit",
  "server.gateway.paid_usage",
  "server.gateway.program_missing",
  "server.gateway.signed_out",
  "server.gateway.no_key",
  "server.gateway.key_refused",
  "server.gateway.caps_missing",
  "server.gateway.no_seal",
  "server.gateway.day_reached",
  "server.gateway.month_reached",
  "server.gateway.provider_down",
  "server.gateway.no_credit",
  "server.gateway.provider_limit",
  "server.gateway.project_off",
]);

const NOT_HERE =
  "The agent you chose to answer first is not in this project, or is switched off here. Choose another one, or the supervisor.";
/** Refused since the agent that answers first, chosen for all projects, is not one of this one. */
const notHere = (e: unknown) =>
  e instanceof ServerError &&
  (e.code === "agents.profiles.unknown" || e.code === "agents.profiles.switched_off") &&
  useChatChoice.getState().first !== "";

/** The core's code of a start refused since the project has no bye-law (B0.26, backlog 165). */
const NO_SHEET = "core.rules.no_sheet";
const wantsRules = (e: unknown) =>
  e instanceof ServerError && (e.details as { module?: string } | undefined)?.module === NO_SHEET;

const open = (tab?: AiTab) => {
  if (tab !== undefined) useAi.getState().setTab(tab);
  shellStore.getState().runScreenAction("ai.ask");
};

/** The sign at the left of the line, and its name: the state is never told by colour alone. */
function sign(state: ChatState, words: string | null): { icon: IconName; label: string } {
  if (state.kind === "none") return { icon: "link", label: NOT_CONNECTED };
  if (state.kind === "assistant") return { icon: "agent", label: words ?? "" };
  if (words !== null) return { icon: "warn", label: words };
  return { icon: "ai", label: "Arcazar AI" };
}

function placeholder(state: ChatState, asks: boolean, narrow: boolean): string {
  if (asks || state.kind === "looking")
    return narrow ? "Ask or find a tool" : "Ask Arcazar AI, or find a tool";
  if (state.kind === "none") return narrow ? "No AI. Find a tool" : `Find a tool. ${NOT_CONNECTED}`;
  return "Find a tool";
}

interface Props {
  sizes: FrameSizes;
  onSettings: () => void;
}

export function Chat({ sizes, onSettings }: Props) {
  if (planted("web.chat.panel")) throw new Error("A fault planted by a test.");
  const isOpen = useShell((s) => s.panels.ai.open);
  const tab = useAi((s) => s.tab);
  const ask = useAi((s) => s.ask);
  const answered = useInvitation((s) => s.answered);
  const [note, setNote] = useState<string | null>(null);
  /** The message that no bye-law governs the project: the way to one stands beside it alone. */
  const [noRules, setNoRules] = useState<string | null>(null);
  const [marked, setMarked] = useState(0);
  /** The list is put away with Escape until the words change. */
  const [away, setAway] = useState(false);
  const box = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);
  /** A failure that the state may explain: said in its own words if the next look does not. */
  const unsaid = useRef<string | null>(null);
  const looking = useRef<() => void>(() => undefined);

  const fault = useCallback((e: unknown) => {
    unsaid.current = null;
    if (e === null) {
      setNote(null);
      return;
    }
    const said = e instanceof Error ? e.message : "Something went wrong.";
    if (wantsRules(e)) setNoRules(said);
    if (e instanceof ServerError && (e.status === 0 || STATES.has(e.code))) unsaid.current = said;
    else setNote(notHere(e) ? NOT_HERE : said);
    looking.current();
  }, []);
  /** A read that nobody asked for: if the server is gone, the state says so. */
  const missed = useCallback(
    (e: unknown) => {
      if (e instanceof ServerError && (e.status === 0 || STATES.has(e.code))) looking.current();
      else fault(e);
    },
    [fault],
  );
  const work = useWork(LIST, fault, missed);
  const { server, run, busy } = work;
  const { seen, look } = useSeen(server);
  useHeard(seen);
  const wanted = useChatChoice();
  useFinished(run);
  useGhost(server, run, missed);
  const ghost = useDrawnProposal();
  const shownTask = run?.tasks?.find((t) => t.number === ghost?.task);
  // An option asked for with "Show on the drawing": the chat leaves the drawing in sight.
  const chosen = useProposal((s) => s.chosen);
  const showing =
    tab === "work" &&
    run?.state === "waiting" &&
    chosen !== null &&
    chosen.run === run.id &&
    chosen.task !== null;
  const choice = useChoice(run, work.setShown, fault);
  looking.current = look;
  // A run that ends may have found out why no AI answers, or that it does again.
  const ended = run?.state;
  useEffect(() => {
    if (ended !== undefined) looking.current();
  }, [ended]);

  const now = Date.now();
  const state = chatState(seen, now);
  const words = stateWords(state, now);
  const explained =
    state.kind === "off" || state.kind === "unreachable" || state.kind === "attention";
  useEffect(() => {
    if (unsaid.current !== null && !explained) setNote(unsaid.current);
    unsaid.current = null;
  }, [seen, explained]);
  // When the server is back, what could not be read is read again.
  const { again } = work;
  const gone = state.kind === "unreachable";
  const wasGone = useRef(false);
  useEffect(() => {
    if (wasGone.current && !gone) {
      again();
      useProposal.getState().again();
    }
    wasGone.current = gone;
  }, [gone, again]);
  const why = whyNot(state, now);
  const invited = state.kind === "none" && !answered && !everConnected(seen.runs);

  const typed = ask.trim() !== "";
  const tools = findTools(ask);
  const asking: Found = { id: "ask", word: "Ask the agents", where: why ?? ask.trim(), icon: "ai" };
  // What works comes first: a planned tool is never what Enter does.
  const strong = tools[0]?.use !== undefined;
  const list =
    !typed || away || tools.length === 0 ? [] : strong ? [...tools, asking] : [asking, ...tools];
  const at = Math.min(marked, Math.max(0, list.length - 1));

  // The field is as high as its words; the style sheet ends it at 40% of the page (R30).
  const grow = useCallback(() => {
    const f = field.current;
    if (f === null) return;
    const top = f.scrollTop;
    f.style.height = "auto";
    f.style.height = `${String(f.scrollHeight)}px`;
    f.scrollTop = top;
  }, []);
  useLayoutEffect(grow, [grow, ask, isOpen, sizes.width]);
  // What stands over the drawing keeps above the chat; the drawing itself does not move.
  useLayoutEffect(() => {
    const el = box.current;
    const stack = el?.parentElement;
    const frame = el?.closest<HTMLElement>(".workspace");
    if (el == null || stack == null || frame == null) return;
    const watch = new ResizeObserver(() => {
      grow();
      frame.style.setProperty("--chat-height", `${String(stack.offsetHeight)}px`);
    });
    watch.observe(stack);
    watch.observe(el);
    return () => {
      watch.disconnect();
      frame.style.removeProperty("--chat-height");
    };
  }, [grow]);

  const send = () => {
    if (!typed) return;
    if (why !== null) {
      setNote(why);
      if (state.kind !== "none") look();
      return;
    }
    if (ask.trim().length > LONGEST) {
      setNote(TOO_LONG);
      return;
    }
    const words = ask.trim();
    // One agent chosen in the settings gets the words as its task; else the supervisor plans.
    if (wanted.first !== "" && words.length > LONGEST_TASK) {
      setNote(TOO_LONG_TASK);
      return;
    }
    open("work");
    work.start(
      words,
      wanted.first === ""
        ? []
        : [{ agent: wanted.first, title: inShort(words).slice(0, 120), text: words }],
    );
  };
  const take = (found: Found) => {
    if (found.id === "ask") {
      send();
      return;
    }
    if (found.use === undefined) return;
    useAi.getState().setAsk("");
    fold();
    // The keyboard belongs to the tool now.
    field.current?.blur();
    found.use();
  };
  const fold = () => {
    shellStore.getState().close("ai");
    setNote(null);
  };
  /** Opens the work from beside the ghost, whose buttons go: the keyboard goes on in the chat. */
  const openFrom = () => {
    flushSync(() => {
      open("work");
    });
    box.current?.querySelector<HTMLElement>(".chat-body button")?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    // A tool that was moved to with the arrows is taken with Enter, whichever key sends.
    const sends =
      wanted.send === "enter" || e.ctrlKey || e.metaKey || (marked > 0 && list.length > 0);
    if (e.key === "Enter" && !e.shiftKey && sends && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const chosen = list[at];
      if (chosen === undefined) send();
      else take(chosen);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && list.length > 0) {
      e.preventDefault();
      setMarked((at + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length);
    } else if (e.key === "Escape" && list.length > 0) {
      e.stopPropagation();
      setAway(true);
    }
  };

  const settings = () => {
    shellStore.getState().runScreenAction("settings.model");
    onSettings();
  };
  const connect = () => {
    useInvitation.getState().answer();
    open("connect");
  };
  const planned = (name: string, icon: IconName, label: string) => {
    const later = laterOnNew(c(name));
    return (
      <IconButton
        icon={icon}
        label={label}
        control={c(name).id}
        {...(later === undefined ? {} : { later })}
      />
    );
  };
  const ends = (
    <>
      {planned("attached-files", "attach", "Attach files")}
      {planned("voice", "voice", "Voice")}
      <IconButton icon="settings" label="AI settings" control={MODEL_AND_KEYS} onClick={settings} />
    </>
  );
  const viewButton = (to: AiTab, icon: IconName, label: string, on: boolean) => (
    <IconButton
      icon={icon}
      label={label}
      pressed={on}
      onClick={() => {
        setNote(null);
        useAi.getState().setTab(on ? "work" : to);
      }}
    />
  );
  const off = state.kind === "off";
  const said = invited || words !== null;
  // While a tool speaks, a folded chat with nothing to say leaves it the line (`Cue.tsx`).
  const cue = useCueSpeaks();
  const aside =
    cue && !isOpen && !focused && !typed && !said && note === null && work.note === null;
  const mark = sign(state, words);
  const under = (sizes.phone || sizes.touch) && typed;
  const runLine = run !== null && (busy || run.state === "waiting") && (!isOpen || tab !== "work");

  const onlySign = aside && !runLine;

  return (
    <section
      ref={box}
      className="chat"
      aria-label="Arcazar AI"
      data-panel="ai"
      data-ai-state={state.kind}
      data-open={isOpen}
      data-aside={onlySign}
      data-text={wanted.text}
      data-glass={wanted.glass}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !isOpen) return;
        e.stopPropagation();
        fold();
        field.current?.focus();
      }}
    >
      <div className="chat-edge" data-said={said}>
        <Notice>{invited ? INVITATION : words}</Notice>
        {invited && (
          <span className="actions">
            <Button tone="accent" onClick={connect}>
              Connect
            </Button>
            <Button onClick={useInvitation.getState().answer}>Not now</Button>
          </span>
        )}
        {!(state.kind === "attention" && state.reason === SIGNED_OUT) && (
          <Remedy state={state} server={server?.keys ?? null} look={look} />
        )}
        {state.kind === "assistant" && (!isOpen || tab !== "connect") && (
          <Button onClick={connect}>Connections</Button>
        )}
      </div>
      <div className="chat-box">
        {isOpen && (
          <>
            <header className="chat-head">
              <h2>{TITLES[tab]}</h2>
              {viewButton("team", "team", "Agents", tab === "team" || tab === "log")}
              {planned("attached-files", "attach", "Attach files")}
              {viewButton("earlier", "earlier", "Earlier work", tab === "earlier")}
              {planned("voice", "voice", "Voice")}
              <IconButton
                icon="settings"
                label="AI settings"
                control={MODEL_AND_KEYS}
                onClick={settings}
              />
              <IconButton icon="chevronDown" label="Fold the chat" onClick={fold} />
            </header>
            <div className="chat-body ai-panel" data-ai-tab={tab} data-showing={showing}>
              {tab === "work" && (
                <Talk work={work} state={state} onFault={fault} onConnect={connect} />
              )}
              {off && (tab === "team" || tab === "log" || tab === "connect") && (
                <p>This opens again when Arcazar AI is switched on.</p>
              )}
              {!off && (tab === "team" || tab === "log") && (
                <>
                  <Tabs
                    kind="body"
                    label="Agents"
                    selected={tab}
                    onSelect={(id) => {
                      setNote(null);
                      useAi.getState().setTab(id as AiTab);
                    }}
                    items={[
                      { id: "team", label: "Team" },
                      { id: "log", label: "Log" },
                    ]}
                  />
                  {tab === "team" ? (
                    <Team onFault={fault} onSpace={openAgent} />
                  ) : (
                    <Log onFault={fault} />
                  )}
                </>
              )}
              {tab === "earlier" && (
                <>
                  {seen.runs.length === 0 && <p className="ai-quiet">No earlier work yet.</p>}
                  <Earlier
                    off={off}
                    runs={seen.runs}
                    onFault={fault}
                    onOpen={() => {
                      useAi.getState().setTab("work");
                    }}
                  />
                </>
              )}
              {!off && tab === "connect" && <Connect onFault={fault} onChange={look} />}
            </div>
          </>
        )}
        {(note ?? work.note) !== null && (
          <div className="chat-note">
            <Notice role="alert">{note ?? work.note}</Notice>
            {note !== null && note === noRules && (
              <Button
                onClick={() => {
                  shellStore.getState().openShelf("rules");
                }}
              >
                Choose the bye-law
              </Button>
            )}
            {note === NOT_HERE && (
              <Button
                onClick={() => {
                  openSettings("chat", "first");
                }}
              >
                Who answers first
              </Button>
            )}
            <IconButton
              icon="close"
              size="sm"
              label="Close the message"
              onClick={() => {
                setNote(null);
                work.setNote(null);
              }}
            />
          </div>
        )}
        {runLine && ghost !== null && !isOpen && (
          <>
            <RoomBeside chat={box} />
            <ProposalBar
              proposal={ghost}
              result={shownTask?.result ?? null}
              changedSince={shownTask?.changed_since === true}
              several={(run.tasks ?? []).filter(offered).length > 1}
              onKeep={
                choice.keeping || state.kind === "off"
                  ? undefined
                  : () => {
                      choice.keep(ghost.task, false);
                    }
              }
              onDiscard={() => {
                choice.discard(false);
              }}
              onCompare={() => {
                openFrom();
                shellStore.getState().compare(true);
              }}
              onLook={openFrom}
            />
            {/* A question about another option is not shown under this one. */}
            {(choice.about === null || choice.about === ghost.task) && choice.question}
          </>
        )}
        {runLine && (ghost === null || isOpen) && (
          <div className="chat-run" data-run-line={run.state}>
            <span>{runWords(run)}</span>
            {busy && <StopRun run={run} onRun={work.setShown} onFault={fault} />}
            <Button
              onClick={() => {
                open("work");
              }}
            >
              {isBusy(run) ? "Follow" : "Look"}
            </Button>
          </div>
        )}
        {list.length > 0 && (
          <div
            className="chat-list"
            id="chat-list"
            role="listbox"
            aria-label="What these words can do"
          >
            {list.map((f, i) => {
              const off = f.later !== undefined || (f.id === "ask" && why !== null);
              return (
                <ListItem
                  key={f.id}
                  id={`chat-${String(i)}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={i === at}
                  aria-disabled={off || undefined}
                  data-found={f.id}
                  onClick={() => {
                    take(f);
                  }}
                >
                  <Icon name={f.icon} />
                  <span>{f.word}</span>
                  <span className="ai-quiet">{f.where}</span>
                </ListItem>
              );
            })}
          </div>
        )}
        <form
          className="chat-line"
          data-under={under}
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <span className="chat-sign">
            <IconButton
              icon={mark.icon}
              label={mark.label}
              onClick={() => {
                if (state.kind === "none") connect();
                else open("work");
              }}
            />
          </span>
          {!onlySign && (
            <>
              <TextArea
                ref={field}
                look="bare"
                rows={1}
                aria-label={why === null ? "Ask Arcazar AI, or find a tool" : "Find a tool"}
                placeholder={placeholder(state, why === null, sizes.phone)}
                value={ask}
                aria-autocomplete="list"
                aria-haspopup="listbox"
                aria-controls={list.length > 0 ? "chat-list" : undefined}
                aria-activedescendant={list.length > 0 ? `chat-${String(at)}` : undefined}
                data-control={c("ask-with-the-agents-work-team-and-log").id}
                onChange={(e) => {
                  // Typing goes on without a look at any proposal: it stays as it is.
                  useAi.setState({ ask: e.target.value });
                  setMarked(0);
                  setAway(false);
                  setNote(null);
                }}
                onKeyDown={onKey}
                onFocus={() => {
                  setFocused(true);
                }}
                onBlur={() => {
                  setFocused(false);
                }}
              />
              <span className="chat-ends">
                {typed && (
                  <IconButton
                    icon="send"
                    label="Send"
                    {...(why === null ? {} : { tip: `Send: ${why}` })}
                    onClick={send}
                  />
                )}
                {ends}
                {!isOpen && (
                  <IconButton
                    icon="expand"
                    label="Open the chat"
                    onClick={() => {
                      open();
                    }}
                  />
                )}
              </span>
            </>
          )}
        </form>
      </div>
    </section>
  );
}

/** The work: one run, or what can be asked for. */
function Talk({
  work,
  state,
  onFault,
  onConnect,
}: {
  work: ReturnType<typeof useWork>;
  state: ChatState;
  onFault: (e: unknown) => void;
  onConnect: () => void;
}) {
  const { run, busy } = work;
  if (run !== null)
    return (
      <>
        <RunView run={run} off={state.kind === "off"} onRun={work.setShown} onFault={onFault} />
        {!busy && (
          <Button tone="quiet" onClick={work.back}>
            Ask for something else
          </Button>
        )}
      </>
    );
  const kept = work.runs.find((r) => r.can_go_back === true);
  if (state.kind === "ready" || (state.kind === "attention" && state.reason === SIGNED_OUT))
    return (
      <>
        {kept !== undefined && <GoBack run={kept} onFault={onFault} />}
        <p>
          Say what you want in plain words. The agents work on an option of their own: nothing
          changes until you keep it.
        </p>
        <ReadyJobs onStart={work.start} />
        {state.kind === "ready" && <p className="ai-quiet">{THINKS[state.model]}</p>}
      </>
    );
  if (state.kind === "none")
    return (
      <>
        <p>
          {NOT_CONNECTED}. The drawing, the rules and the reports work without one, and the line
          below finds every tool by its name.
        </p>
        <div className="actions">
          <Button tone="accent" onClick={onConnect}>
            Connect
          </Button>
        </div>
      </>
    );
  return <p>The line below finds every tool by its name.</p>;
}
