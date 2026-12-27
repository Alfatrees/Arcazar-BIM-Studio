"""The agent door (B0.7, `agents.runtime`; R1, R2, R10, R19, R26, R30): one call of one tool, by
the task a token names. The worker process and an outside assistant both come through here.

A call is written down before it is carried out, by its place in the task (step and number), so
one sent again after a restart gives the stored answer and changes nothing twice: a new
element's identity and the change's own id are made from that place. A command is made on the
state the agent last read. A change goes to the task's own option, which is made at the first
one; until then the agent reads the option the run started from.
"""

import asyncio
import json
import uuid
import weakref
from typing import TYPE_CHECKING, Any

from api.agents import (
    OUTSIDE,
    ROUNDS,
    TASKS,
    AgentError,
    brief,
    checks,
    figures,
    limit_reached,
    not_found,
    profiles,
    refuse_off,
    servers,
    talks,
    team,
    tools,
)
from api.agents.tokens import AgentCaller
from api.audit.look import Look
from api.audit.ready import ready
from api.core import CoreError, Model
from api.db import Conn
from api.errors import ApiError, Invalid
from api.history.changes import make_change, make_option
from api.history.store import option_row
from api.register import fresh
from api.reports import begin

if TYPE_CHECKING:
    from api.web import Services

STALE = "core.authority.stale_base"
REPORT_WAIT = 40  # seconds an outside call waits for a report
TOO_LONG = 200_000  # characters of one stored result
LISTED = 12  # entries of each part of the ready list an agent is given: well inside RESULT
MOST_SENT = 64 * 1024  # characters of an outside call's arguments
# The commands whose current form is the second.
SECOND = ("block.add", "sketch.promote", "programme.set")
SEED = uuid.UUID("5a0c1f0e-6c1b-4b1a-9d0f-0b7a6e7f2d13")

_locks: weakref.WeakValueDictionary[str, asyncio.Lock] = weakref.WeakValueDictionary()


def refused(code: str, message: str) -> dict[str, Any]:
    # A refusal may repeat what was sent, which may be long.
    return {"state": "refused", "result": {"error": {"code": code, "message": message[:500]}}}


CARRIED_OUT = "The call may have been carried out. Read the model before you send it again."
WENT_OUT = "The call went out, and may have been carried out there. Do not send it again."


def _made_from(*place: Any) -> str:
    """An identity that is the same each time it is made from the same place."""
    return uuid.uuid5(SEED, ":".join(str(p) for p in place)).hex


class Call:
    """One call being carried out."""

    def __init__(self, svc: Services, who: AgentCaller, step: int, number: int) -> None:
        self.svc, self.who, self.step, self.number = svc, who, step, number
        self.task: dict[str, Any] = {}
        self.run: dict[str, Any] = {}
        self.base = ""
        self.agent: profiles.Agent
        self.sequences: list[int] = []
        # It went out to a tool server, whatever came of it.
        self.sent = False
        self.option: str | None = None

    async def load(self, c: Conn) -> None:
        self.task, self.run = await team.task_and_run(c, self.who.task)
        self.agent = profiles.restored(json.loads(self.task["profile"]))
        self.base = await team.base_of(c, self.task, self.run)

    @property
    def ended(self) -> bool:
        return self.run["state"] != "running" or self.task["state"] not in team.OPEN

    @property
    def reads(self) -> str:
        """The option the task reads: its own, or the one it starts from."""
        return str(self.task["option_id"] or self.base)

    async def seen(self, c: Conn, epoch: int, sequence: int) -> None:
        await c.execute(
            "UPDATE app.agent_tasks SET seen_epoch = $2, seen_sequence = $3"
            " WHERE task_id = $1::uuid",
            self.who.task,
            epoch,
            sequence,
        )
        self.task |= {"seen_epoch": epoch, "seen_sequence": sequence}

    async def model(self, c: Conn, option: str) -> tuple[Model, int]:
        """The option as it stands, opened for reading only. The project's lock is held."""
        row = await option_row(c, self.who.project, option, lock=False)
        last = row["last_sequence"]
        kept = self.svc.models.get((self.who.account, self.who.project, option), last)
        if kept is None:
            kept = await fresh(c, self.svc.storage, self.who.project, option, last)
        return kept, last

    async def read(self, ask: Any, seen: bool = True) -> Any:
        """Asks the model the agent reads, and remembers the state it was in. Without `seen` it
        is the door that looks: a change made since the agent's own read is still noticed."""
        who = self.who
        async with (
            self.svc.models.lock(who.account, who.project),
            self.svc.db.tx(who.account, who.project) as c,
        ):
            model, last = await self.model(c, self.reads)
            answer = await ask(model)
            if seen:
                await self.seen(c, model.epoch, last)
        return answer

    async def own_option(self) -> str:
        """The task's own option, made at its first change from the option it starts from,
        which must still be as the agent read it."""
        if self.task["option_id"] is not None:
            return str(self.task["option_id"])
        who, base = self.who, self.base
        new = _made_from(who.task, "option")
        async with self.svc.db.tx(who.account, who.project) as c:
            made = await c.fetchval(
                "SELECT count(*) FROM app.options WHERE option_id = $1::uuid", new
            )
            head = (await option_row(c, who.project, base, lock=False))["last_sequence"]
        if not made:
            if self.task["seen_sequence"] is None:
                raise AgentError(409, STALE, "Read the model before you change it.")
            if self.task["seen_sequence"] != head:
                raise _moved()
            # Compared once more on the locked row, where the option is made.
            made_now = await make_option(
                self.svc,
                who.account,
                who.project,
                base,
                _option_name(self.task, self.run),
                new,
                head=head,
                also=self._take,
            )
            if made_now is None:
                raise _moved()
        async with (
            self.svc.models.lock(who.account, who.project),
            self.svc.db.tx(who.account, who.project) as c,
        ):
            if made:
                await self._take(c)
            self.task["option_id"] = new
            model, last = await self.model(c, new)
            if self.task["seen_sequence"] is None or last == 0:
                await self.seen(c, model.epoch, last)
        return new

    async def _take(self, c: Conn) -> None:
        """The option becomes the task's, in the transaction that makes it."""
        await self.going_on(c)
        await c.execute(
            "UPDATE app.agent_tasks SET option_id = $2::uuid WHERE task_id = $1::uuid",
            self.who.task,
            _made_from(self.who.task, "option"),
        )

    async def going_on(self, c: Conn) -> None:
        """An outside connection may be ended while its call is on the way: then nothing of the
        call is stored. The task's row is held, so the end comes before this or after."""
        if not self.who.outside:
            return
        state = await c.fetchval(
            "SELECT state FROM app.agent_tasks WHERE task_id = $1::uuid FOR NO KEY UPDATE",
            self.who.task,
        )
        if state != "running":
            raise AgentError(409, "agents.runtime.stopped", "This work has ended.")

    async def command(self, name: str, args: dict[str, Any], part: int = 0) -> dict[str, Any]:
        """One command on the task's option, made on the state the agent last read."""
        option = self.option = await self.own_option()
        place = (self.who.task, self.step, self.number, part)
        if name in tools.CREATES:
            args = {**args, "id": _made_from(*place, "id")}
        if name == "programme.set" and self.agent.id != OUTSIDE:
            now = await self.read(lambda m: m.ask("project"), seen=False)
            args = tools.keep_heights(args, now)
        command = {"name": name, "version": 2 if name in SECOND else 1, "args": args}
        base = {"epoch": self.task["seen_epoch"], "sequence": self.task["seen_sequence"]}
        try:
            answer = await make_change(
                self.svc,
                self.who.account,
                self.who.user,
                self.who.project,
                option,
                "apply",
                command,
                client=_made_from(*place, "change"),
                base=base,
                agent_run=self.who.task,
                also=self._trace,
            )
            entry = answer["entry"]
        except Invalid as error:
            if error.module == STALE:
                raise _moved() from None
            raise
        except ApiError as error:
            # Sent again after a restart: the change is stored, and its entry is the answer.
            if error.code != "already_stored" or error.details is None:
                raise
            entry = error.details["entry"]
        self.sequences.append(entry["sequence"])
        async with self.svc.db.tx(self.who.account, self.who.project) as c:
            await self.seen(c, entry["epoch"], entry["sequence"])
        return {
            "done": True,
            "sequence": entry["sequence"],
            **({"id": args["id"]} if name in tools.CREATES else {}),
        }

    async def _trace(self, c: Conn, answer: dict[str, Any]) -> None:
        """Writes the change's place in the history down with the call, in the change's own
        transaction, so no change is ever without its trace (R27)."""
        await self.going_on(c)
        await c.execute(
            "UPDATE app.agent_calls SET option_id = $4::uuid,"
            " sequences = array_append(sequences, $5::bigint)"
            " WHERE task_id = $1::uuid AND step = $2 AND call = $3",
            self.who.task,
            self.step,
            self.number,
            self.option,
            answer["entry"]["sequence"],
        )

    async def massing(self, candidate: int) -> dict[str, Any]:
        """Puts a candidate of the last proposal in the model, one command an element."""
        async with self.svc.db.tx(self.who.account, self.who.project) as c:
            stored = await c.fetchval(
                "SELECT result FROM app.agent_calls WHERE task_id = $1::uuid"
                " AND tool = 'massing.propose' AND state = 'done' AND (step, call) < ($2, $3)"
                " ORDER BY step DESC, call DESC LIMIT 1",
                self.who.task,
                self.step,
                self.number,
            )
        found = [] if stored is None else json.loads(stored)["candidates"]
        chosen = next((x for x in found if x["number"] == candidate), None)
        if chosen is None:
            raise AgentError(
                422,
                "agents.runtime.tool_refused",
                "There is no such candidate. Ask massing.propose first.",
            )
        made = [
            await self.command("block.add", {**element, "parent": "site"}, part)
            for part, element in enumerate(chosen["elements"])
        ]
        return {"done": True, "elements": [m["id"] for m in made]}

    async def from_brief(self, wanted: dict[str, Any]) -> dict[str, Any]:
        """Adds rows the person's own text asks for to the programme (B0.15 R21, R22)."""
        async with self.svc.db.tx(self.who.account, self.who.project) as c:
            before = await c.fetch(
                "SELECT result FROM app.agent_calls WHERE task_id = $1::uuid AND tool = $4"
                " AND state = 'done' AND (step, call) < ($2, $3)",
                self.who.task,
                self.step,
                self.number,
                tools.FROM_BRIEF,
            )
            # Sent again after a restart, its command may be stored already.
            stored = await c.fetchval(
                "SELECT cardinality(sequences) FROM app.agent_calls WHERE task_id = $1::uuid"
                " AND step = $2 AND call = $3",
                self.who.task,
                self.step,
                self.number,
            )
        used = [place for r in before for place in json.loads(r["result"])["taken"]]

        async def look(model: Model) -> Any:
            return await brief.propose(model.ask, self.run["request"], wanted, used, bool(stored))

        args, result = await self.read(look)
        if stored:
            return {"done": True, **result}
        return {**await self.command("programme.set", args), **result}

    async def abroad(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        """A call of a tool server's tool (B0.29 R11 to R13)."""
        who, place = self.who, (self.who.task, self.step, self.number)
        # What the first one did there, nobody here knows.
        lost = AgentError(503, "agents.servers.no_answer", "The answer was lost.")
        if self.sent:
            raise lost

        async def goes_out(c: Conn) -> None:
            state = await c.fetchrow(
                "SELECT r.stopping, r.state FROM app.agent_runs r WHERE r.run_id = $1::uuid",
                self.run["run_id"],
            )
            if state is None or state["stopping"] or state["state"] != "running":
                raise AgentError(409, "agents.runtime.stopped", "This run was stopped.")
            mine = await c.fetchval(
                "UPDATE app.agent_calls SET result = '{\"sent\": true}'"
                " WHERE task_id = $1::uuid AND step = $2 AND call = $3 AND result IS NULL"
                " RETURNING true",
                *place,
            )
            self.sent = True
            if not mine:
                # Another server process sent it a moment ago.
                raise lost

        return await servers.use(
            self.svc.db,
            self.svc.settings,
            who.account,
            who.project,
            self.agent,
            name,
            arguments,
            goes_out,
        )

    async def submission(self) -> dict[str, Any]:
        """The list Ready to submit of the option the agent reads (B0.9 R33): how long each part
        is, and as much of each as an agent can read."""
        who = self.who
        async with self.svc.db.tx(who.account, who.project) as c:
            row = await option_row(c, who.project, self.reads, lock=False)
            look = Look(
                c,
                self.svc.storage,
                self.svc.settings,
                who.account,
                who.project,
                str(row["option_id"]),
                last=int(row["last_sequence"]),
            )
            found = await ready(look, str(row["name"]), sources=False)
        parts = ("broken", "missing", "not_checked")
        counts = {p: len(found[p]) for p in parts}
        return {**found, "counts": counts, **{p: found[p][:LISTED] for p in parts}}

    async def own(self, c: Conn, name: str, args: dict[str, Any]) -> tuple[str, Any, str | None]:
        """A step of the work itself, in the transaction that writes the call down."""
        # The run's row first, then the task's, then the call's: as the end of a connection and the
        # deletion of a talk take them. In another order two of them could wait for each other, and
        # so could two that hold the run lightly here and need all of it for a round of tasks.
        await team.run_row(c, self.who.project, self.run["run_id"], lock=True)
        await self.going_on(c)
        # Another server may be at this same call: the one that comes second gives its answer.
        stored = await c.fetchrow(
            "SELECT state, result FROM app.agent_calls WHERE task_id = $1::uuid AND step = $2"
            " AND call = $3 FOR UPDATE",
            self.who.task,
            self.step,
            self.number,
        )
        if stored is not None and stored["state"] in ("done", "refused"):
            return stored["state"], json.loads(stored["result"]), None
        if name == "report.generate":
            option = self.option = self.reads
            job = await c.fetchval(
                "SELECT wait_job FROM app.agent_calls WHERE task_id = $1::uuid AND step = $2"
                " AND call = $3",
                self.who.task,
                self.step,
                self.number,
            )
            if job is None:
                author = await c.fetchval(
                    "SELECT coalesce(nullif(display_name, ''), email) FROM app.users"
                    " WHERE user_id = $1::uuid",
                    self.who.user,
                )
                job = (
                    await begin(
                        c, self.svc.settings, self.who.account, self.who.project, option, author
                    )
                )["id"]
                return "waiting", None, job
            state, result, job = await team.report_answer(c, job)
            if state == "done":
                head = (await option_row(c, self.who.project, option, lock=False))["last_sequence"]
                if result["sequence"] != head:
                    result["note"] = (
                        "The model has changed since this report. Ask again for a report of the"
                        " model as it is now."
                    )
            return state, result, job
        if name == "team.assign":
            for t in args["tasks"]:
                # Its title heads the card and names the option: no figure of its own (R7).
                if wrong := figures.not_asked(t["title"], t.get("asked") or {}):
                    raise AgentError(
                        422,
                        "agents.runtime.tool_refused",
                        f"The title says {wrong}, which is not among the figures asked for.",
                    )
            made = await team.assign(
                c, self.svc.settings, self.who.account, self.run, args["tasks"], ROUNDS, TASKS
            )
            return "done", {"tasks": made}, None
        if name == "team.propose_agent":
            agent = await profiles.write(
                c,
                self.svc.settings,
                self.who.account,
                self.who.project,
                self.who.user,
                args,
                enabled=False,
                made_by="agent",
            )
            return "done", {"agent": agent.id, "enabled": False}, None
        if name == "team.finish":
            await team.may_recommend(c, self.run["run_id"], args.get("recommended"))
        return "done", {"finished": True}, None


def _moved() -> AgentError:
    return AgentError(409, STALE, "The model changed. Read it again.")


def _option_name(task: dict[str, Any], run: dict[str, Any]) -> str:
    return f"{task['title']} ({run['run_id'][:4]}-{task['number']})"


async def use(
    svc: Services,
    who: AgentCaller,
    step: int | None,
    number: int,
    name: str,
    arguments: dict[str, Any],
) -> dict[str, Any]:
    """Carries out call `number` of `step`, or gives its stored answer: `{state: done | refused
    | waiting, result}`. Two calls of one task never run at once (D-151). Without a step, as from
    outside, the call is the task's next, or the one like it that still waits for its report."""
    lock = _locks.setdefault(who.task, asyncio.Lock())
    async with lock:
        call = Call(svc, who, step or 0, number)
        async with svc.db.tx(who.account, who.project) as c:
            await call.load(c)
            if step is None:
                step = call.step = await _next_step(c, who.task, name)
            stored = await c.fetchrow(
                "SELECT state, result, tool, sequences FROM app.agent_calls"
                " WHERE task_id = $1::uuid AND step = $2 AND call = $3",
                who.task,
                step,
                number,
            )
            if stored is not None and stored["state"] in ("done", "refused"):
                return {"state": stored["state"], "result": json.loads(stored["result"])}
            if stored is None and call.ended:
                # Nothing is added to the log of work that is over.
                return refused("agents.runtime.stopped", "This work has ended.")
            if stored is None and who.outside and step > call.agent.steps:
                # Nor of a connection past its limit.
                over = limit_reached(f"{call.agent.steps} calls of one connection")
                return refused(over.code, over.message)
            if stored is not None and stored["tool"].startswith(servers.PREFIX):
                # Written down just before it went out, by a server process that is gone.
                call.sent = stored["result"] is not None
            if stored is None:
                await c.execute(
                    "INSERT INTO app.agent_calls (account_id, project_id, task_id, step, call,"
                    " agent_id, tool, arguments, state) VALUES ($1::uuid, $2::uuid, $3::uuid, $4,"
                    " $5, $6, $7, $8::jsonb, 'running')",
                    who.account,
                    who.project,
                    who.task,
                    step,
                    number,
                    call.agent.id,
                    name,
                    json.dumps(arguments),
                )
        try:
            return await _carry_out(call, name, arguments)
        except CoreError as error:
            answer = refused(error.module or error.code, error.message)
        except Invalid as error:
            answer = refused(error.module or error.code, error.message)
        except ApiError as error:
            answer = refused(error.code, error.message)
            # Each row of a brief that was refused, with its reason, for the person to see.
            if name == tools.FROM_BRIEF and isinstance(error.details, dict):
                answer["result"]["refused"] = error.details.get("refused", [])
            if call.sent:
                said = f"{error.message[:300]} {WENT_OUT}"
                answer = refused(error.code, said)
                answer["result"]["sent"] = True
        async with svc.db.tx(who.account, who.project) as c:
            await _write_down(c, call, answer)
        return answer


async def _next_step(c: Conn, task: str, name: str) -> int:
    # The task's row is held, so two server processes never give out one number.
    await c.fetchval("SELECT 1 FROM app.agent_tasks WHERE task_id = $1::uuid FOR UPDATE", task)
    waits = await c.fetchval(
        "SELECT max(step) FROM app.agent_calls WHERE task_id = $1::uuid AND tool = $2"
        " AND state = 'waiting'",
        task,
        name,
    )
    if waits is not None:
        return int(waits)
    last = await c.fetchval(
        "SELECT coalesce(max(step), 0) FROM app.agent_calls WHERE task_id = $1::uuid", task
    )
    return int(last) + 1


async def use_outside(
    svc: Services, who: AgentCaller, name: str, arguments: dict[str, Any]
) -> dict[str, Any]:
    """A call of an outside assistant. The AI may have been switched off while it was at work:
    then the answer stays here (B0.29 R14)."""
    answer = await _use_outside(svc, who, name, arguments)
    try:
        async with svc.db.tx(who.account, who.project) as c:
            await refuse_off(c)
    except AgentError as error:
        # Told of the switch alone, the assistant would make a change that was made once more.
        done = answer["state"] == "done"
        return refused(error.code, f"{error.message} {CARRIED_OUT}" if done else error.message)
    return answer


async def _use_outside(
    svc: Services, who: AgentCaller, name: str, arguments: dict[str, Any]
) -> dict[str, Any]:
    """It has no worker that comes back when a report is ready,
    so it is waited for here, and if it takes long the assistant is told to ask again."""
    if (wrong := _unfit(name, arguments)) is not None:
        return refused("agents.runtime.tool_refused", wrong)
    answer = await use(svc, who, None, 1, name[:100], arguments)
    for _ in range(REPORT_WAIT):
        if answer["state"] != "waiting":
            return answer
        await asyncio.sleep(1)
        answer = await use(svc, who, None, 1, name[:100], arguments)
    if answer["state"] != "waiting":
        return answer
    return {
        "state": "waiting",
        "result": {"ready": False, "message": f"Not ready yet. Call {name} again to see it."},
    }


def _unfit(name: str, arguments: dict[str, Any]) -> str | None:
    """What the database cannot store, or should not: said here, before anything is written."""
    try:
        text = json.dumps([name, arguments], allow_nan=False, ensure_ascii=False)
        text.encode()
    except ValueError:
        return "The call holds a number or a character that is not valid."
    if "\\u0000" in text:
        return "The call holds a character that is not valid."
    if len(text) > MOST_SENT:
        return "The call is too long. Send less at once."
    return None


def without_words(value: Any) -> Any:
    """What the core answers, without the words of a person's answer to a question of the bye-law:
    the form says that they are sent to no one (B0.27 R12). The figure stays, marked as theirs."""
    if isinstance(value, list):
        return [without_words(v) for v in value]
    if not isinstance(value, dict):
        return value
    out = {k: without_words(v) for k, v in value.items()}
    if isinstance(mark := out.get("by_answer"), dict):
        out["by_answer"] = _figures_only(mark)
    if isinstance(given := out.get("rule_answers"), list):
        out["rule_answers"] = [_figures_only(a) for a in given]
    if out.get("name") == "rules.answer" and isinstance(args := out.get("args"), dict):
        out["args"] = _figures_only(args)
    return out


def _figures_only(answer: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in answer.items() if k in ("question", "reading", "figures")}


async def _carry_out(call: Call, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    if call.run["stopping"] or call.run["state"] != "running":
        raise AgentError(409, "agents.runtime.stopped", "This run was stopped.")
    if call.task["state"] not in ("running", "waiting"):
        raise AgentError(409, "agents.runtime.stopped", "This task has ended.")
    if name.startswith(servers.PREFIX):
        answer = {"state": "done", "result": await call.abroad(name, arguments)}
        async with call.svc.db.tx(call.who.account, call.who.project) as c:
            await _write_down(c, call, answer)
        return answer
    tool = {t.name: t for t in call.agent.offered()}.get(name)
    if tool is None:
        raise AgentError(403, "agents.runtime.tool_not_allowed", "You do not have that tool.")
    wrong = tools.fault(
        tool.parameters, arguments, deep=tool.kind == tools.TEAM_OWN or name in tools.NARROW
    )
    if wrong is not None:
        raise AgentError(422, "agents.runtime.tool_refused", f"{name}: {wrong}.")
    who = call.who
    if call.agent.id != OUTSIDE and tools.gives_height(name, arguments):
        said = "give rows with their field names, and no height: a person gives it, and it is kept"
        raise AgentError(422, "agents.runtime.tool_refused", f"{name}: {said}.")
    # The rows read from a brief are held against its own words.
    if call.agent.id != OUTSIDE and name != tools.FROM_BRIEF:
        judged = checks.verdict_in_a_name(arguments)
        if judged and name == "programme.set":
            # The whole programme is sent again: the names a person gave stay.
            now = await call.read(lambda m: m.ask("project"), seen=False)
            judged = checks.verdict_in_a_name(arguments, tools.row_names(now))
        if judged:
            why = f'"{judged}" in a name or a title judges the design as only the authority can'
            raise AgentError(422, "agents.runtime.tool_refused", f"{name}: {why}.")
    if tool.kind == tools.COMMAND:
        result: Any = await call.command(name, arguments)
    elif tool.kind == tools.QUESTION:
        result = await call.read(lambda m: m.ask(name, arguments or None))
    elif name == "massing.apply":
        result = await call.massing(arguments["candidate"])
    elif name == tools.FROM_BRIEF:
        result = await call.from_brief(arguments)
    elif name == "option.check":
        result = await call.read(checks.verify)
    elif name == "submission.check":
        result = await call.submission()
    else:
        async with call.svc.db.tx(who.account, who.project) as c:
            state, result, job = await call.own(c, name, arguments)
            answer = {"state": state, "result": result}
            await _write_down(c, call, answer, job)
        if job is not None or name == "team.assign":
            await call.svc.waker.wake()
        return answer
    result = without_words(result)
    if len(json.dumps(result)) > TOO_LONG:
        raise AgentError(
            422, "agents.runtime.tool_refused", f"{name}: the answer is too long. Ask for less."
        )
    answer = {"state": "done", "result": result}
    async with call.svc.db.tx(who.account, who.project) as c:
        await _write_down(c, call, answer)
    return answer


async def _write_down(c: Conn, call: Call, answer: dict[str, Any], job: str | None = None) -> None:
    kept = await talks.told(c, call.run["run_id"])
    await c.execute(
        "UPDATE app.agent_calls SET state = $4, result = $5::jsonb,"
        # What an earlier attempt stored keeps its trace, whatever became of this one (R27).
        " option_id = coalesce($6::uuid, option_id), sequences = CASE WHEN"
        " cardinality($7::bigint[]) < cardinality(sequences) THEN sequences ELSE $7::bigint[] END,"
        " wait_job = coalesce($8::uuid, wait_job),"
        " done_at = CASE WHEN $4 = 'waiting' THEN NULL ELSE now() END"
        " WHERE task_id = $1::uuid AND step = $2 AND call = $3",
        call.who.task,
        call.step,
        call.number,
        answer["state"],
        json.dumps(answer["result"] if kept else talks.bare(answer["result"])),
        call.option,
        call.sequences,
        job,
    )


async def offered(svc: Services, who: AgentCaller) -> list[dict[str, Any]]:
    """The tools of the task's agent."""
    call = Call(svc, who, 1, 1)
    async with svc.db.tx(who.account, who.project) as c:
        await call.load(c)
    if call.ended:
        raise AgentError(409, "agents.runtime.stopped", "This work has ended.")
    return [t.shown() for t in call.agent.offered()]


__all__ = ["limit_reached", "not_found", "offered", "use", "use_outside"]
