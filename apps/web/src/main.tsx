/**
 * The web application's entry. The pages are in `app/App.tsx`. The B0.3 core check page and the
 * worker check page have their own entries, `core-check.html` and `worker-check.html`.
 */
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "./design/tokens.css";
import "./design/components.css";
import "./shell/shell.css";
import "./app/app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.js";
import { applyAppearance, shellStore } from "./shell/useShell.js";

applyAppearance(shellStore.getState());
shellStore.subscribe(applyAppearance);

const root = document.getElementById("root");
if (root === null) throw new Error("The page has no element with the id 'root'.");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
