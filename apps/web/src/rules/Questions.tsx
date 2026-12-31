/**
 * B0.27 step 2 (R12 to R14): the open questions of the bye-law as a form. A person answers one
 * with its source; the answer is a command in the project's history, so it can be undone and
 * every earlier one stays. The core works with the answer and marks what rests on it. Nothing
 * is sent to anyone.
 */
import { useEffect, useState } from "react";
import { Fold } from "../design/boxes.js";
import { Button } from "../design/controls.js";
import { FormRow, ListItem, Notice, Select, TextArea, TextInput } from "../design/parts.js";
import type { RuleAnswer } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import type { OpenQuestion } from "../state/server.js";
import { openOrder } from "./byeLawsPage.js";
import { useDrafts, useTyped, type Draft } from "./drafts.js";
import { useRulesServer } from "./rulesContext.js";
import { today } from "./shown.js";
import { useRules } from "./store.js";
import { day, keyLabel } from "./view.js";

type Part = OpenQuestion["parts"][number];

const words = (e: unknown) => (e instanceof Error ? e.message : String(e));
const WORDS_ONLY = "";
const EMPTY: Draft = { chosen: null, said: "", source: "" };

function Form({ part, done }: { part: Part; done: () => void }) {
  const tools = useModelTools();
  const { person = "", project = "" } = useRulesServer() ?? {};
  const typed = useTyped(project)[part.id] ?? EMPTY;
  const { chosen, said, source } = typed;
  const keep = useDrafts((s) => s.type);
  const type = (more: Partial<Draft>) => {
    keep(project, part.id, { ...typed, ...more });
  };
  const [fault, setFault] = useState<string | null>(null);
  const reading = part.readings.find((r) => r.id === chosen);
  const save = () => {
    const answer = said.trim() === "" ? (reading?.words ?? "") : said.trim();
    if (part.readings.length > 0 && chosen === null) setFault("Choose the answer first.");
    else if (answer === "") setFault("Write the answer in your words.");
    else if (source.trim() === "") setFault("Write the source: where the answer comes from.");
    else
      tools
        ?.apply({
          name: "rules.answer",
          version: 1,
          args: {
            question: part.id,
            ...(reading === undefined ? {} : { reading: reading.id }),
            answer,
            source: source.trim(),
            name: person,
            date: today(),
            figures: reading?.figures ?? [],
          },
        })
        .then(
          () => {
            keep(project, part.id, null);
            done();
          },
          (e: unknown) => {
            setFault(words(e));
          },
        );
  };
  return (
    <div className="rules-answer-form">
      {part.readings.length > 0 && (
        <FormRow label="Answer">
          {" "}
          <Select
            value={chosen ?? "none"}
            onChange={(e) => {
              type({ chosen: e.target.value });
              setFault(null);
            }}
          >
            <option value="none" disabled>
              Choose the answer
            </option>
            {part.readings.map((r) => (
              <option key={r.id} value={r.id}>
                {r.words}
                {r.sheet_stands_on_it === true && " (used now)"}
              </option>
            ))}
            <option value={WORDS_ONLY}>Something else, in words</option>
          </Select>
        </FormRow>
      )}
      <FormRow label={reading === undefined ? "In your words" : "In your words, if you wish"}>
        {" "}
        <TextArea
          rows={2}
          maxLength={2000}
          value={said}
          onChange={(e) => {
            type({ said: e.target.value });
          }}
        />
      </FormRow>
      <FormRow label="Source: a letter, an order, a page">
        {" "}
        <TextInput
          maxLength={500}
          value={source}
          onChange={(e) => {
            type({ source: e.target.value });
          }}
        />
      </FormRow>
      {(part.readings.length === 0 || chosen === WORDS_ONLY) && (
        <p className="panel-note">An answer in words is kept and shown. It changes no figure.</p>
      )}
      {fault !== null && <Notice role="alert">{fault}</Notice>}
      <div className="actions">
        <Button tone="accent" onClick={save}>
          Save the answer
        </Button>
      </div>
    </div>
  );
}

function Given({ answer }: { answer: RuleAnswer }) {
  return (
    <>
      <p>{answer.answer}</p>
      <p className="rules-reference">
        Source: {answer.source}. {answer.by}, {day(answer.on)}.
      </p>
    </>
  );
}

function PartOf({ part, given }: { part: Part; given: RuleAnswer[] }) {
  const [changing, setChanging] = useState(part.id in useTyped(useRulesServer()?.project));
  const all = useRules((s) => s.results?.answers_not_used);
  const idle = (all ?? []).filter((n) => n.question === part.id);
  const last = given.at(-1);
  const earlier = given.slice(0, -1).reverse();
  return (
    <div className="rules-answer" data-part={part.id}>
      {part.text !== undefined && <h4>{part.text}</h4>}
      {last !== undefined && (
        <div data-answer>
          <strong>Your answer</strong>
          <Given answer={last} />
          {idle.map((n) => (
            <Notice key={`${n.key} ${n.why}`}>
              <span data-not-used={n.key}>
                Not in use for {keyLabel(n.key)}: {n.why}.
              </span>
            </Notice>
          ))}
        </div>
      )}
      {earlier.length > 0 && (
        <details>
          <summary>Earlier answers ({earlier.length})</summary>
          <ul>
            {earlier.map((a, i) => (
              <li key={i}>
                <Given answer={a} />
              </li>
            ))}
          </ul>
        </details>
      )}
      {last === undefined || changing ? (
        <Form
          part={part}
          done={() => {
            setChanging(false);
          }}
        />
      ) : (
        <div className="actions">
          <Button
            onClick={() => {
              setChanging(true);
            }}
          >
            Change the answer
          </Button>
        </div>
      )}
    </div>
  );
}

function One({ question: q, answers }: { question: OpenQuestion; answers: RuleAnswer[] }) {
  // Open where an answer is being typed: the person comes back from reading the order.
  const typed = useTyped(useRulesServer()?.project);
  const [open, setOpen] = useState(q.parts.some((p) => p.id in typed));
  const { order } = q;
  return (
    <li data-question={q.id}>
      <ListItem
        className="rules-question-head"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span>{q.title}</span>
        <span className="rules-status">{status(q, answers)}</span>
      </ListItem>
      {open && (
        <div className="rules-value-detail">
          <p>{q.text}</p>
          <p className="rules-reference">
            Clause {q.clauses.join(", ")}.{q.note === undefined ? "" : ` ${q.note}`}
          </p>
          {order !== undefined && (
            <div className="actions">
              <Button
                tone="quiet"
                onClick={() => {
                  openOrder(order, q.item);
                }}
              >
                Read the order in English
              </Button>
            </div>
          )}
          {q.parts.map((p) => (
            <PartOf key={p.id} part={p} given={answers.filter((a) => a.question === p.id)} />
          ))}
        </div>
      )}
    </li>
  );
}

const isOpen = (q: OpenQuestion, answers: RuleAnswer[]) =>
  q.parts.some((p) => !answers.some((a) => a.question === p.id));

/** How a point stands. The sheet always works on one reading, so nothing waits (D-211). */
const status = (q: OpenQuestion, answers: RuleAnswer[]) =>
  !isOpen(q, answers) ? "Answered" : q.settled === true ? "Settled" : "Your choice";

/** The sheets a question is about: those it names, else those its readings set figures in. */
const about = (q: OpenQuestion) =>
  q.sheets ?? q.parts.flatMap((p) => p.readings.flatMap((r) => r.figures.map((f) => f.sheet)));

export function Questions() {
  const server = useRulesServer();
  const sheet = useRules((s) => s.rules.attached?.sheet.header.id);
  const answers = useRules((s) => s.answers);
  const [open, setOpen] = useState(Object.keys(useTyped(server?.project)).length > 0);
  const [questions, setQuestions] = useState<OpenQuestion[] | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const attached = sheet !== undefined;
  useEffect(() => {
    if (server === null || !attached) return;
    let live = true;
    server.questions().then(
      (q) => {
        if (live) setQuestions(q);
      },
      (e: unknown) => {
        if (live) setFault(words(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, attached]);
  if (sheet === undefined) return null;
  const here = (questions ?? []).filter((q) => about(q).includes(sheet));
  const others = (questions ?? []).filter((q) => !here.includes(q));
  const left = here.filter((q) => status(q, answers) === "Your choice").length;
  return (
    <Fold
      title="Questions of the bye-law"
      note={
        questions === null
          ? ""
          : left === 0
            ? "none to choose here"
            : `${String(left)} to choose here`
      }
      open={open}
      onToggle={() => {
        setOpen(!open);
      }}
    >
      <section className="rules-section" aria-label="Questions of the bye-law">
        <p className="panel-note">
          On these points the bye-law can be read in more than one way. The sheet uses one reading
          and says why; some points are settled. Choose another for this project if you wish: your
          answer is sent to no one, and what rests on it is marked “by your answer”.
        </p>
        {fault !== null && <Notice>The questions could not be read. {fault}</Notice>}
        {here.length > 0 && (
          <>
            <h3>For this building use</h3>
            <ul className="rules-questions">
              {here.map((q) => (
                <One key={q.id} question={q} answers={answers} />
              ))}
            </ul>
          </>
        )}
        {others.length > 0 && (
          <>
            <h3>For other uses</h3>
            <ul className="rules-questions">
              {others.map((q) => (
                <One key={q.id} question={q} answers={answers} />
              ))}
            </ul>
          </>
        )}
      </section>
    </Fold>
  );
}
