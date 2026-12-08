"""The routes (specification section 5, "Routes"). Each takes the signed-in account from
`Signed`, and its project only from the route, never from a body (rule for Python services)."""

from typing import Annotated

from fastapi import Depends, Request

from api.accounts import Account, sign_in
from api.web import services


async def session(request: Request) -> Account:
    """The account of the token the HTTP layer verified."""
    account = await sign_in(services(request).db, request.state.claims)
    request.state.account = account.account
    return account


Signed = Annotated[Account, Depends(session)]
