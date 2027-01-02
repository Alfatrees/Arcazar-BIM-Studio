"""The routes (specification section 5, "Routes"). Each takes the signed-in account from
`Signed`, and its project only from the route, never from a body (rule for Python services)."""

from typing import Annotated

from fastapi import Depends, Request

from api.accounts import Account, sign_in
from api.errors import ApiError
from api.services import Services


def services(request: Request) -> Services:
    found: Services = request.app.state.services
    return found


async def session(request: Request) -> Account:
    """The account of the token the HTTP layer verified. An agent's token has no claims and never
    gets this far (B0.7 R26); were it to, it is refused here too."""
    if request.state.claims is None:
        raise ApiError(403, "server.accounts.person_only", "Only a person can do this.")
    account = await sign_in(services(request).db, request.state.claims)
    request.state.account = account.account
    return account


Signed = Annotated[Account, Depends(session)]
