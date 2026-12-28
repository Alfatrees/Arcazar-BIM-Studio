"""Runs, tasks and rounds (B0.7, `agents.runtime`; R4, R6, R28, D-166): what may follow what.
Everything here is rows in the database, changed under a lock on the run, so two tasks that end
together are counted one after the other, and nothing depends on a process staying alive."""

import hashlib
import json
import uuid
from dataclasses import replace
from typing import TYPE_CHECKING, Any

from api.agents import ROUNDS, RUNS, TASKS, AgentError, checks, limit_reached, not_found, profiles
from api.agents import tools as toolbox
from api.agents.profiles import Agent
from api.config import Settings
from api.core import CoreError
from api.db import Conn
from api.history.store import option_row
from api.jobs.queue import enqueue
from api.register import fresh

if TYPE_CHECKING:
    from api.web import Services

OPEN = ("running", "waiting")
SUPERVISOR = "supervisor"


async def run_row(c: Conn, project: str, run: str, lock: bool = False) -> dict[str, Any]:
    row = await c.fetchrow(
        "SELECT * FROM app.agent_runs WHERE project_id = $1::uuid AND run_id = $2::uuid"
        " AND forgotten_at IS NULL" + (" FOR UPDATE" if lock else ""),
        project,
        run,
    )
    if row is None:
        raise not_found()
    return row


async def task_and_run(c: Conn, task: str) -> tuple[dict[str, Any], dict[str, Any]]:
    row = await c.fetchrow("SELECT * FROM app.agent_tasks WHERE task_id = $1::uuid", task)
    if row is None:
        raise not_found()
    return row, await run_row(c, row["project_id"], row["run_id"])


async def tasks_of(c: Conn, run: str) -> list[dict[str, Any]]:
    return await c.fetch(
        "SELECT * FROM app.agent_tasks WHERE run_id = $1::uuid ORDER BY number", run
    )


def _after(task: dict[str, Any]) -> int | None:
    """The number of the task this one follows."""
    found: int | None = json.loads(task["request"]).get("after")
    return found


async def chain(c: Conn, task: dict[str, Any]) -> set[int]:
    """The numbers of a task and of those it follows, whose work its option holds."""
    tasks = {t["number"]: t for t in await tasks_of(c, task["run_id"])}
    found, number = {task["number"]}, _after(task)
    while number is not None:
        found.add(number)
        number = _after(tasks[number])
    return found


async def base_of(c: Conn, task: dict[str, Any], run: dict[str, Any]) -> str:
    """The option a task starts from: what the task it follows made, or read when it made
    nothing; else the option the run started from."""
    before = {t["number"]: t for t in await tasks_of(c, run["run_id"])}
    number = _after(task)
    while number is not None:
        if before[number]["option_id"] is not None:
            return str(before[number]["option_id"])
        number = _after(before[number])
    return str(run["base_option"])


async def queue_step(
    c: Conn, account: str, project: str, task: str, attempt: int = 1, told: str | None = None
) -> None:
    """The task's next step, and the job that takes it."""
    step = await c.fetchval(
        "INSERT INTO app.agent_steps (account_id, project_id, task_id, step, attempt, state, told)"
        " SELECT $1::uuid, $2::uuid, $3::uuid, coalesce(max(step), 0) + 1, $4, 'asked', $5"
        " FROM app.agent_steps WHERE task_id = $3::uuid RETURNING step",
        account,
        project,
        task,
        attempt,
        told,
    )
    await enqueue(c, account, project, "agent.step", {"task": task, "step": step})


async def add_task(
    c: Conn,
    account: str,
    project: str,
    run: str,
    number: int,
    round_: int,
    agent: Agent,
    title: str,
    request: dict[str, Any],
    state: str = "running",
) -> str:
    task = uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.agent_tasks (account_id, project_id, task_id, run_id, number, round,"
        " role, agent_id, agent_version, profile, title, request, state) VALUES ($1::uuid,"
        " $2::uuid, $3::uuid, $4::uuid, $5, $6, $7, $8, $9, $10::jsonb, $11, $12::jsonb, $13)",
        account,
        project,
        task,
        run,
        number,
        round_,
        agent.role,
        agent.id,
        agent.version,
        json.dumps(agent.stored()),
        title,
        json.dumps(request),
        state,
    )
    return task


async def start(
    c: Conn,
    settings: Settings,
    account: str,
    project: str,
    person: str,
    request: str,
    tasks: list[dict[str, Any]],
    trial: Agent | None = None,
) -> str:
    """Starts a run. Tasks chosen by the person need no plan of the supervisor, and a single
    one needs no supervisor at all: there is nothing to compare it with. `trial`: an agent with
    changes that are not saved, which works in this run in place of the saved one (B0.27 R10)."""
    base = await option_row(c, project, None, lock=False)
    run = uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.agent_runs (account_id, project_id, run_id, person, request, base_option,"
        " base_sequence, source, state, trial) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,"
        " $6::uuid, $7, 'panel', 'running', $8)",
        account,
        project,
        run,
        person,
        request,
        base["option_id"],
        base["last_sequence"],
        None if trial is None else trial.id,
    )
    if len(tasks) != 1:
        team = await profiles.team(c, settings, project)
        if trial is not None:
            team[trial.id] = trial
        supervisor = next((a for a in team.values() if a.role == profiles.SUPERVISOR), None)
        if supervisor is None:
            raise profiles.unknown(SUPERVISOR)
        if tasks:
            # The person has chosen the tasks: it only compares them (D-168 item 2).
            supervisor = replace(supervisor, without="team.assign")
        workers = [
            {"id": a.id, "name": a.name, "does": a.purpose}
            for a in team.values()
            if a.role == profiles.WORKER and a.enabled
        ]
        asked = {"text": request, "workers": workers}
        title = "Plan and recommend"
        state = "waiting" if tasks else "running"
        lead = await add_task(c, account, project, run, 0, 0, supervisor, title, asked, state)
        if not tasks:
            await queue_step(c, account, project, lead)
    if tasks:
        await assign(c, settings, account, await run_row(c, project, run), tasks, trial=trial)
    return run


def trial_tasks(agent: Agent, request: str) -> list[dict[str, Any]]:
    """What a run that tries `agent` begins with: one task for a worker; none for the
    supervisor, which plans the run itself."""
    if agent.role == profiles.SUPERVISOR:
        return []
    # A reader of briefs is sent the person's own text beside its task.
    text = "Read the brief." if toolbox.FROM_BRIEF in agent.tools else request
    return [{"agent": agent.id, "title": f"Trial of {agent.name}", "text": text}]


async def assign(
    c: Conn,
    settings: Settings,
    account: str,
    run: dict[str, Any],
    wanted: list[dict[str, Any]],
    rounds: int = ROUNDS,
    most: int = TASKS,
    trial: Agent | None = None,
) -> list[dict[str, Any]]:
    """A round of tasks, each begun at once or when the task it follows is done. Refused past the
    run's limits."""
    project = run["project_id"]
    run = await run_row(c, project, run["run_id"], lock=True)
    if run["round"] >= rounds:
        raise limit_reached(f"{rounds} rounds of tasks in one run")
    states = {t["number"]: t["state"] for t in await tasks_of(c, run["run_id"]) if t["number"]}
    last = len(states)
    if last + len(wanted) > most:
        raise limit_reached(f"{most} tasks in one run")
    for number, t in enumerate(wanted, last + 1):
        after = t.get("after")
        if after is not None and (after >= number or states.get(after, "done") != "done"):
            raise AgentError(
                422,
                "agents.runtime.tool_refused",
                f"Task {number} cannot follow task {after}: name an earlier task that is not"
                " failed.",
            )
    agents = [
        trial
        if trial is not None and t["agent"] == trial.id
        else await profiles.worker(c, settings, project, t["agent"])
        for t in wanted
    ]
    await c.execute(
        "UPDATE app.agent_runs SET round = round + 1 WHERE run_id = $1::uuid", run["run_id"]
    )
    made = []
    for number, (t, agent) in enumerate(zip(wanted, agents, strict=True), last + 1):
        after = t.get("after")
        request = {"text": t["text"], "asked": t.get("asked") or {}, "after": after}
        waits = after is not None and after not in states
        task = await add_task(
            c,
            account,
            project,
            run["run_id"],
            number,
            run["round"] + 1,
            agent,
            t["title"],
            request,
            "waiting" if waits else "running",
        )
        if not waits:
            await queue_step(c, account, project, task)
        made.append({"number": number, "agent": agent.id, "title": t["title"]})
    return made


async def may_recommend(c: Conn, run: str, number: int | None) -> None:
    if number is None:
        return
    state = await c.fetchval(
        "SELECT state FROM app.agent_tasks WHERE run_id = $1::uuid AND number = $2 AND number > 0",
        run,
        number,
    )
    if state != "done":
        raise AgentError(
            422, "agents.runtime.tool_refused", f"Task {number} has no finished result."
        )


async def report_answer(c: Conn, job: str) -> tuple[str, Any, str | None]:
    """What the report's job has come to, for the agent that asked for it."""
    from api.reports import failure

    row = await c.fetchrow(
        "SELECT j.state, j.error, r.sequence, r.state_hash FROM app.jobs j"
        " LEFT JOIN app.reports r ON r.report_id = j.job_id WHERE j.job_id = $1::uuid",
        job,
    )
    assert row is not None
    if row["state"] in ("queued", "running"):
        return "waiting", None, job
    if row["state"] == "failed" or row["sequence"] is None:
        error = failure(row["error"])
        raise AgentError(422, error["code"], error["message"])
    return "done", {"report": job, "sequence": row["sequence"]}, job


def fingerprint(result: dict[str, Any] | None) -> str | None:
    """The fingerprint of a task's result, the same however the database writes it back."""
    if result is None:
        return None
    text = json.dumps(result, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(text.encode()).hexdigest()


async def end_task(
    c: Conn,
    task: dict[str, Any],
    state: str,
    result: dict[str, Any] | None = None,
    code: str | None = None,
    message: str | None = None,
    state_hash: str | None = None,
) -> None:
    """Ends a task and lets the run go on. `state_hash`: the fingerprint of the option it made or
    read, stored beside that of its result (B0.9 R37)."""
    await run_row(c, task["project_id"], task["run_id"], lock=True)
    ended = await c.fetchval(
        "UPDATE app.agent_tasks SET state = $2, result = $3::jsonb, error_code = $4,"
        " error_message = $5, state_hash = $6, result_hash = $7, finished_at = now()"
        " WHERE task_id = $1::uuid"
        " AND state IN ('running', 'waiting') RETURNING 1",
        task["task_id"],
        state,
        None if result is None else json.dumps(result),
        code,
        message,
        state_hash,
        fingerprint(result),
    )
    if ended:
        # A late step of a task that has ended says nothing to those that follow it.
        await _followers(c, task, state)
    await settle(c, task["project_id"], task["run_id"])


async def _followers(c: Conn, task: dict[str, Any], state: str) -> None:
    """The tasks that wait for this one begin; when it was not done, they end with it."""
    for t in await tasks_of(c, task["run_id"]):
        if t["state"] != "waiting" or _after(t) != task["number"]:
            continue
        if state == "done":
            await c.execute(
                "UPDATE app.agent_tasks SET state = 'running' WHERE task_id = $1::uuid",
                t["task_id"],
            )
            await queue_step(c, t["account_id"], t["project_id"], t["task_id"])
        elif state == "stopped":
            await end_task(c, t, "stopped", {"changes": []})
        else:
            why = f"It was to follow task {task['number']}, which was not finished."
            await end_task(c, t, "failed", {"changes": []}, "agents.runtime.not_begun", why)


async def supervisor_waits(c: Conn, task: dict[str, Any]) -> None:
    """The supervisor has given out tasks: it waits until all have ended, which may be now."""
    await run_row(c, task["project_id"], task["run_id"], lock=True)
    await c.execute(
        "UPDATE app.agent_tasks SET state = 'waiting' WHERE task_id = $1::uuid", task["task_id"]
    )
    await settle(c, task["project_id"], task["run_id"])


async def settle(c: Conn, project: str, run_id: str) -> None:
    """What follows when a task has ended: nothing while others work; then the supervisor reads
    the reports; then the run is closed. The run is locked by the caller."""
    run = await run_row(c, project, run_id, lock=True)
    tasks = await tasks_of(c, run_id)
    if run["state"] != "running" or any(t["number"] and t["state"] in OPEN for t in tasks):
        return
    lead = next((t for t in tasks if t["number"] == 0), None)
    if lead is not None and lead["state"] == "running":
        return
    if run["stopping"]:
        await c.execute(
            "UPDATE app.agent_tasks SET state = 'stopped', finished_at = now()"
            " WHERE run_id = $1::uuid AND state IN ('running', 'waiting')",
            run_id,
        )
        await c.execute(
            "UPDATE app.agent_runs SET state = 'stopped', finished_at = now()"
            " WHERE run_id = $1::uuid",
            run_id,
        )
    elif lead is not None and lead["state"] == "waiting":
        await c.execute(
            "UPDATE app.agent_tasks SET state = 'running' WHERE task_id = $1::uuid",
            lead["task_id"],
        )
        await queue_step(c, run["account_id"], project, lead["task_id"], told=reports(tasks))
    else:
        await enqueue(c, run["account_id"], project, "agent.close", {"run": run_id})


def reports(tasks: list[dict[str, Any]]) -> str:
    """The tasks' reports, as the supervisor is given them."""
    lines = []
    for t in tasks:
        if t["number"] == 0:
            continue
        result = json.loads(t["result"]) if t["result"] else {}
        lines.append(
            json.dumps(
                {
                    "task": t["number"],
                    "round": t["round"],
                    "agent": t["agent_id"],
                    "title": t["title"],
                    "state": t["state"],
                    "stopped_because": t["error_message"],
                    "summary": result.get("summary"),
                    "explanation": result.get("explanation"),
                    "passed": result.get("passed"),
                    "findings": result.get("findings"),
                    "not_checked": result.get("unchecked"),
                    "notes": result.get("notes"),
                    "odd": result.get("odd"),
                    "figures": result.get("figures"),
                }
            )
        )
    return "The tasks have ended. Their reports, one a line:\n" + "\n".join(lines)


async def stop(c: Conn, project: str, run: str) -> None:
    row = await run_row(c, project, run, lock=True)
    if row["state"] != "running":
        raise not_waiting("This run is not working")
    await c.execute("UPDATE app.agent_runs SET stopping = true WHERE run_id = $1::uuid", run)
    await settle(c, project, run)


async def stop_all(c: Conn, project: str) -> int:
    """Asks every run of the project's agents to stop; how many. What an outside assistant does
    asks no model of ours and is ended by its connection. The runs are locked as they are read: one
    that ends at this moment is no longer among them."""
    runs = await c.fetch(
        "SELECT run_id::text AS id FROM app.agent_runs WHERE state = 'running'"
        " AND source <> 'outside' ORDER BY created_at FOR UPDATE"
    )
    for r in runs:
        await stop(c, project, r["id"])
    return len(runs)


def incomplete(task: dict[str, Any]) -> bool:
    """A task that stopped early and whose work so far is offered all the same."""
    return bool(task["result"]) and json.loads(task["result"]).get("incomplete") is True


def not_waiting(why: str = "There is nothing to keep or discard in this run") -> AgentError:
    return AgentError(409, "agents.runtime.not_waiting", f"{why}.")


async def discard(c: Conn, project: str, run: str, confirmed: bool) -> None:
    """Asked to confirm when a person worked on an option of the run: after a Keep and a way back
    only the run still leads to that work."""
    row = await run_row(c, project, run, lock=True)
    if row["state"] != "waiting":
        raise not_waiting()
    mine = await c.fetch(
        "SELECT t.title FROM app.agent_tasks t WHERE t.run_id = $1::uuid AND EXISTS (SELECT 1"
        " FROM app.commands m WHERE m.option_id = t.option_id AND m.author_agent_run IS NULL)"
        " ORDER BY t.number",
        run,
    )
    if mine and not confirmed:
        reasons = [
            f"You changed “{r['title']}” yourself. Discarded, it cannot be opened again"
            for r in mine
        ]
        raise AgentError(
            409,
            "agents.runtime.confirm_needed",
            "Look at this before you discard it: " + "; ".join(reasons) + ".",
            {"reasons": reasons},
        )
    await c.execute(
        "UPDATE app.agent_runs SET state = 'discarded', finished_at = now()"
        " WHERE run_id = $1::uuid",
        run,
    )


async def only_rows(c: Conn, task: dict[str, Any], last: int) -> bool:
    """Whether an option, at its change `last`, holds nothing but what this task read from a brief:
    then no bye-law has anything to say of it (B0.15 R23). A person may have drawn in it, also
    while the agent was at work."""
    if not toolbox.only_brief(json.loads(task["profile"])["tools"]):
        return False
    run = await run_row(c, task["project_id"], task["run_id"])
    if await base_of(c, task, run) != str(run["base_option"]):
        return False  # It stands on what another task made.
    own = await c.fetchval(
        "SELECT count(DISTINCT s) FROM app.agent_calls, unnest(sequences) AS s"
        " WHERE task_id = $1::uuid AND option_id = $2::uuid AND tool = $3",
        task["task_id"],
        task["option_id"],
        toolbox.FROM_BRIEF,
    )
    return bool(own == last)


async def keep(
    svc: Services, account: str, project: str, run: str, number: int | None, confirmed: bool
) -> str:
    """Makes a task's option the current one: a person's act (R6). Asked to confirm when the
    option breaks a rule as it stands now, a rule could not be checked, or the project went on while the agents worked."""
    async with svc.models.lock(account, project), svc.db.tx(account, project) as c:
        row = await run_row(c, project, run, lock=True)
        if row["state"] != "waiting":
            raise not_waiting()
        tasks = await tasks_of(c, run)
        task = next(
            (
                t
                for t in tasks
                if t["option_id"] is not None
                and (t["state"] == "done" or incomplete(t))
                and (t["number"] == number if number else t["task_id"] == row["recommended"])
            ),
            None,
        )
        if task is None:
            raise not_waiting("Choose a finished task with an option of its own")
        option = await option_row(c, project, task["option_id"], lock=True)
        last = option["last_sequence"]
        if await only_rows(c, task, last):
            verdict = checks.NO_RULES
        else:
            # Somebody went on from what was read of the brief: it is judged as it stands now.
            model = await fresh(c, svc.storage, project, option["option_id"], last)
            verdict = await checks.verify(model)
        now = await option_row(c, project, None, lock=False)
        reasons = []
        if incomplete(task):
            reasons.append(f"This work is not finished. {task['error_message'].rstrip('.')}")
        reasons += [
            f"{f['text']}: {f['reason']}" if f.get("reason") else f["text"]
            for f in verdict["findings"]
        ]
        reasons += [f"Not checked. {u.rstrip('.')}" for u in verdict["unchecked"]]
        reasons += verdict["odd"]
        result = json.loads(row["result"]) if row["result"] else {}
        reasons += result.get("not_looked_at", [])
        if (now["option_id"], now["last_sequence"]) != (row["base_option"], row["base_sequence"]):
            reasons.append("The current option has changed since the agents started from it")
            # Each option keeps its own answers (D-201), so a newer one could be left behind.
            answers = []
            for o in (now, option):
                m = await fresh(c, svc.storage, project, o["option_id"], o["last_sequence"])
                answers.append((await m.project_info()).get("rule_answers", []))
            reasons += [
                f"Your answer to a question of the bye-law is not in it: “{a['answer']}”"
                for a in answers[0]
                if a not in answers[1]
            ]
        if reasons and not confirmed:
            raise AgentError(
                409,
                "agents.runtime.confirm_needed",
                "Look at this before you keep it: " + "; ".join(reasons) + ".",
                {"reasons": reasons},
            )
        await c.execute(
            "UPDATE app.projects SET current_option = $2::uuid WHERE project_id = $1::uuid",
            project,
            option["option_id"],
        )
        # What stood before, so that the Keep can be taken back.
        result["before"] = {"option": now["option_id"], "recommended": row["recommended"]}
        await c.execute(
            "UPDATE app.agent_runs SET state = 'kept', recommended = $2::uuid, finished_at = now(),"
            " result = $3::jsonb WHERE run_id = $1::uuid",
            run,
            task["task_id"],
            json.dumps(result),
        )
    return str(option["option_id"])


async def may_go_back(c: Conn, project: str, run: dict[str, Any]) -> str | None:
    """The option that was current before a Keep, while what was kept is still the current one."""
    if run["state"] != "kept":
        return None
    kept = await c.fetchval(
        "SELECT 1 FROM app.projects p JOIN app.agent_tasks t ON t.task_id = $2::uuid"
        " WHERE p.project_id = $1::uuid AND p.current_option = t.option_id",
        project,
        run["recommended"],
    )
    if kept is None:
        return None
    # A run kept before this was written down goes back to where its agents started.
    before = (json.loads(run["result"]) if run["result"] else {}).get("before")
    return str(before["option"] if before else run["base_option"])


async def back(svc: Services, account: str, project: str, run: str) -> str:
    """Takes a Keep back: the option from before is the current one again, and the agents'
    options wait to be kept as they did. Nothing is lost either way (R6)."""
    async with svc.models.lock(account, project), svc.db.tx(account, project) as c:
        row = await run_row(c, project, run, lock=True)
        option = await may_go_back(c, project, row)
        if option is None:
            raise not_waiting("There is no earlier option to go back to")
        await c.execute(
            "UPDATE app.projects SET current_option = $2::uuid WHERE project_id = $1::uuid",
            project,
            option,
        )
        before = (json.loads(row["result"]) if row["result"] else {}).get("before")
        await c.execute(
            "UPDATE app.agent_runs SET state = 'waiting', finished_at = NULL,"
            " recommended = $2::uuid WHERE run_id = $1::uuid",
            run,
            before["recommended"] if before else row["recommended"],
        )
    return option


async def ready(
    svc: Services,
    c: Conn,
    account: str,
    project: str,
    tasks: list[dict[str, Any]],
    trial: Agent | None = None,
) -> None:
    """Refuses a run that cannot come to anything, before it is made and any model is asked: the
    core says what is missing. An agent a person added may have work that needs none of it."""
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 12))", account)
    await c.set_context(account, None)
    projects = await c.fetch("SELECT project_id FROM app.projects")
    working = 0
    for p in projects:
        # A run is visible only from its own project.
        await c.set_context(account, str(p["project_id"]))
        working += await c.fetchval(
            "SELECT count(*) FROM app.agent_runs WHERE state = 'running' AND source = 'panel'"
        )
    await c.set_context(account, project)
    if working >= RUNS:
        raise AgentError(
            409,
            "agents.runtime.busy",
            f"{RUNS} pieces of work are under way in your projects. Wait for one, or stop one.",
        )
    agents = await profiles.team(c, svc.settings, project)
    if trial is not None:
        agents[trial.id] = trial
    chosen = [agents[t["agent"]] for t in tasks if t["agent"] in agents]
    places = any("massing.propose" in a.tools for a in chosen)
    # Reading a brief needs none of it either (B0.15 R23).
    if (
        tasks
        and not places
        and not any(a.built_in and not toolbox.only_brief(a.tools) for a in chosen)
    ):
        return
    base = await option_row(c, project, None, lock=False)
    model = await fresh(c, svc.storage, project, base["option_id"], base["last_sequence"])
    try:
        # The buildable shape needs the plot, the bye-law and the front.
        await model.ask("rules.envelope")
    except CoreError as error:
        needed = (
            *checks.NOT_YET,
            *((checks.NO_FRONT, checks.NO_REAR) if places or not tasks else ()),
        )
        if places or error.module in needed:
            raise not_ready(error.message, error.module) from None
    if places and (await model.ask("massing.met", {}))["elements"]:
        raise not_ready(
            "The site already has elements. Delete them first: this work needs an empty site."
        )


def not_ready(why: str, module: str | None = None) -> AgentError:
    """`module`: the core's own code of what is missing, so that a screen can lead to it."""
    return AgentError(
        409, "agents.runtime.not_ready", why, None if module is None else {"module": module}
    )
