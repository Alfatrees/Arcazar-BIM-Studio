/** A button of the frame with its list: opened by the button, placed inside the window. */
import { useState, type ReactNode } from "react";
import { Menu, type MenuItem } from "../../design/Menu.js";
import { Placed } from "../../design/Placed.js";

interface DropProps {
  label: string;
  items: MenuItem[];
  /** Draws the button: whether the list is open, and what a press does. */
  button: (open: boolean, press: () => void) => ReactNode;
  /** Given together when the open state is kept elsewhere, as for the list of projects. */
  open?: boolean;
  onOpen?: (open: boolean) => void;
}

export function Drop({ label, items, button, open, onOpen }: DropProps) {
  const [own, setOwn] = useState(false);
  const shown = open ?? own;
  const set = onOpen ?? setOwn;
  return (
    <span className="anchor">
      {button(shown, () => {
        set(!shown);
      })}
      {shown && (
        <Placed>
          <Menu
            label={label}
            items={items}
            onClose={() => {
              set(false);
            }}
          />
        </Placed>
      )}
    </span>
  );
}
