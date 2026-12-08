"""A worker process for the crash test of V10 (`test_jobs.py`). Not a test itself.

    python job_worker_script.py <settings-json> <flag-file>

Runs the worker with one job kind, `test.slow`: on its first attempt it writes the flag file
and then waits a long time, so the test can kill the process in the middle of the job.
"""

import asyncio
import json
import sys
from pathlib import Path


def main() -> None:
    from api.config import Settings
    from api.jobs.worker import JobContext, run_pending

    settings = Settings(**json.loads(sys.argv[1]))
    flag = Path(sys.argv[2])

    async def slow(ctx: JobContext) -> None:
        if ctx.attempt == 1:
            flag.write_text("started", encoding="utf-8")
            await asyncio.sleep(120)

    asyncio.run(run_pending(settings, {"test.slow": slow}))


if __name__ == "__main__":
    main()
