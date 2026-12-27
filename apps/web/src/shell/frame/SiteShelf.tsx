/**
 * The panel Site (B0.24 R35): the form of the site tool in hand, then what the project knows of
 * its place: the plot, its sides with their roles and roads, the facts the bye-law asks for, the
 * pin, north and the address, and the project's name and units. Every figure is the core's; each
 * value is changed here or by the tool named beside it.
 */
import { useState, type ReactNode } from "react";
import { Fold } from "../../design/boxes.js";
import { Button } from "../../design/controls.js";
import { Empty, PlainButton } from "../../design/parts.js";
import { formatAngle, formatPlace } from "../../format.js";
import { PanelBoundary } from "../../panels/PanelBoundary.js";
import { ProjectInfoForm } from "../../plot-entry/ProjectInfoForm.js";
import { useCorrectPlot } from "../../plot-entry/correct.js";
import { useSite } from "../../plot-entry/site.js";
import { SITE_TOOLS } from "../../plot-entry/tools.js";
import { PlotSidesList } from "../../rules/PlotSides.js";
import { SiteFacts } from "../../rules/RulesPanel.js";
import type { EntryMethod } from "../../state/generated/core-api.js";
import { useMeasure } from "../../state/units.js";
import { control } from "../commands.js";
import { isOff } from "../switches.js";
import { shellStore, useShell } from "../useShell.js";

const ENTERED: Record<EntryMethod, string> = {
  trace: "traced on the map",
  sides_angles: "by sides and angles",
  bearings: "by bearings and distances",
  dxf: "from a DXF file",
};

const TRACE = "site.plot.trace-on-the-map";
const ENTRIES = [
  TRACE,
  "site.plot.sides-and-angles",
  "site.plot.bearings-and-distances",
  "site.plot.import-a-dxf-plot",
];

const use = (id: string) => () => {
  shellStore.getState().use(control(id));
};

function Line({
  name,
  value,
  tool,
  action,
}: {
  name: string;
  value: string;
  tool: string;
  action: string;
}) {
  return (
    <div className="shelf-line" data-site-line={name.toLowerCase()}>
      <dt>{name}</dt>
      <dd>
        <span>{value}</span>
        <Button label={`${action}: ${name}`} onClick={use(tool)}>
          {action}
        </Button>
      </dd>
    </div>
  );
}

export function SiteShelf({ form, shown }: { form: ReactNode; shown: boolean }) {
  const { info, totals, address } = useSite();
  const correctPlot = useCorrectPlot();
  const measure = useMeasure();
  const [open, setOpen] = useState(false);
  const tool = useShell((s) => SITE_TOOLS[s.activeTool ?? ""]);
  const plot = info?.plot ?? null;
  const place = info?.location ?? null;
  const rules = !isOff("web.rules");
  return (
    <>
      {form}
      {plot === null ? (
        <section className="shelf-part">
          <Empty>No plot yet. Choose how to enter it.</Empty>
          <div className="actions">
            {ENTRIES.map((id) => (
              <Button key={id} onClick={use(id)}>
                {control(id).label}
              </Button>
            ))}
          </div>
        </section>
      ) : (
        <p className="shelf-big" data-shelf-plot>
          <strong>
            {totals.plot_area === undefined ? "–" : measure.plotArea(totals.plot_area)}
          </strong>
          <span>Plot{plot.entry == null ? "" : `, ${ENTERED[plot.entry.method]}`}</span>
          <PlainButton
            className="link"
            onClick={() => {
              shellStore.getState().choose("site", "the plot");
            }}
          >
            Parameters of the plot
          </PlainButton>
          {place !== null && tool !== "trace" && (
            <PlainButton
              className="link"
              onClick={() => {
                use(TRACE)();
                // Unfinished work elsewhere keeps its tool: then nothing is put on the map.
                if (shellStore.getState().activeTool === TRACE) void correctPlot();
              }}
            >
              Correct its corners on the map
            </PlainButton>
          )}
        </p>
      )}
      {rules && (
        <PanelBoundary code="web.rules.failed" message="This panel stopped working." showError>
          <PlotSidesList shown={shown} />
          <SiteFacts />
        </PanelBoundary>
      )}
      <section className="shelf-part" aria-label="Place">
        <h3>Place</h3>
        <dl className="shelf-lines">
          <Line
            name="Pin"
            value={place === null ? "No site pin yet" : formatPlace(place)}
            tool="site.location.coordinates"
            action={place === null ? "Set" : "Change"}
          />
          <Line
            name="North"
            value={place === null ? "Set the pin first" : formatAngle(place.north_angle_deg)}
            tool="site.location.north"
            action="Change"
          />
          <Line
            name="Address"
            value={address ?? "None yet"}
            tool="site.location.search-an-address"
            action="Search"
          />
        </dl>
      </section>
      {tool !== "info" && (
        <Fold
          title="Project information and units"
          open={open}
          onToggle={() => {
            setOpen(!open);
          }}
        >
          <ProjectInfoForm />
        </Fold>
      )}
    </>
  );
}
