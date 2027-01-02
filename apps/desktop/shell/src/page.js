// What the window gives its page (`apps/web/src/auth/shell.ts`). It runs before the page does.
(() => {
  if (window.top !== window) return;
  const call = (name, values) => window.__TAURI_INTERNALS__.invoke(name, values);
  let mayClose = () => Promise.resolve(true);
  window.arcazarShell = Object.freeze({
    sessionCode: () => call("session_code"),
    openOutside: (url) => call("open_outside", { url }),
    showFolder: (which) => call("show_folder", { which }),
    newWindow: (path) => call("new_window", { path }),
    // The page says what to do when its window is closed: true closes it, false keeps it open.
    onClosing: (told) => {
      mayClose = told;
    },
    // The shell calls this when the person closes the window.
    asked: () => {
      Promise.resolve()
        .then(mayClose)
        .then(
          (may) => call("may_close", { may }),
          () => call("may_close", { may: true }),
        );
    },
  });
})();
