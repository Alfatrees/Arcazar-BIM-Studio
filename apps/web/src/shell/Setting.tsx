/**
 * B0.29 R1, R2: one setting of the page: its name, one line that says what it does, its present
 * value, whether it is changed, and the way back, alone or with the others of its part.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "../design/controls.js";
import { Notice } from "../design/parts.js";

type Back = () => unknown;
interface Changed {
  put: (id: string, back: Back | null) => void;
}
const ChangedSettings = createContext<Changed | null>(null);

/** Puts the keyboard at a heading, where the control that was pressed goes away. */
export function focusAt(heading: HTMLElement | null) {
  if (heading === null) return;
  heading.tabIndex = -1;
  heading.focus();
}

/** The same after a wait, when the person may be elsewhere by now: only if the keyboard is still
 * within `box`, or nowhere since what it was at has gone. */
export function focusOn(heading: HTMLElement | null, box: Element | null | undefined) {
  const now = document.activeElement;
  if (now === null || now === document.body || box?.contains(now) === true) focusAt(heading);
}
/** After a wait, at the setting where something was pressed. */
export function focusSetting(id: string) {
  const heading = document.getElementById(id);
  focusOn(heading, heading?.closest(".settings-card"));
}

interface SettingProps {
  /** As in `settingsList.ts`. */
  id: string;
  title: string;
  /** What it does, in one line. */
  what?: ReactNode;
  /** Whether it is another than at first; left out where there is no first value. */
  changed?: boolean;
  /** Puts it back; what it gives is waited for, and `false` says that it could not be. */
  onBack?: Back;
  children?: ReactNode;
}

export function Setting({ id, title, what, changed = false, onBack, children }: SettingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const part = useContext(ChangedSettings);
  const back = useRef(onBack);
  back.current = onBack;
  const mayGo = changed && onBack !== undefined;
  useEffect(() => {
    if (!mayGo) return;
    part?.put(id, () => back.current?.());
    return () => part?.put(id, null);
  }, [part, id, mayGo]);
  return (
    <section
      className="settings-card"
      aria-labelledby={id}
      data-setting={id}
      data-changed={changed || undefined}
    >
      <div className="setting-head">
        <h2 id={id} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {changed && <span className="setting-mark">Changed</span>}
        {mayGo && (
          <Button
            tone="quiet"
            label={`Put back: ${title}`}
            onClick={() => {
              // The button goes with its mark; the keyboard stays at the setting.
              heading.current?.focus();
              void onBack();
            }}
          >
            Put back
          </Button>
        )}
      </div>
      {what !== undefined && <p>{what}</p>}
      {children}
    </section>
  );
}

/** A part of the page: below its settings stands the way back for all that are changed. */
export function SettingsPart({ children }: { children: ReactNode }) {
  const [backs, setBacks] = useState<ReadonlyMap<string, Back>>(new Map());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(0);
  const foot = useRef<HTMLDivElement>(null);
  const changed = useMemo<Changed>(
    () => ({
      put: (id, back) => {
        setBacks((was) => {
          const next = new Map(was);
          if (back === null) next.delete(id);
          else next.set(id, back);
          return next;
        });
      },
    }),
    [],
  );
  const all = async () => {
    setBusy(true);
    // One after the other: some are kept together on the server.
    let missed = 0;
    for (const back of [...backs.values()]) if ((await back()) === false) missed++;
    setBusy(false);
    setFailed(missed);
    if (missed === 0) focusOn(document.querySelector<HTMLElement>(".settings-title"), foot.current);
  };
  return (
    <ChangedSettings.Provider value={changed}>
      {children}
      {backs.size > 0 && (
        <div className="settings-all-back" ref={foot}>
          <span>
            {backs.size === 1
              ? "One setting here is changed."
              : `${String(backs.size)} settings here are changed.`}
          </span>
          <Button ready={!busy} onClick={() => void all()}>
            Put this whole part back
          </Button>
          {failed > 0 && (
            <Notice role="alert">
              {failed === 1 ? "One of them" : `${String(failed)} of them`} could not be put back.
              Try again.
            </Notice>
          )}
        </div>
      )}
    </ChangedSettings.Provider>
  );
}
