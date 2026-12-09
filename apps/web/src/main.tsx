/**
 * The web application's entry: the workspace at "/", the settings page at "/settings".
 * The B0.3 core check page has its own entry, `core-check.html`.
 */
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "./design/tokens.css";
import "./design/components.css";
import "./shell/shell.css";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { fixedActionLog } from "./panels/CommandLine.js";
import { Settings } from "./shell/Settings.js";
import { applyAppearance, shellStore, useShell } from "./shell/useShell.js";
import { Workspace } from "./shell/Workspace.js";

const EMPTY_LOG = fixedActionLog();

function App() {
  const [path, setPath] = useState(location.pathname);
  const focusRequest = useShell((s) => s.focusRequest);
  const go = (to: string) => {
    history.pushState(null, "", to);
    setPath(to);
  };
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
    if (focusRequest?.startsWith("settings.") === true && path !== "/settings") go("/settings");
  }, [focusRequest, path]);
  if (path === "/settings") {
    return (
      <Settings
        onBack={() => {
          go("/");
        }}
      />
    );
  }
  return (
    <Workspace
      slots={{}}
      actionLog={EMPTY_LOG}
      onSettings={() => {
        go("/settings");
      }}
    />
  );
}

applyAppearance(shellStore.getState());
shellStore.subscribe(applyAppearance);

const root = document.getElementById("root");
if (root === null) throw new Error("The page has no element with the id 'root'.");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
