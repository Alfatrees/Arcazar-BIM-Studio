/**
 * The settings page (plan 9.9, Settings; approved screen Settings.dc.html). Appearance (theme,
 * density, reduced motion) and units work in B0.5; an item of a later phase is listed, greyed with
 * its phase, only while planned tools are shown (B0.23 R14). On the new screen it is the whole page
 * of B0.29: its settings in groups by whom they belong to, an address for each part, a search by
 * everyday words, planned ones always shown, and on a narrow page the list behind one button.
 */
import { Checkbox, FormRow, ListItem, Notice, TextInput } from "../design/parts.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnnotationSettings, LabelSettings } from "../annotations/AnnotationSettings.js";
import { ANNOTATION_SETTINGS } from "../annotations/AnnotationSwitch.js";
import { AI_PARTS, AiSettings, isAiPart } from "../agents/AiSettings.js";
import { openAgents } from "../agents/agentsPath.js";
import { ModelSettings } from "../agents/ModelSettings.js";
import { AuditSettings } from "../issues/AuditSettings.js";
import type { ServerClient } from "../state/server.js";
import { theShell } from "../auth/shell.js";
import type { Session } from "../auth/signIn.js";
import { Button, Brand, Icon, SegmentedControl } from "../design/controls.js";
import { PlannedTools, useOnScreen } from "../design/planned.js";
import { greyed, TooltipLayer } from "../design/Tooltip.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { useFrameSizes } from "./frame/measure.js";
import { controls, laterOf, type Control } from "./commands.js";
import { focusAt, Setting, SettingsPart } from "./Setting.js";
import { findSettings, ON_THIS_COMPUTER, PART_NAMES, SETTINGS_LIST } from "./settingsList.js";
import { FIRST_PART } from "./settingsPath.js";
import { THEME_NAMES, themesOf } from "./store.js";
import { ThisComputer } from "./ThisComputer.js";
import { shellStore, useShell } from "./useShell.js";

type Section =
  "appearance" | "units" | "account" | "notifications" | "model" | "limits" | "computer";

const SECTION_OF: Record<string, Section> = {
  "settings.appearance": "appearance",
  [ANNOTATION_SETTINGS]: "appearance",
  "settings.units": "units",
  "settings.account": "account",
  "settings.notifications": "notifications",
  "settings.model": "model",
  "settings.limits": "limits",
};

/** The signed-in account, for the Account section, and how to sign out. */
export interface AccountInfo {
  session: Session;
  onSignOut: () => void;
}

interface SettingsProps {
  onBack: () => void;
  account?: AccountInfo;
  server?: ServerClient;
  /** The project they were opened from. */
  project?: string | null;
  /** The part that the address names (B0.29 R1), and the way to another. */
  part: string;
  /** `replace`: in place of the address there is, for the page asked for from elsewhere. */
  onPart: (part: string, setting?: string, replace?: boolean) => void;
}

export function Settings(props: SettingsProps) {
  const newScreen = useShell((s) => s.newScreen);
  return newScreen ? <NewSettings {...props} /> : <PresentSettings {...props} />;
}

/** The page asked for by a control elsewhere, such as "AI settings" in the chat. */
function useAskedFor(show: (section: Section, labels: boolean) => void) {
  const focusRequest = useShell((s) => s.focusRequest);
  useEffect(() => {
    const wanted = focusRequest === null ? undefined : SECTION_OF[focusRequest];
    if (wanted === undefined) return;
    show(wanted, focusRequest === ANNOTATION_SETTINGS);
    if (focusRequest === ANNOTATION_SETTINGS)
      requestAnimationFrame(() => document.getElementById("h-annotations")?.focus());
    shellStore.getState().clearFocusRequest();
  }, [focusRequest, show]);
}

const sectionOf = (c: Control): Section | undefined =>
  c.binding !== undefined && "screen" in c.binding ? SECTION_OF[c.binding.screen] : undefined;

function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <a
      className="settings-back"
      href="/"
      onClick={(e) => {
        e.preventDefault();
        onBack();
      }}
    >
      Back to the workspace
    </a>
  );
}

/** Under this width the list of pages stands behind a button. */
const NARROW = 1024;
/** The parts that a control elsewhere asks for by an older name. */
const PART_OF: Partial<Record<Section, string>> = { model: "overview" };
/** The settings of the register that belong to the person and not to the look of the page. */
const YOURS = ["Account", "Notifications", "Billing"];

interface Row {
  id: string;
  label: string;
  part?: string;
  control?: string;
  later?: string | undefined;
}

const registered = (group: string): Row[] =>
  controls
    .filter((c) => c.tab === "Settings" && c.group === group)
    .map((c) => {
      const section = sectionOf(c);
      return {
        id: c.id,
        label: c.label,
        control: c.id,
        later: laterOf(c),
        ...(section === undefined ? {} : { part: section }),
      };
    });
const APPLICATION = registered("Application");
const GROUPS: [string, Row[]][] = [
  ["You", APPLICATION.filter((r) => YOURS.includes(r.label))],
  ["Application", APPLICATION.filter((r) => !YOURS.includes(r.label))],
  [
    "Drawing",
    (["labels", "snapping"] as const).map((part) => ({
      id: part,
      label: PART_NAMES[part] ?? part,
      part,
    })),
  ],
  [
    "Arcazar AI",
    AI_PARTS.map(({ label, part, later, control }) => ({
      id: label,
      label,
      later,
      ...(part === undefined ? {} : { part }),
      ...(control === undefined ? {} : { control: `settings.arcazar-ai.${control}` }),
    })),
  ],
  ["Office", registered("Office")],
];
/** The installed application has one part more (B1.22 R34). */
const GROUPS_INSTALLED = GROUPS.map(([name, rows]): [string, Row[]] => [
  name,
  name === "Application"
    ? [...rows, { id: "computer", label: ON_THIS_COMPUTER.name, part: "computer" }]
    : rows,
]);
const partsOf = (groups: [string, Row[]][]) =>
  new Set(groups.flatMap(([, rows]) => rows).flatMap((r) => r.part ?? []));

const OF_A_PROJECT = new Set(["talks", "privacy", "knowledge"]);

/** Puts the keyboard at the setting that the address names, as soon as it stands on the page: some
 * wait for the server. Whoever begins to do something else before that is left alone. */
function useNamedSetting(part: string, project: string | null) {
  /** `title`: found by the search and no setting named, so the part itself. */
  const [asked, setAsked] = useState({ id: location.hash.slice(1), title: false });
  useEffect(() => {
    const again = () => {
      setAsked({ id: location.hash.slice(1), title: false });
    };
    window.addEventListener("popstate", again);
    return () => {
      window.removeEventListener("popstate", again);
    };
  }, []);
  useEffect(() => {
    if (asked.id === "" && !asked.title) return;
    const go = () => {
      const heading = asked.title
        ? document.querySelector<HTMLElement>(".settings-title")
        : (document.getElementById(asked.id) ??
          // Without a project these parts have no settings, only their title and why.
          (project === null && OF_A_PROJECT.has(part)
            ? document.querySelector<HTMLElement>(".settings-title")
            : null));
      if (heading === null) return false;
      heading.scrollIntoView({ block: "center" });
      focusAt(heading);
      return true;
    };
    if (go()) return;
    // The key or the press that asked for it may still be on its way through the page.
    const since = performance.now();
    const other = (e: Event) => {
      if (e.timeStamp > since) stop();
    };
    const watch = new MutationObserver(() => {
      if (go()) stop();
    });
    const stop = () => {
      watch.disconnect();
      window.removeEventListener("pointerdown", other);
      window.removeEventListener("keydown", other);
    };
    watch.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("pointerdown", other);
    window.addEventListener("keydown", other);
    return stop;
  }, [asked, part, project]);
  return setAsked;
}

function NewSettings({ onBack, account, server, project = null, part, onPart }: SettingsProps) {
  const installed = theShell() !== null;
  const groups = installed ? GROUPS_INSTALLED : GROUPS;
  const at = partsOf(groups).has(part) ? part : FIRST_PART;
  const [listed, setListed] = useState(false);
  const [sought, setSought] = useState("");
  const narrow = useFrameSizes().width < NARROW;
  // Another part begins at its top. What scrolls is the part, or on a narrow page all of it.
  useLayoutEffect(() => {
    for (const box of document.querySelectorAll(".settings, .settings-body")) box.scrollTop = 0;
  }, [at]);
  const setAsked = useNamedSetting(at, project);
  const go = (to: string, setting?: string, replace = false) => {
    setListed(false);
    setSought("");
    if (to === "agents" && project !== null) {
      openAgents(project);
      return;
    }
    onPart(to, setting, replace);
    setAsked({ id: setting ?? "", title: sought !== "" && setting === undefined });
  };
  const open = useRef(go);
  open.current = go;
  const [show] = useState(() => (section: Section, labels: boolean) => {
    if (labels) open.current("labels", "h-annotations", true);
    else open.current(PART_OF[section] ?? section, undefined, true);
  });
  useAskedFor(show);
  const found = findSettings(
    sought,
    installed ? [...SETTINGS_LIST, ON_THIS_COMPUTER] : SETTINGS_LIST,
  );
  const row = (r: Row) => (
    <ListItem
      key={r.id}
      className="settings-item"
      data-control={r.control}
      aria-current={r.part === at ? "page" : undefined}
      {...(r.later === undefined ? {} : greyed(r.label, r.later))}
      onClick={() => {
        if (r.later === undefined && r.part !== undefined) go(r.part);
      }}
    >
      <span>{r.label}</span>
      <span className="settings-phase">{r.later ?? ""}</span>
    </ListItem>
  );
  const name = groups.flatMap(([, rows]) => rows).find((r) => r.part === at)?.label;
  return (
    <PlannedTools.Provider value={true}>
      <div className="settings" data-shell-ready data-narrow={narrow}>
        <nav
          className="settings-nav"
          aria-label="Settings sections"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            if (sought !== "") setSought("");
            else setListed(false);
          }}
        >
          <div className="settings-head">
            <Brand name="Settings" />
            <BackLink onBack={onBack} />
          </div>
          <TextInput
            type="search"
            aria-label="Find a setting"
            placeholder="Find a setting"
            maxLength={80}
            value={sought}
            onChange={(e) => {
              setSought(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
              const first = found.find((f) => f.later === undefined);
              if (e.key === "Enter" && first !== undefined) go(first.part, first.id);
            }}
          />
          {narrow && sought === "" && (
            <Button
              className="settings-list"
              label={`Settings page: ${name ?? ""}`}
              pressed={listed}
              onClick={() => {
                setListed(!listed);
              }}
            >
              {name}
              <Icon name="chevronDown" />
            </Button>
          )}
          {sought.trim() !== "" ? (
            <div role="group" aria-label="Settings found" className="settings-found">
              <Notice>
                {found.length === 0
                  ? "No setting has these words. Try another word."
                  : `${String(found.length)} ${found.length === 1 ? "setting" : "settings"} found.`}
              </Notice>
              {found.map((f) => (
                <ListItem
                  key={`${f.part} ${f.id ?? f.name}`}
                  className="settings-item"
                  {...(f.later === undefined ? {} : greyed(f.name, f.later))}
                  onClick={() => {
                    if (f.later === undefined) go(f.part, f.id);
                  }}
                >
                  <span>
                    {f.name}
                    <small>{PART_NAMES[f.part]}</small>
                  </span>
                  <span className="settings-phase">{f.later ?? ""}</span>
                </ListItem>
              ))}
            </div>
          ) : (
            (!narrow || listed) &&
            groups.map(([group, rows]) => (
              <div key={group} role="group" aria-label={group}>
                <h2 className="settings-group">{group}</h2>
                {rows.map(row)}
              </div>
            ))
          )}
        </nav>
        {!(narrow && (listed || sought.trim() !== "")) && (
          <main className="settings-body">
            <PanelBoundary
              key={at}
              code="web.shell.settings_failed"
              message="This part of the settings stopped working. The others work on."
            >
              <SettingsPart>
                {isAiPart(at) ? (
                  server !== undefined && (
                    <AiSettings
                      part={at}
                      server={server}
                      project={project}
                      onPart={(ai) => {
                        go(ai);
                      }}
                    />
                  )
                ) : at === "labels" ? (
                  <LabelSettings />
                ) : at === "snapping" ? (
                  <Snapping />
                ) : (
                  <Page section={at as Section} account={account} server={server} />
                )}
              </SettingsPart>
            </PanelBoundary>
          </main>
        )}
        <TooltipLayer />
      </div>
    </PlannedTools.Provider>
  );
}

function Snapping() {
  const snap = useShell((s) => s.snap);
  const { setSnap } = shellStore.getState();
  return (
    <>
      <h1 className="settings-title">Snapping</h1>
      <p className="settings-lead">
        How the pointer finds a point while you draw. The same switch stands at the foot of the
        drawing.
      </p>
      <Setting
        id="snap"
        title="Snap to points and lines"
        what="While you draw, the pointer jumps to corners, edges and grid lines close to it."
        changed={!snap}
        onBack={() => {
          setSnap(true);
        }}
      >
        <Checkbox checked={snap} onChange={setSnap}>
          Snap to points and lines
        </Checkbox>
      </Setting>
    </>
  );
}

function Page({
  section,
  account,
  server,
}: {
  section: Section;
  account: AccountInfo | undefined;
  server: ServerClient | undefined;
}) {
  if (section === "units") return <Units />;
  if (section === "computer") return <ThisComputer server={server} />;
  if (section === "account") return <Account account={account} server={server} />;
  if (section === "notifications") return <AuditSettings server={server} />;
  if (section === "model" || section === "limits")
    return <ModelSettings part={section} server={server} />;
  return <Appearance />;
}

function PresentSettings({ onBack, account, server }: SettingsProps) {
  const [section, setSection] = useState<Section>("appearance");
  useAskedFor(setSection);
  const onScreen = useOnScreen();
  const groups = ["Application", "Arcazar AI", "Office"];
  return (
    <div className="settings" data-shell-ready>
      <nav className="settings-nav" aria-label="Settings sections">
        <Brand name="Settings" />
        <BackLink onBack={onBack} />
        {groups
          .filter((g) =>
            controls.some((c) => c.tab === "Settings" && c.group === g && onScreen(laterOf(c))),
          )
          .map((g) => (
            <div key={g}>
              <h2 className="settings-group">{g}</h2>
              {controls
                .filter((c) => c.tab === "Settings" && c.group === g && onScreen(laterOf(c)))
                .map((c) => (
                  <ListItem
                    key={c.id}
                    className="settings-item"
                    data-control={c.id}
                    aria-current={sectionOf(c) === section ? "page" : undefined}
                    {...greyed(c.label, laterOf(c))}
                    onClick={
                      laterOf(c) === undefined
                        ? () => {
                            shellStore.getState().use(c);
                          }
                        : undefined
                    }
                  >
                    <span>{c.label}</span>
                    <span className="settings-phase">{laterOf(c) ?? ""}</span>
                  </ListItem>
                ))}
            </div>
          ))}
      </nav>
      <main className="settings-body">
        <Page section={section} account={account} server={server} />
      </main>
      <TooltipLayer />
    </div>
  );
}

function Appearance() {
  const theme = useShell((s) => s.theme);
  const newScreen = useShell((s) => s.newScreen);
  const density = useShell((s) => s.density);
  const reduced = useShell((s) => s.reducedMotion);
  const s = shellStore.getState();
  return (
    <>
      <h1 className="settings-title">Appearance</h1>
      <p className="settings-lead">How the workspace looks on this browser. Your choice is kept.</p>
      <Setting
        id="theme"
        title="Theme"
        what={newScreen ? "The colours of the whole application." : undefined}
        changed={newScreen && theme !== "light"}
        onBack={() => {
          s.setTheme("light");
        }}
      >
        <SegmentedControl
          label="Theme"
          value={theme}
          onChange={s.setTheme}
          segments={themesOf(newScreen).map((value) => ({ value, label: THEME_NAMES[value] }))}
        />
      </Setting>
      <Setting id="new-screen" title="New screen">
        <Checkbox
          checked={newScreen}
          onChange={(on) => {
            s.setNewScreen(on);
          }}
        >
          Use the new screen
        </Checkbox>
        <p>
          This is the standard screen. Without it you see the earlier one, which stays for one more
          release. Your projects are the same on both.
        </p>
      </Setting>
      <Setting
        id="density"
        title="Density"
        what={newScreen ? "How close together rows and buttons stand." : undefined}
        changed={newScreen && density !== "compact"}
        onBack={() => {
          s.setDensity("compact");
        }}
      >
        <SegmentedControl
          label="Density"
          value={density}
          onChange={s.setDensity}
          segments={[
            { value: "compact", label: "Compact" },
            { value: "comfortable", label: "Comfortable" },
          ]}
        />
      </Setting>
      <Setting
        id="motion"
        title="Motion"
        what={newScreen ? "Panels and views change at once, without moving." : undefined}
        changed={newScreen && reduced}
        onBack={() => {
          s.setReducedMotion(false);
        }}
      >
        <Checkbox
          checked={reduced}
          onChange={(on) => {
            s.setReducedMotion(on);
          }}
        >
          Reduce motion
        </Checkbox>
      </Setting>
      {!newScreen && <AnnotationSettings />}
    </>
  );
}

/** Units belong to each project and are chosen in one place (B0.18 R16, R46; D-122 item 3). */
function Units() {
  return (
    <>
      <h1 className="settings-title">Units and number formats</h1>
      <p className="settings-lead">
        Each project has its own units. Choose them when you create a project, or in Manage &gt;
        Project information and units. Lengths are stored in metres; the units change only how they
        are shown.
      </p>
    </>
  );
}

/** The name of the one person of the installed application (B1.22 R9, R34). */
function YourName({ name, server }: { name: string; server: ServerClient }) {
  const [typed, setTyped] = useState(name);
  const [said, setSaid] = useState<string | null>(null);
  return (
    <form
      className="entry-form"
      onSubmit={(e) => {
        e.preventDefault();
        server.rename(typed).then(
          (kept) => {
            setTyped(kept);
            setSaid("Kept. New reports carry this name once Arcazar is opened again.");
          },
          (e: unknown) => {
            setSaid(e instanceof Error ? e.message : String(e));
          },
        );
      }}
    >
      <FormRow label="Your name">
        {" "}
        <TextInput
          value={typed}
          required
          onChange={(e) => {
            setTyped(e.target.value);
            setSaid(null);
          }}
        />
      </FormRow>
      <Button type="submit" tone="chip">
        Keep this name
      </Button>
      {said !== null && <Notice>{said}</Notice>}
    </form>
  );
}

function Account({
  account,
  server,
}: {
  account: AccountInfo | undefined;
  server: ServerClient | undefined;
}) {
  if (account === undefined) {
    return (
      <>
        <h1 className="settings-title">Account</h1>
        <p className="settings-lead">Nobody is signed in.</p>
      </>
    );
  }
  if (account.session.provider === "desktop" && server !== undefined) {
    return (
      <>
        <h1 className="settings-title">Account</h1>
        <p className="settings-lead">
          Arcazar on this computer is yours alone, so there is nothing to sign in to.
        </p>
        <section className="settings-card">
          <YourName name={account.session.person} server={server} />
        </section>
      </>
    );
  }
  const development = account.session.provider === "development";
  return (
    <>
      <h1 className="settings-title">Account</h1>
      <p className="settings-lead">
        {development
          ? "Signed in through the development sign-in of the test server. The real sign-in arrives with the deployment."
          : "Signed in."}
      </p>
      <section className="settings-card" aria-labelledby="h-person">
        <h2 id="h-person">Signed in as</h2>
        <p>{account.session.person}</p>
        <Button tone="chip" onClick={account.onSignOut}>
          Sign out
        </Button>
      </section>
    </>
  );
}
