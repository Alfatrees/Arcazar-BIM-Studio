/**
 * The site on screen (B0.5 module D): what the core holds about the site (its pin and plot),
 * the map handle, the plot being entered, and the trace in progress, shared by the map in the
 * plan window and the Site panel. Every value shown comes from the core through `PlotCore`.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AddressSearch } from "../map/address-search.js";
import type { MapHandle } from "../map/MapView.js";
import type { Place, SetPlot, SiteAnswer } from "../state/generated/core-api.js";
import { storeAddress } from "./address.js";
import type { VertexArr } from "./plot-core.js";
import { CoreError, type PlotCore } from "./plot-core.js";
import { readSite } from "./site-read.js";
import { EMPTY_TRACE, traceOfPlot, type TraceState } from "./trace.js";

/** The zoom the map goes to for a site: the closest whole zoom showing a 30 by 40 m plot whole. */
export const SITE_ZOOM = 19;

/** The zoom from which corners are placed: a screen pixel is about 1 m there. Farther out, a click
 * brings the map closer instead (B0.27 R21). */
export const TRACE_ZOOM = 16;

type Outline = VertexArr[];

export interface Site {
  core: PlotCore;
  search: AddressSearch;
  /** The stored location and plot, as the core's `site` question answered last. */
  info: SiteAnswer | null;
  /** The core's site figures, such as `plot_area`. */
  totals: Record<string, number>;
  /** The project's address, as stored, or null (B0.18 R27). */
  address: string | null;
  map: MapHandle | null;
  setMap: (map: MapHandle) => void;
  /** The plot being entered, in local metres, drawn on the map until applied. */
  preview: Outline | null;
  setPreview: (outline: Outline | null) => void;
  trace: TraceState;
  setTrace: (trace: TraceState) => void;
  /** Puts the corners of the stored plot on the map, to be corrected (B0.27 R21). */
  correctPlot: () => Promise<void>;
  /** Stores the site pin; with `centre`, the map moves there. Answers a problem, or null. */
  setLocation: (place: Place, centre: boolean, northAngle?: number) => Promise<string | null>;
  /** Stores the plot. Answers a problem, or null. */
  setPlot: (plot: SetPlot) => Promise<string | null>;
  /** Stores the project's address. Answers a problem, or null. */
  setAddress: (text: string) => Promise<string | null>;
}

const SiteContext = createContext<Site | null>(null);

export function useSite(): Site {
  const site = useContext(SiteContext);
  if (site === null) throw new Error("No site: wrap the site screens in SiteProvider.");
  return site;
}

/** The stored site pin as a place, the same object while it does not move. */
export function usePin(): Place | null {
  const location = useSite().info?.location;
  const lat = location?.latitude;
  const lng = location?.longitude;
  return useMemo(
    () => (lat === undefined || lng === undefined ? null : { latitude: lat, longitude: lng }),
    [lat, lng],
  );
}

const problemOf = (e: unknown) => {
  if (e instanceof CoreError) return e.message;
  throw e;
};

export function SiteProvider(p: { core: PlotCore; search: AddressSearch; children: ReactNode }) {
  const { core, search } = p;
  const [info, setInfo] = useState<SiteAnswer | null>(null);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [address, setAddressShown] = useState<string | null>(null);
  const [map, setMap] = useState<MapHandle | null>(null);
  const [preview, setPreview] = useState<Outline | null>(null);
  const [trace, setTrace] = useState<TraceState>(EMPTY_TRACE);

  const refresh = useCallback(async () => {
    const read = await readSite(core);
    setInfo(read.info);
    setTotals(read.totals);
    setAddressShown(read.address);
    return read.info;
  }, [core]);

  useEffect(() => {
    /** The project closing while a question waits is not a fault: nothing is left to show. */
    const update = () =>
      void refresh().catch((e: unknown) => {
        if (!(e instanceof CoreError && e.code === "WorkerClosed")) throw e;
      });
    update();
    return core.subscribe(update);
  }, [core, refresh]);

  const setLocation = useCallback(
    async (place: Place, centre: boolean, northAngle?: number) => {
      try {
        await core.apply("site.set_location", {
          latitude: place.latitude,
          longitude: place.longitude,
          north_angle: northAngle ?? info?.location?.north_angle ?? 0,
        });
      } catch (e) {
        return problemOf(e);
      }
      await refresh();
      if (centre) map?.setCentre(place, SITE_ZOOM);
      return null;
    },
    [core, info, map, refresh],
  );

  const setPlot = useCallback(
    async (plot: SetPlot) => {
      try {
        await core.apply("site.set_plot", plot);
      } catch (e) {
        return problemOf(e);
      }
      await refresh();
      setPreview(null);
      setTrace(EMPTY_TRACE);
      return null;
    },
    [core, refresh],
  );

  const correctPlot = useCallback(async () => {
    const { plot, location } = await core.site();
    if (plot == null || location == null) return;
    const points = plot.outline.map(([x, y]): [number, number] => [x, y]);
    const pin = { latitude: location.latitude, longitude: location.longitude };
    const { places } = await core.toGeo({ pin, points });
    setTrace(traceOfPlot(plot, places));
  }, [core]);

  const setAddress = useCallback(
    async (text: string) => {
      try {
        await storeAddress(core, text);
      } catch (e) {
        return problemOf(e);
      }
      await refresh();
      return null;
    },
    [core, refresh],
  );

  const site = useMemo<Site>(
    () => ({
      core,
      search,
      info,
      totals,
      address,
      map,
      setMap,
      preview,
      setPreview,
      trace,
      setTrace,
      correctPlot,
      setLocation,
      setPlot,
      setAddress,
    }),
    [
      core,
      search,
      info,
      totals,
      address,
      map,
      preview,
      trace,
      correctPlot,
      setLocation,
      setPlot,
      setAddress,
    ],
  );
  return <SiteContext.Provider value={site}>{p.children}</SiteContext.Provider>;
}
