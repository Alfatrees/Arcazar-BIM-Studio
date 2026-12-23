/**
 * B0.8 module E, `web.reports`: the Reports panel (R8, R22, R24, R25; checks V22's screen half,
 * V23 and V24). The report's content is checked on the server (`tests/reports/`); here the
 * panel: Make report, the list while it runs and when done, the two downloads, a failed report
 * in plain words, and the panel's own error boundary. The operator's switch (V22) is
 * `tests/screens/reports-switch.spec.ts`.
 *
 * Set-up through the screen (B0.18 R32): the prepared plot F2 (30 by 40 m) and a box at
 * (15, 20), Floors 4, promoted to a block (`blockOnScreen`); for a report that is made, the
 * sheet TEST-C added from its file and attached in the Rules panel, edge 1 front (road 12 m),
 * edge 3 rear, as `tools/rules.spec.ts` does. The harness runs waiting jobs every second, as
 * the worker does beside the server.
 */
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { blockOnScreen, openPrepared, property } from "../canvas.js";
import { showPlanned } from "../workspace.js";

const TEST_C = fileURLToPath(
  new URL("../../../../tests/rules/sheets/TEST-C.json", import.meta.url),
);
const panel = (page: Page) => page.locator('[data-panel="reports"]');
const rules = (page: Page) => page.locator('[data-panel="rules"]');

/** Site > Rules > Rule sheet: adds TEST-C from its file, uses it, sets the edges. */
async function useTestC(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Site", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="site.rules.rule-sheet"]').click();
  await rules(page).getByLabel("Add a sheet from a file").setInputFiles(TEST_C);
  await rules(page).getByRole("button", { name: "Use TEST-C" }).click();
  const edge = (i: number) => rules(page).locator(`[data-edge="${String(i)}"]`);
  await edge(0).getByRole("radio", { name: "Front" }).click();
  await expect(edge(0).getByRole("radio", { name: "Front" })).toBeChecked();
  const road = rules(page).getByLabel("Edge 1: road width");
  await road.fill("12");
  await road.press("Enter");
  await expect(road).toHaveValue(/12/);
  await edge(2).getByRole("radio", { name: "Rear" }).click();
  await expect(page.locator("[data-plan] [data-envelope]")).toHaveCount(1);
}

/** Analyze > Report: opens the Reports panel. */
async function openReports(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Analyze", exact: true }).click();
  await page.locator('[data-bar="tools"] [data-control="analyze.analyze.report"]').click();
  await expect(panel(page)).toBeVisible();
}

async function reopen(page: Page): Promise<void> {
  await page.reload();
  await page.locator("[data-plan][data-ready]").waitFor();
}

test("R8: Make report, follow it, download its PDF and spreadsheet", async ({ page }) => {
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await useTestC(page);
  await openReports(page);
  await expect(panel(page)).toContainText("No report yet");

  await panel(page).getByRole("button", { name: "Make report" }).click();
  const report = panel(page).locator("[data-report]");
  await expect(report).toHaveCount(1);
  await expect(report).toHaveAttribute("data-state", "done", { timeout: 60_000 });
  await expect(report).toContainText("Ready");

  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    report.getByRole("button", { name: "Download the PDF" }).click(),
  ]);
  expect(pdf.suggestedFilename()).toBe("feasibility-report.pdf");
  const pdfBytes = await streamBytes(await pdf.createReadStream());
  expect(pdfBytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");

  const [sheet] = await Promise.all([
    page.waitForEvent("download"),
    report.getByRole("button", { name: "Download the spreadsheet" }).click(),
  ]);
  expect(sheet.suggestedFilename()).toBe("feasibility-report.xlsx");
  const sheetBytes = await streamBytes(await sheet.createReadStream());
  // A spreadsheet is a zip file: it starts with "PK".
  expect(sheetBytes.subarray(0, 2).toString("latin1")).toBe("PK");
  await panel(page).screenshot({ path: "test-results/reports-r8-panel.png" });

  // The model changed after the report: the report is out of date, and still downloadable.
  await property(page, "Width").fill("12");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue(/12/);
  // Seen at once, with the project still open, once the change is saved (Claude's try-out of
  // 2026-12-21: the mark waited for the project to be opened again).
  await expect(report).toHaveAttribute("data-state", "out of date", { timeout: 10_000 });
  await reopen(page);
  await openReports(page);
  await expect(report).toHaveAttribute("data-state", "out of date", { timeout: 30_000 });
  await expect(report).toContainText("Out of date: the model has changed since");
  await expect(report.getByRole("button", { name: "Download the PDF" })).toBeVisible();
  await page.screenshot({ path: "test-results/reports-r8-out-of-date.png" });
});

test("V24: a failed report shows its failed section in plain words", async ({ page }) => {
  // No bye-law governs: the core refuses the report at its rule values section, and the
  // job fails with that reason (the job's side is `tests/reports/test_service.py`).
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await openReports(page);
  await panel(page).getByRole("button", { name: "Make report" }).click();
  const report = panel(page).locator("[data-report]");
  await expect(report).toHaveAttribute("data-state", "failed", { timeout: 60_000 });
  await expect(report).toContainText("Failed");
  await expect(report.locator("[data-error]")).toHaveText(
    "The report stopped at section 3, Rule values applied: No bye-law governs this project" +
      " yet. Your model is not affected.",
  );
  // A failed report has no files to download.
  await expect(report.getByRole("button", { name: "Download the PDF" })).toHaveCount(0);
  await panel(page).screenshot({ path: "test-results/reports-v24-failed.png" });
});

test("V23: a fault in the panel shows only there, with Report; editing goes on", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("arcazar.plant", "web.reports.panel");
  });
  await openPrepared(page, "plot");
  await blockOnScreen(page, [15, 20], 4);
  await openReports(page);
  const fault = panel(page).locator('[data-fault="web.reports.panel_failed"]');
  await expect(fault).toContainText("This panel stopped working");
  await expect(fault).toContainText("A fault planted by a test.");
  await showPlanned(page);
  await expect(fault.getByRole("button", { name: "Report" })).toBeVisible();
  // The rest of the screen renders, and editing goes on.
  await expect(page.locator("[data-plan][data-ready]")).toBeVisible();
  await property(page, "Width").fill("11");
  await property(page, "Width").press("Enter");
  await expect(property(page, "Width")).toHaveValue(/11/);
  await page.screenshot({ path: "test-results/reports-v23-fault.png" });
});

async function streamBytes(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(Buffer.from(part as Uint8Array));
  return Buffer.concat(parts);
}
