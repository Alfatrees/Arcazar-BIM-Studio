/** B0.21 (R2): annotations on or off with one click, in the plan's bar beside Snap. */
import { Button, IconButton } from "../design/controls.js";
import { shellStore } from "../shell/useShell.js";
import { useAnnotations } from "./store.js";

/** What the settings page is asked for, to open at the annotations' card. */
export const ANNOTATION_SETTINGS = "settings.annotations";

export function AnnotationSwitch() {
  const on = useAnnotations((s) => s.on);
  return (
    <>
      <Button
        tone="quiet"
        pressed={on}
        label="Annotations"
        onClick={() => {
          useAnnotations.getState().choose({ on: !on });
        }}
      >
        Annotations
      </Button>
      <IconButton
        icon="settings"
        size="sm"
        label="Annotation settings"
        onClick={() => {
          shellStore.setState({ focusRequest: ANNOTATION_SETTINGS });
        }}
      />
    </>
  );
}
