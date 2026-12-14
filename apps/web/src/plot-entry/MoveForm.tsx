/**
 * Site > Move plot (B0.18 R26, D-130): moves the stored plot by distances typed east and north,
 * in the project's length unit. The core reads the distances and moves the outline; the plot is
 * stored with one `site.set_plot`, so Undo puts it back. The plot moved is the one stored when
 * Apply is pressed, asked of the core then.
 */
import { useState } from "react";
import { useUnits } from "../state/units.js";
import { movedPlot, readDistance } from "./move.js";
import { ApplyButton, Note, Problem, TextBox } from "./parts.js";
import { CoreError } from "./plot-core.js";
import { useSite } from "./site.js";

export function MoveForm() {
  const site = useSite();
  const units = useUnits();
  const [east, setEast] = useState("0");
  const [north, setNorth] = useState("0");
  const [problem, setProblem] = useState<string | null>(null);
  const unit = units === null || units.length === "ft_in" ? undefined : units.length;

  const apply = async (): Promise<string | null> => {
    if (units === null) return "The project's units have not arrived yet; try again in a moment.";
    const dx = readDistance(east, units);
    if (typeof dx === "string") return `Distance east: ${dx}`;
    const dy = readDistance(north, units);
    if (typeof dy === "string") return `Distance north: ${dy}`;
    try {
      const plot = (await site.core.site()).plot;
      if (plot == null) return "There is no plot to move yet. Set the plot first.";
      return await site.setPlot(await movedPlot(site.core, plot, dx, dy));
    } catch (e) {
      if (e instanceof CoreError) return e.message;
      throw e;
    }
  };

  return (
    <div className="site-form">
      <TextBox label="Distance east" value={east} unit={unit} onChange={setEast} wide />
      <TextBox label="Distance north" value={north} unit={unit} onChange={setNorth} wide />
      <Note>
        Every corner of the plot moves by these distances, in the project&apos;s unit. Type a
        negative distance to move it west or south.
      </Note>
      <Problem text={problem} />
      <ApplyButton
        ready={site.info?.plot != null}
        onApply={() => {
          void apply().then(setProblem);
        }}
      />
      {site.info !== null && site.info.plot == null && (
        <Note>There is no plot to move yet. Set the plot first.</Note>
      )}
    </div>
  );
}
