"""From a verified token to an account (R1). In B0 the account is the person (specification
section 10): the first sign-in of a subject creates both.

The lookup runs with only the sign-in subject set, which the `users` policy allows for that one
row; nothing else is visible then (D-033). A sign-in is recorded in the audit log when the token
carries a newer sign-in time than any seen before for that person.
"""

import json
import uuid
from dataclasses import dataclass

from api.auth.tokens import Claims
from api.db import Database, UniqueViolation


@dataclass(frozen=True)
class Account:
    account: str
    user: str
    email: str
    name: str


async def sign_in(db: Database, claims: Claims) -> Account:
    """The account of a verified token, created on the first sign-in."""
    for _ in range(2):  # a second try when two first sign-ins of one person race
        try:
            return await _sign_in(db, claims)
        except UniqueViolation:
            continue
    return await _sign_in(db, claims)


async def _sign_in(db: Database, claims: Claims) -> Account:
    async with db.tx(None, None, subject=claims.subject) as c:
        row = await c.fetchrow(
            "SELECT user_id, account_id, last_sign_in FROM app.users WHERE subject = $1",
            claims.subject,
        )
        if row is None:
            account, user = uuid.uuid4().hex, uuid.uuid4().hex
            await c.set_context(account, None, claims.subject)
            await c.execute(
                "INSERT INTO app.users (user_id, account_id, subject, email, display_name)"
                " VALUES ($1::uuid, $2::uuid, $3, $4, $5)",
                user,
                account,
                claims.subject,
                claims.email,
                claims.name,
            )
            last = 0
        else:
            account, user, last = row["account_id"], row["user_id"], row["last_sign_in"]
            await c.set_context(account, None, claims.subject)
        if claims.sign_in_time > last:
            await c.execute(
                "UPDATE app.users SET last_sign_in = $2, email = $3, display_name = $4"
                " WHERE user_id = $1::uuid",
                user,
                claims.sign_in_time,
                claims.email,
                claims.name,
            )
            await c.execute(
                "INSERT INTO app.audit_log (account_id, project_id, event, detail)"
                " VALUES ($1::uuid, NULL, 'sign_in', $2::jsonb)",
                account,
                json.dumps({"user": user}),
            )
        return Account(account, user, claims.email, claims.name)
