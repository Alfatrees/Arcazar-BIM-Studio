/**
 * B0.29 R20: "Add a key" in three steps in one place: the key, its free test, and the caps with the
 * words that it costs money. Left at any step, the key is kept and cannot be used before its caps
 * are confirmed. The key goes to the server only and is never shown again.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "../design/controls.js";
import { FormRow, Notice, TextInput } from "../design/parts.js";
import { focusOn } from "../shell/Setting.js";
import { CapsForm } from "./Caps.js";
import { ANTHROPIC, keyOf, type AiSettingsTask } from "./useAiSettings.js";
import type { AiKey } from "../state/server.js";
import type { KeysServer } from "./agentsContext.js";

interface Props {
  server: KeysServer;
  task: AiSettingsTask;
  /** Told when the state of the AI may have changed: the chat looks at once. */
  onChange?: () => void;
  onDone?: () => void;
}

/** How the free test of a key went, in words; a key that is refused is a fault. */
export function tested(key: AiKey): string {
  if (key.test === "ok") return "Anthropic accepts the key. The test cost nothing.";
  throw new Error("Anthropic does not accept this key. Give another one.");
}

/** The field for a key, and what the server says of it. */
export function KeyField({ server, task, onChange, onDone }: Props) {
  const [typed, setTyped] = useState("");
  const { found, busy, run, look, choose } = task;
  const save = () =>
    run(async () => {
      const key = await server.putAiKey(ANTHROPIC, typed.trim());
      setTyped("");
      // Where a plan of the person's works already, a key never takes its place by itself.
      try {
        if (found?.plan === false && found.pays !== "key") await choose({ pays: "key" });
      } finally {
        // It is kept, whatever comes after: the page says so.
        await look();
      }
      return key.test === "ok"
        ? "Anthropic accepts the key. The test cost nothing."
        : "The key is kept. Anthropic did not answer, so it is not tested yet.";
    }).then((done) => {
      onChange?.();
      if (done) onDone?.();
    });
  return (
    <form
      className="key-field"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && typed.trim() !== "") void save();
      }}
    >
      <FormRow label="Your key of Anthropic">
        <TextInput
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-ant-…"
          value={typed}
          maxLength={400}
          onChange={(e) => {
            setTyped(e.currentTarget.value);
          }}
        />
      </FormRow>
      <Button tone="accent" type="submit" ready={!busy && typed.trim() !== ""}>
        Test and keep the key
      </Button>
    </form>
  );
}

export function AddKey(p: Props) {
  const { server, task, onChange } = p;
  const { found, note, busy, run, look, choose, take, again } = task;
  const [another, setAnother] = useState(false);
  // The control that was pressed goes with its step: the keyboard goes to the next one.
  const box = useRef<HTMLDivElement>(null);
  const key = found === null ? undefined : keyOf(found);
  const works = key !== undefined && key.test !== "refused" && !another;
  const confirmed = found !== null && found.caps.confirmed_at !== null;
  const done = works && confirmed && found.pays === "key";
  const step = done ? 4 : !works ? 1 : key.test === null ? 2 : 3;
  const was = useRef<number | null>(null);
  useEffect(() => {
    if (found === null) return;
    if (was.current !== null && was.current !== step)
      focusOn(
        box.current?.querySelector<HTMLElement>("[data-now=true] h4, [data-key-ready]") ?? null,
        box.current,
      );
    was.current = step;
  }, [found, step]);
  const told = note !== null && <Notice role={note.role}>{note.words}</Notice>;
  if (found === null)
    return (
      <>
        {told}
        {note === null ? <p>Looking.</p> : <Button onClick={() => void again()}>Try again</Button>}
      </>
    );
  if (!found.keeps_keys)
    return (
      <Notice>
        This server has no safe place for a key, so none can be kept here. Start the application
        with its start command.
      </Notice>
    );
  const at = (n: number) => ({
    "data-now": n === step,
    "aria-current": n === step ? ("step" as const) : undefined,
  });
  if (done)
    return (
      <div ref={box}>
        {told}
        <p data-key-ready>
          Your key of Anthropic, ending in {key.last_four}, pays for the agents, within your caps.
        </p>
      </div>
    );
  return (
    <div ref={box}>
      <ol className="key-steps">
        <li {...at(1)}>
          <h4>The key</h4>
          {works ? (
            <p>
              Kept, ending in {key.last_four}.{" "}
              <Button
                onClick={() => {
                  setAnother(true);
                }}
              >
                Give another key
              </Button>
            </p>
          ) : (
            <>
              <p>
                Make one in your account at Anthropic, then put it here. It is locked away on the
                server and never shown again.
              </p>
              <KeyField
                {...p}
                onDone={() => {
                  setAnother(false);
                }}
              />
              {key?.test === "refused" && !another && note === null && (
                <p>Anthropic does not accept the key ending in {key.last_four}.</p>
              )}
              {told}
            </>
          )}
        </li>
        <li {...at(2)}>
          <h4>Its test</h4>
          {!works ? (
            <p>It is tested by a question that costs nothing.</p>
          ) : key.test === "ok" ? (
            <p>Anthropic accepts it.</p>
          ) : (
            <p>
              Not tested yet: Anthropic did not answer.{" "}
              <Button
                ready={!busy}
                onClick={() =>
                  void run(async () => {
                    try {
                      return tested(await server.testAiKey(ANTHROPIC));
                    } finally {
                      await look();
                    }
                  }).then(onChange)
                }
              >
                Test it now
              </Button>
            </p>
          )}
          {step === 2 && told}
        </li>
        <li {...at(3)}>
          <h4>What it may cost</h4>
          <p>
            <strong>It costs money.</strong> Anthropic charges your account there for every answer.
            The agents stop at these caps, and nothing is asked before you confirm them.
            {found.plan &&
              found.pays !== "key" &&
              " The key then pays in place of your Claude plan."}
          </p>
          {works && (
            <CapsForm
              caps={found.caps}
              busy={busy}
              confirm="Confirm, and let the key pay"
              onConfirm={(caps) =>
                void run(async () => {
                  take(await server.confirmCaps(caps));
                  if (found.pays !== "key") await choose({ pays: "key" });
                  return "The caps are confirmed. The agents can work with your key.";
                }).then(onChange)
              }
            />
          )}
        </li>
      </ol>
      {step === 3 && told}
    </div>
  );
}
