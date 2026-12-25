/**
 * The settings page (plan 9.9, Settings; approved screen Settings.dc.html). Appearance (theme,
 * density, reduced motion) and units work in B0.5; an item of a later phase is listed, greyed with
 * its phase, only while planned tools are shown (B0.23 R14).
 */
import { Checkbox, ListItem } from "../design/parts.js";
import { useEffect, useState } from "react";
import { AnnotationSettings } from "../annotations/AnnotationSettings.js";
import { ANNOTATION_SETTINGS } from "../annotations/AnnotationSwitch.js";
import { ModelSettings } from "../agents/ModelSettings.js";
import { AuditSettings } from "../issues/AuditSettings.js";
import type { ServerClient } from "../state/server.js";
import type { Session } from "../auth/signIn.js";
import { Button, Brand, SegmentedControl } from "../design/controls.js";
import { useOnScreen } from "../design/planned.js";
import { greyed, TooltipLayer } from "../design/Tooltip.js";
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

export function Settings({
  onBack,
  account,
  server,
}: {
  onBack: () => void;
  account?: AccountInfo;
  server?: ServerClient;
}) {
  const focusRequest = useShell((s) => s.focusRequest);
  const [section, setSection] = useState<Section>("appearance");
  useEffect(() => {
    const wanted = focusRequest === null ? undefined : SECTION_OF[focusRequest];
    if (wanted !== undefined) {
      setSection(wanted);
      if (focusRequest === ANNOTATION_SETTINGS)
        requestAnimationFrame(() => document.getElementById("h-annotations")?.focus());
      shellStore.getState().clearFocusRequest();
    }
  }, [focusRequest]);
  const onScreen = useOnScreen();
  const groups = ["Application", "Arcazar AI", "Office"];
  const sectionOf = (c: Control): Section | undefined =>
    c.binding !== undefined && "screen" in c.binding ? SECTION_OF[c.binding.screen] : undefined;
  return (
    <div className="settings" data-shell-ready>
      <nav className="settings-nav" aria-label="Settings sections">
        <Brand name="Settings" />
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
        {section === "appearance" && <Appearance />}
        {section === "units" && <Units />}
        {section === "account" && <Account account={account} />}
        {section === "notifications" && <AuditSettings server={server} />}
        {(section === "model" || section === "limits") && (
          <ModelSettings part={section} server={server} />
        )}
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
          It is still being built: its colours are here, the rest follows. Your projects stay as
          they are, and you can come back at any time.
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
