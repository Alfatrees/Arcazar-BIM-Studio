"""The addresses of the desktop edition alone (B1.22): signing in the one person of this computer,
and their name. `api.web` offers them only when it is given `ThisComputer`."""

import asyncio
from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api.auth.this_computer import ThisComputer
from api.routes import Signed, services

router = APIRouter()


class Code(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(max_length=200)
    name: str | None = Field(default=None, max_length=200)


class Person(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(max_length=200)


def _here(request: Request) -> ThisComputer:
    found = services(request).this_computer
    assert found is not None
    return found


@router.post("/desktop/session")
async def session(request: Request, body: Code) -> dict[str, Any]:
    here = _here(request)
    return {"token": here.token(body.code, body.name), "name": here.name}


@router.get("/desktop/person")
async def person(request: Request, account: Signed) -> dict[str, Any]:
    return {"name": _here(request).name}


@router.get("/desktop/computer")
async def computer(request: Request, account: Signed) -> dict[str, Any]:
    """Where the person's work stands on this computer, for Settings (R34)."""
    return await asyncio.to_thread(_here(request).about)


@router.put("/desktop/person")
async def rename(request: Request, account: Signed, body: Person) -> dict[str, Any]:
    """Keeps the new name. A window signed in before shows it after its next sign-in."""
    name = _here(request).rename(body.name)
    subject = request.state.claims.subject
    async with services(request).db.tx(account.account, None, subject) as c:
        await c.execute(
            "UPDATE app.users SET display_name = $2 WHERE user_id = $1::uuid", account.user, name
        )
    return {"name": name}
