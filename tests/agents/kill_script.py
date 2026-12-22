"""A worker process that dies at one point of a step (B0.7 V4). Not a test itself.

    python kill_script.py <settings-json> <point>

`os._exit` ends it as a power cut would: nothing is committed, released or cleaned up.
"""

import asyncio
import json
import os
import sys


def main() -> None:
    from api.agents import engine
    from api.config import Settings
    from api.gateway import FakeProvider
    from api.jobs.worker import run_pending

    settings, point = Settings(**json.loads(sys.argv[1])), sys.argv[2]
    converse, post, make, go_on = (
        FakeProvider.converse,
        engine._post,
        engine.tokens.make,
        engine._go_on,
    )

    async def asked(self, turn):  # the model has answered; the answer is not saved
        answer = await converse(self, turn)
        if turn.step == 3:
            os._exit(9)
        return answer

    async def replied(c, account, project, task, person, label):  # saved; no call made yet
        if label == "step 3":
            os._exit(9)
        return await make(c, account, project, task, person, label)

    async def called(server, path, token, body):  # the change is made; the step is not ended
        answer = await post(server, path, token, body)
        if body["step"] == 3:
            os._exit(9)
        return answer

    async def ended(ctx, task, agent, step):  # the next step is queued, and not committed
        await go_on(ctx, task, agent, step)
        if step == 3:
            os._exit(9)

    if point == "asked":
        FakeProvider.converse = asked
    elif point == "replied":
        engine.tokens.make = replied
    elif point == "called":
        engine._post = called
    else:
        engine._go_on = ended
    asyncio.run(run_pending(settings))


if __name__ == "__main__":
    main()
