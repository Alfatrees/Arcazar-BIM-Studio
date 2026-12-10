/**
 * The settings page (plan 9.9, Settings; approved screen Settings.dc.html). Appearance (theme,
 * density, reduced motion) and units work in B0.5; every other item is listed greyed with its
 * phase.
 */
import { useEffect, useState } from "react";
import type { Session } from "../auth/signIn.js";
import { Brand, SegmentedControl } from "../design/controls.js";
import { greyed, TooltipLayer } from "../design/Tooltip.js";
import { controls, type Control } from "./commands.js";
import { shellStore, useShell } from "./useShell.js";

type Section = "appearance" | "units" | "account";

const SECTION_OF: Record<string, Section> = {
  "settings.appearance": "appearance",
  "settings.units": "units",
  "settings.account": "account",
};

/** The signed-in account, for the Account section, and how to sign out. */
export interface AccountInfo {
  session: Session;
  onSignOut: () => void;
}

export function Settings({ onBack, account }: { onBack: () => void; account?: AccountInfo }) {
  const focusRequest = useShell((s) => s.focusRequest);
  const [section, setSection] = useState<Section>("appearance");
  useEffect(() => {
    const wanted = focusRequest === null ? undefined : SECTION_OF[focusRequest];
    if (wanted !== undefined) {
      setSection(wanted);
      shellStore.getState().clearFocusRequest();
    }
  }, [focusRequest]);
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
        {groups.map((g) => (
          <div key={g}>
            <h2 className="settings-group">{g}</h2>
            {controls
              .filter((c) => c.tab === "Settings" && c.group === g)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="settings-item"
                  data-control={c.id}
                  aria-current={sectionOf(c) === section ? "page" : undefined}
                  {...greyed(c.label, c.phase === "now" ? undefined : c.phase)}
                  onClick={
                    c.phase === "now"
                      ? () => {
                          shellStore.getState().use(c);
                        }
                      : undefined
                  }
                >
                  <span>{c.label}</span>
                  <span className="settings-phase">{c.phase === "now" ? "" : c.phase}</span>
                </button>
              ))}
          </div>
        ))}
      </nav>
      <main className="settings-body">
        {section === "appearance" && <Appearance />}
        {section === "units" && <Units />}
        {section === "account" && <Account account={account} />}
      </main>
      <TooltipLayer />
    </div>
  );
}

function Appearance() {
  const theme = useShell((s) => s.theme);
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
          segments={[
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
            { value: "wireframe", label: "Wireframe" },
          ]}
        />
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
        <label className="settings-check">
          <input
            type="checkbox"
            checked={reduced}
            onChange={(e) => {
              s.setReducedMotion(e.target.checked);
            }}
          />
          Reduce motion
        </label>
      </section>
    </>
  );
}

function Units() {
  const unit = useShell((s) => s.lengthUnit);
  return (
    <>
      <h1 className="settings-title">Units and number formats</h1>
      <p className="settings-lead">
        Lengths are stored in metres. This changes only how they are shown.
      </p>
      <section className="settings-card" aria-labelledby="h-length">
        <h2 id="h-length">Lengths</h2>
        <SegmentedControl
          label="Lengths"
          value={unit}
          onChange={shellStore.getState().setLengthUnit}
          segments={[
            { value: "m", label: "Metres" },
            { value: "mm", label: "Millimetres" },
          ]}
        />
      </section>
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
        <button type="button" className="button tone-chip" onClick={account.onSignOut}>
          Sign out
        </button>
      </section>
    </>
  );
}
