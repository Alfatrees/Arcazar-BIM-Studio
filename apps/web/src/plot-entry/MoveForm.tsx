/**
 * Site > Move plot (B0.18 R26, D-130): moves the stored plot by distances typed east and north,
 * in the project's length unit. The core reads the distances and moves the outline; the plot is
 * stored with one `site.set_plot`, so Undo puts it back. The plot moved is the one stored when
 * Apply is pressed, asked of the core then. While one move is being stored, Apply does nothing,
 * so a double click moves the plot once.
 */
import { useRef, useState } from "react";
import { useUnits } from "../state/units.js";
import { moveStoredPlot } from "./move.js";
import { ApplyButton, Note, Problem, TextBox } from "./parts.js";
import { useSite } from "./site.js";

export function MoveForm() {
  const site = useSite();
  const units = useUnits();
  const [east, setEast] = useState("0");
  const [north, setNorth] = useState("0");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const moving = useRef(false);
  const unit = units === null || units.length === "ft_in" ? undefined : units.length;

  const apply = () => {
    if (moving.current) return;
    if (units === null) {
      setProblem("The project's units have not arrived yet; try again in a moment.");
      return;
    }
    moving.current = true;
    setBusy(true);
    void moveStoredPlot(site.core, site.setPlot, east, north, units)
      .then(setProblem)
      .finally(() => {
        moving.current = false;
        setBusy(false);
      });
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
      <ApplyButton ready={site.info?.plot != null && !busy} onApply={apply} />
      {site.info !== null && site.info.plot == null && (
        <Note>There is no plot to move yet. Set the plot first.</Note>
      )}
    </div>
  );
}
