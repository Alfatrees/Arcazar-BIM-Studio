/**
 * The web application's entry. The pages are in `app/App.tsx`. The B0.3 core check page and the
 * worker check page have their own entries, `core-check.html` and `worker-check.html`.
 */
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "./design/tokens.css";
import "./design/components.css";
import "./design/new-look.css";
import "./shell/shell.css";
import "./shell/frame/frame.css";
import "./app/app.css";
import { PlannedTools } from "./design/planned.js";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.js";
import { unitsGate } from "./shell/unitsGate.js";
import { applyAppearance, shellStore, useShell } from "./shell/useShell.js";

applyAppearance(shellStore.getState());
shellStore.subscribe(applyAppearance);
// The units function is loaded once, before any screen that formats (B0.18 T7).
unitsGate.start();

/** The person's choice to see the tools of later phases holds on every page (B0.23 R14); the new
 * screen always shows them (D-196). */
function Root() {
  return (
    <PlannedTools.Provider value={useShell((s) => s.plannedTools || s.newScreen)}>
      <App />
    </PlannedTools.Provider>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("The page has no element with the id 'root'.");
createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
