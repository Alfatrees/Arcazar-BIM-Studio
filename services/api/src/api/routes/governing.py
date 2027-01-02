"""The routes of the governing bye-law (B0.20 module B): what governs a project, and a person's
choice of its authority and use, written to its history. Served by `server.projects`, which owns
the history; the choice itself is worked out by `server.library`."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api import governing, library, register
from api.errors import identity
from api.history.store import append, open_model, saved_and_after
from api.routes import Signed, services
from api.rows import option_row
from api.rule_sheets import problem

router = APIRouter()


class ChoiceBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # The authority a person confirmed, and the building's use as the sheets name it.
    authority: str = Field(min_length=1, max_length=200, pattern=r"\S")
    use: str = Field(min_length=1, max_length=200)
    # For a development authority the database does not list: the person says it is one, and
    # which state it is in when the pin lies near more than one.
    unlisted: bool = False
    state: str | None = Field(None, max_length=200)
    # The newer version whose changes the person has seen and approves.
    version: str | None = Field(None, min_length=1, max_length=100)
    # The sequence of the project the person was looking at: a later change is looked at first.
    sequence: int | None = Field(None, ge=0)
    # The person accepts that values confirmed or corrected for the former use are dropped.
    drop_confirmed: bool = False
    # The person asks for the shipped sheet in place of one of their own for the same use.
    replace_own: bool = False
    option: str | None = None


@router.get("/projects/{project}/governing")
async def governs(
    request: Request, account: Signed, project: str, option: str | None = None
) -> dict[str, Any]:
    """The states the pin may lie in with their authorities and uses, the authority proposed,
    the bye-law governing now, and a newer version with what it would change."""
    project = identity(project)
    named = None if option is None else identity(option, "option")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, named, lock=False)
        _, state, entries = await saved_and_after(
            c, svc.storage, row["option_id"], row["last_sequence"]
        )
        model = await library.open_pinned(c, svc.storage, project, row["option_id"], state, entries)
        seen = await governing.answer(c, svc.settings, model)
        return {"option": row["option_id"], "sequence": row["last_sequence"], **seen}


@router.post("/projects/{project}/governing")
async def choose(
    request: Request, account: Signed, project: str, body: ChoiceBody
) -> dict[str, Any]:
    """Records a person's choice of authority and use, or their approval of a newer version, as
    one command in their name."""
    project = identity(project)
    named = None if body.option is None else identity(body.option, "option")
    svc = services(request)
    async with svc.models.lock(account.account, project):
        async with svc.db.tx(account.account, project) as c:
            row = await option_row(c, project, named, lock=True)
            option = row["option_id"]
            model, _ = await open_model(
                c, svc.storage, account.account, project, option, row["last_sequence"]
            )
            if body.sequence is not None and body.sequence != row["last_sequence"]:
                raise problem(
                    409, governing.VERSION_MOVED, "The project has changed since. Look again."
                )
            if body.version is not None:
                command = await governing.approval(c, svc.settings, model, body.use, body.version)
            else:
                command = await governing.command(
                    c,
                    svc.settings,
                    model,
                    authority=body.authority,
                    use=body.use,
                    state=body.state,
                    unlisted=body.unlisted,
                    drop_confirmed=body.drop_confirmed,
                    replace_own=body.replace_own,
                )
            answer, model = await append(
                c,
                svc.storage,
                svc.models,
                account.account,
                project,
                option,
                account.user,
                "apply",
                command,
            )
            await register.write(c, svc.settings, account.account, option, answer, model)
        svc.models.put((account.account, project, option), model, answer["sequence"])
    answer.pop("rows")
    answer.pop("removed")
    return {"option": option, **answer}
