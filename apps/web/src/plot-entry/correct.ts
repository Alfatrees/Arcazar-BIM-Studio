/** The corners of the stored plot put on the map, to be corrected by hand (B0.27 R21). */
import { useCallback } from "react";
import { shellStore } from "../shell/useShell.js";
import { problemOf, useSite } from "./site.js";
import { SITE_TOOLS } from "./tools.js";
import { traceOfPlot } from "./trace.js";

/** Only while the tool that corrects is in hand: another may be taken while the core answers. */
export function useCorrectPlot(): () => Promise<void> {
  const { core, map, setTrace } = useSite();
  return useCallback(async () => {
    try {
      const { plot, location } = await core.site();
      if (plot == null || location == null) return;
      const points = plot.outline.map(([x, y]): [number, number] => [x, y]);
      const pin = { latitude: location.latitude, longitude: location.longitude };
      const { places } = await core.toGeo({ pin, points });
      const shell = shellStore.getState();
      if (SITE_TOOLS[shell.activeTool ?? ""] !== "trace") return;
      if (map?.inView(places) === false) shell.fitView("plan");
      setTrace(traceOfPlot(plot, pin, places));
    } catch (e) {
      shellStore.getState().setStatus(problemOf(e));
    }
  }, [core, map, setTrace]);
}
