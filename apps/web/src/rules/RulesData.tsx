/**
 * B0.6 module J: reads the project's rules and the core's rule results after every change of the
 * model, into the rules store. Draws nothing. With no sheet attached, or no plot yet, there is
 * nothing to show and nothing is wrong; any other refusal is shown with the core's words.
 */
import { useEffect } from "react";
import { planted } from "../panels/PanelBoundary.js";
import type {
  PlotSides,
  ProjectInfo,
  RuleResults,
  SiteAnswer,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot, type ModelTools } from "../state/modelContext.js";
import { CoreRefusal } from "../state/worker/client.js";
import { useRules, type NoResults } from "./store.js";

/** The codes that mean "nothing to show yet" (the server's QUIET list, B0.6 module G). */
const QUIET = ["core.rules.no_sheet", "core.rules.plot_invalid"];

async function read(tools: ModelTools) {
  const project = await tools.query<ProjectInfo>("project", {});
  const rules = project.rules ?? {};
  const plot = (await tools.query<SiteAnswer>("site", {})).plot ?? null;
  const sides = plot === null ? null : await tools.query<PlotSides>("site.sides", {});
  let results: RuleResults | null = null;
  let none: NoResults | null = null;
  try {
    if (planted("core.rules.results"))
      throw new Error("core.rules.results_failed: a fault planted by a test.");
    results = await tools.query<RuleResults>("rules.results", {});
  } catch (e) {
    const code = e instanceof CoreRefusal ? (e.module ?? e.code) : "web.rules.unreadable";
    const message = e instanceof Error ? e.message : String(e);
    none = { code, message, quiet: QUIET.includes(code) };
  }
  return { rules, plot, sides, results, none, answers: project.rule_answers ?? [] };
}

export function RulesData() {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  useEffect(() => {
    if (tools === null || revision === undefined) return;
    let live = true;
    read(tools).then(
      (found) => {
        if (live) useRules.getState().show(found);
      },
      (e: unknown) => {
        if (live)
          useRules.getState().show({
            rules: {},
            plot: null,
            sides: null,
            results: null,
            none: {
              code: "web.rules.unreadable",
              message: e instanceof Error ? e.message : String(e),
              quiet: false,
            },
          });
      },
    );
    return () => {
      live = false;
    };
  }, [tools, revision]);
  return null;
}
