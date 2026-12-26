/** The boxes at the left edge; on a phone they are a list in the foot. */
import { RailBox } from "../../design/boxes.js";
import { shellStore, useShell } from "../useShell.js";
import { panelBoxes } from "./panels.js";

export function Rail() {
  const state = useShell((s) => s);
  return (
    <nav className="rail" aria-label="Panels" data-bar="rail">
      {panelBoxes().map((b) => (
        <RailBox
          key={b.id}
          icon={b.icon}
          word={b.word}
          open={b.open(state)}
          {...(b.control === undefined ? {} : { control: b.control })}
          onClick={() => {
            b.press(shellStore.getState());
          }}
        />
      ))}
    </nav>
  );
}
