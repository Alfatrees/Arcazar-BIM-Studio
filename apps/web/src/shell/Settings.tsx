/**
 * The settings page (plan 9.9, Settings; approved screen Settings.dc.html). Appearance (theme,
 * density, reduced motion) and units work in B0.5; an item of a later phase is listed, greyed with
 * its phase, only while planned tools are shown (B0.23 R14). On the new screen (B0.24 point 15)
 * Arcazar AI has its parts in the order of B0.29, planned ones always shown, and on a narrow page
 * the list stands behind one button.
 */
import { Checkbox, ListItem } from "../design/parts.js";
import { useEffect, useState, type ReactNode } from "react";
import { AnnotationSettings } from "../annotations/AnnotationSettings.js";
import { ANNOTATION_SETTINGS } from "../annotations/AnnotationSwitch.js";
import { AI_PARTS, AiSettings, type AiPart } from "../agents/AiSettings.js";
import { openAgents } from "../agents/agentsPath.js";
import { ModelSettings } from "../agents/ModelSettings.js";
import { AuditSettings } from "../issues/AuditSettings.js";
import type { ServerClient } from "../state/server.js";
import type { Session } from "../auth/signIn.js";
import { Button, Brand, Icon, SegmentedControl } from "../design/controls.js";
import { PlannedTools, useOnScreen } from "../design/planned.js";
import { greyed, TooltipLayer } from "../design/Tooltip.js";
import { useFrameSizes } from "./frame/measure.js";
import { controls, laterOf, type Control } from "./commands.js";
import { THEME_NAMES, themesOf } from "./store.js";
import { shellStore, useShell } from "./useShell.js";

type Section = "appearance" | "units" | "account" | "notifications" | "model" | "limits";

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
}

export function Settings(props: SettingsProps) {
  const newScreen = useShell((s) => s.newScreen);
  return newScreen ? <NewSettings {...props} /> : <PresentSettings {...props} />;
}

/** The page asked for by a control elsewhere, such as "AI settings" in the chat. */
function useAskedFor(show: (section: Section) => void) {
  const focusRequest = useShell((s) => s.focusRequest);
  useEffect(() => {
    const wanted = focusRequest === null ? undefined : SECTION_OF[focusRequest];
    if (wanted === undefined) return;
    show(wanted);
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
/** The parts of Arcazar AI that two older pages have become. */
const AI_SECTION: Partial<Record<Section, AiPart>> = { model: "overview", limits: "limits" };

function NewSettings({ onBack, account, server, project = null }: SettingsProps) {
  const [page, setPage] = useState<{ section: Section } | { ai: AiPart }>({
    section: "appearance",
  });
  const [listed, setListed] = useState(false);
  const narrow = useFrameSizes().width < NARROW;
  const [show] = useState(() => (section: Section) => {
    const ai = AI_SECTION[section];
    setPage(ai === undefined ? { section } : { ai });
  });
  useAskedFor(show);
  const of = (group: string) => controls.filter((c) => c.tab === "Settings" && c.group === group);
  const row = (p: {
    id: string;
    label: string;
    control?: string | undefined;
    later: string | undefined;
    here: boolean;
    go: () => void;
  }) => (
    <ListItem
      key={p.id}
      className="settings-item"
      data-control={p.control}
      aria-current={p.here ? "page" : undefined}
      {...greyed(p.label, p.later)}
      onClick={() => {
        if (p.later !== undefined) return;
        p.go();
        setListed(false);
      }}
    >
      <span>{p.label}</span>
      <span className="settings-phase">{p.later ?? ""}</span>
    </ListItem>
  );
  const ofRegister = (group: string) =>
    of(group).map((c) =>
      row({
        id: c.id,
        label: c.label,
        control: c.id,
        later: laterOf(c),
        here: "section" in page && sectionOf(c) === page.section,
        go: () => {
          const section = sectionOf(c);
          if (section !== undefined) setPage({ section });
        },
      }),
    );
  const groups: [string, ReactNode][] = [
    ["Application", ofRegister("Application")],
    [
      "Arcazar AI",
      AI_PARTS.map(({ label, part, later, control }) =>
        row({
          id: label,
          label,
          control: control === undefined ? undefined : `settings.arcazar-ai.${control}`,
          later,
          here: "ai" in page && page.ai === part,
          go: () => {
            if (part === "agents" && project !== null) openAgents(project);
            else if (part !== undefined) setPage({ ai: part });
          },
        }),
      ),
    ],
    ["Office", ofRegister("Office")],
  ];
  const name =
    "ai" in page
      ? AI_PARTS.find((p) => p.part === page.ai)?.label
      : of("Application").find((c) => sectionOf(c) === page.section)?.label;
  return (
    <PlannedTools.Provider value={true}>
      <div className="settings" data-shell-ready data-narrow={narrow}>
        <nav
          className="settings-nav"
          aria-label="Settings sections"
          onKeyDown={(e) => {
            if (e.key === "Escape") setListed(false);
          }}
        >
          <div className="settings-head">
            <Brand name="Settings" />
            <BackLink onBack={onBack} />
          </div>
          {narrow && (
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
          {(!narrow || listed) &&
            groups.map(([group, rows]) => (
              <div key={group} role="group" aria-label={group}>
                <h2 className="settings-group">{group}</h2>
                {rows}
              </div>
            ))}
        </nav>
        {!(narrow && listed) && (
          <main className="settings-body">
            {"section" in page ? (
              <Page section={page.section} account={account} server={server} />
            ) : (
              server !== undefined && (
                <AiSettings
                  key={page.ai}
                  part={page.ai}
                  server={server}
                  project={project}
                  onPart={(ai) => {
                    setPage({ ai });
                  }}
                />
              )
            )}
          </main>
        )}
        <TooltipLayer />
      </div>
    </PlannedTools.Provider>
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
  if (section === "account") return <Account account={account} />;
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
      <section className="settings-card" aria-labelledby="h-theme">
        <h2 id="h-theme">Theme</h2>
        <SegmentedControl
          label="Theme"
          value={theme}
          onChange={s.setTheme}
          segments={themesOf(newScreen).map((value) => ({ value, label: THEME_NAMES[value] }))}
        />
      </section>
      <section className="settings-card" aria-labelledby="h-new-screen">
        <h2 id="h-new-screen">New screen</h2>
        <Checkbox
          checked={newScreen}
          onChange={(on) => {
            s.setNewScreen(on);
          }}
        >
          Use the new screen
        </Checkbox>
        <p>
          It is ready to be tried. Your projects stay as they are, and you can come back at any
          time.
        </p>
      </section>
      <section className="settings-card" aria-labelledby="h-density">
        <h2 id="h-density">Density</h2>
        <SegmentedControl
          label="Density"
          value={density}
          onChange={s.setDensity}
          segments={[
            { value: "compact", label: "Compact" },
            { value: "comfortable", label: "Comfortable" },
          ]}
        />
      </section>
      <section className="settings-card" aria-labelledby="h-motion">
        <h2 id="h-motion">Motion</h2>
        <Checkbox
          checked={reduced}
          onChange={(on) => {
            s.setReducedMotion(on);
          }}
        >
          Reduce motion
        </Checkbox>
      </section>
      <AnnotationSettings />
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

function Account({ account }: { account: AccountInfo | undefined }) {
  if (account === undefined) {
    return (
      <>
        <h1 className="settings-title">Account</h1>
        <p className="settings-lead">Nobody is signed in.</p>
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
