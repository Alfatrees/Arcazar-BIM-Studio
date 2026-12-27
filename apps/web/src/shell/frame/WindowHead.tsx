/**
 * The heading of one of the four windows (B0.28 R7, R8): its name opens the list of views it can
 * show, and a double click or the button at its end gives it the place of all four, and back.
 * On a phone one window shows at a time, and the heading holds a button for each of them.
 */
import type { IconName } from "../../design/icons.js";
import { Icon, IconButton } from "../../design/controls.js";
import { PlainButton } from "../../design/parts.js";
import { usePlanning } from "../../planning/store.js";
import { useViews } from "../../views/store.js";
import type { WindowKind } from "../store.js";
import { shellStore, useShell } from "../useShell.js";
import { Drop } from "./Drop.js";
import { useFrameSizes } from "./measure.js";
import { quarterItems } from "./views.js";

const SIGNS: Record<WindowKind, IconName> = {
  plan: "planView",
  "3d": "view3d",
  elevation: "elevation",
  section: "section",
};
const WORDS: Record<WindowKind, string> = {
  plan: "Plan",
  "3d": "3D",
  elevation: "Elevation",
  section: "Section",
};

export function WindowHead({ at, name }: { at: number; name: string }) {
  const full = useShell((s) => s.full);
  const four = useShell((s) => s.four);
  const now = useShell((s) => s.at);
  const { phone } = useFrameSizes();
  // Read again when the names or the level change.
  useViews((s) => s.list);
  usePlanning((s) => s.choice.level);
  const s = shellStore.getState();
  const kind = four[at]?.kind ?? "plan";
  const turn = () => {
    s.chooseQuarter(at);
    s.setFull(!full);
  };
  return (
    <header
      className="window-head"
      data-quarter={at}
      onDoubleClick={() => {
        if (!phone) turn();
      }}
    >
      <Drop
        label={`Views of window ${String(at + 1)}`}
        items={quarterItems(s, at)}
        button={(open, onClick) => (
          <PlainButton
            className="window-name"
            aria-label={`Window ${String(at + 1)}: ${name}`}
            aria-expanded={open}
            onClick={onClick}
          >
            <Icon name={SIGNS[kind]} />
            <span>{kind === "3d" ? WORDS["3d"] : name}</span>
            <Icon name="chevronDown" size="sm" />
          </PlainButton>
        )}
      />
      {phone ? (
        <span className="window-others" role="group" aria-label="The four windows">
          {four.map((w, i) => (
            <IconButton
              key={i}
              icon={SIGNS[w.kind]}
              label={`Window ${String(i + 1)}: ${WORDS[w.kind]}`}
              pressed={i === now}
              onClick={() => {
                s.chooseQuarter(i);
              }}
            />
          ))}
        </span>
      ) : (
        <IconButton
          icon={full ? "fourWindows" : "enlarge"}
          label={full ? "Back to four windows" : "Only this window"}
          onClick={turn}
        />
      )}
    </header>
  );
}
