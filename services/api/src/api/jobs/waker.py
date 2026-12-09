"""Waking the worker when a job is queued (D-037). The only module that calls Cloud Run.

On Cloud Run the worker is a job that runs until the queue is empty and then stops, so nothing
is paid while there is no work. The server starts it after queueing a job; a scheduled run also
starts it every few minutes, so a failed wake only delays a job (infra/README.md).
Setting `ARCAZAR_JOB_WAKER`: empty when a worker runs all the time (tests, local), or
`cloudrun:projects/<project>/locations/<region>/jobs/<job>`.
"""

import asyncio
import logging
import re
from typing import Any, Protocol

log = logging.getLogger("api.waker")

JOB_NAME = re.compile(
    r"^projects/[a-z][a-z0-9-]{4,28}[a-z0-9]/locations/[a-z0-9-]+/jobs/[a-z][a-z0-9-]{0,62}$"
)


class Waker(Protocol):
    async def wake(self) -> None:
        """Asks for the worker to run. Never raises: a failure is logged by type."""


def valid(spec: str) -> bool:
    return spec == "" or (spec.startswith("cloudrun:") and bool(JOB_NAME.match(spec[9:])))


class NoWaker:
    async def wake(self) -> None:
        return None


class CloudRunJobWaker:
    def __init__(self, job: str, session: Any = None) -> None:
        self._url = f"https://run.googleapis.com/v2/{job}:run"
        self._session = session

    def _post(self) -> int:
        if self._session is None:
            import google.auth
            from google.auth.transport.requests import AuthorizedSession

            credentials, _ = google.auth.default(
                scopes=["https://www.googleapis.com/auth/cloud-platform"]
            )
            self._session = AuthorizedSession(credentials)  # type: ignore[no-untyped-call]
        status: int = self._session.post(self._url, json={}, timeout=10).status_code
        return status

    async def wake(self) -> None:
        try:
            status = await asyncio.to_thread(self._post)
        except Exception as error:
            log.warning("worker not woken type=%s", type(error).__name__)
            return
        if status >= 300:
            log.warning("worker not woken status=%s", status)


def make_waker(spec: str, session: Any = None) -> Waker:
    if not valid(spec):
        raise ValueError("the job waker setting is malformed")
    if spec == "":
        return NoWaker()
    return CloudRunJobWaker(spec.removeprefix("cloudrun:"), session)
