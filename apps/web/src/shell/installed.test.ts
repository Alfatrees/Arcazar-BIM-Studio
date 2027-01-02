/** B1.22 R20, R21: what the window of the installed application does when it closes. */
import { afterEach, expect, test, vi } from "vitest";
import type { DesktopShell } from "../auth/shell.js";

vi.hoisted(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
});
const { installedWindow, savedOrLate } = await import("./installed.js");
const { sizeWords } = await import("./ThisComputer.js");
const { shellStore } = await import("./useShell.js");

const unsent = (n: number) => {
  shellStore.getState().setLink({ connection: "online", unsent: n });
};
afterEach(() => {
  unsent(0);
  vi.useRealTimers();
  delete (globalThis as { arcazarShell?: unknown }).arcazarShell;
});

test("a window with nothing to save closes at once", async () => {
  await expect(savedOrLate(60_000)).resolves.toBe(true);
});

test("a window closes as soon as its changes are saved, and not before", async () => {
  unsent(2);
  let closed = false;
  const closing = savedOrLate(60_000).then(() => (closed = true));
  unsent(1);
  await Promise.resolve();
  expect(closed).toBe(false);
  unsent(0);
  await closing;
  expect(closed).toBe(true);
});

test("without an answer of the server it closes when the time is over", async () => {
  vi.useFakeTimers();
  unsent(1);
  const closing = savedOrLate(8_000);
  await vi.advanceTimersByTimeAsync(8_000);
  await expect(closing).resolves.toBe(true);
});

test("Ctrl+Shift+N opens a window on the same page, and in a browser nothing is done", () => {
  expect(installedWindow()).toBeUndefined();
  const newWindow = vi.fn(() => Promise.resolve());
  const shell = { newWindow, onClosing: vi.fn() } as unknown as DesktopShell;
  (globalThis as { arcazarShell?: DesktopShell }).arcazarShell = shell;
  const page = new EventTarget();
  vi.stubGlobal("window", page);
  vi.stubGlobal("location", { pathname: "/projects/p1" });
  const end = installedWindow();
  const press = () =>
    page.dispatchEvent(
      Object.assign(new Event("keydown"), { key: "N", ctrlKey: true, shiftKey: true }),
    );
  press();
  expect(newWindow).toHaveBeenCalledExactlyOnceWith("/projects/p1");
  end?.();
  press();
  expect(newWindow).toHaveBeenCalledOnce();
});

test("sizes are said in megabytes and gigabytes", () => {
  expect([10, 52_400_000, 2_340_000_000].map(sizeWords)).toEqual(["1 MB", "52 MB", "2.3 GB"]);
});
