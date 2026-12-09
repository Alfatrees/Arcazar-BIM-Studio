"""V10: a job runs once, reports its state, retries a failure up to its limit, survives a worker
crash, and is visible only inside its project (R10).

Job kinds made for these tests are given to the worker directly; their rows are put in the
queue as the server would, with the account and project of a real project.
"""

import asyncio
import dataclasses
import json
import subprocess
import sys
import time
from pathlib import Path

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

HERE = Path(__file__).resolve().parent


def _queue(server_env, project, kind, max_attempts=3):
    rows = server_env.admin(
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind, max_attempts) "
        "SELECT gen_random_uuid(), account_id, project_id, $2, $3 FROM app.projects "
        "WHERE project_id = $1::uuid RETURNING replace(job_id::text, '-', '') AS id",
        project,
        kind,
        max_attempts,
    )
    return rows[0]["id"]


def _job(server_env, job):
    return server_env.admin(
        "SELECT state, attempts, error, result_path FROM app.jobs WHERE job_id = $1::uuid", job
    )[0]


def test_jobs_export_runs_once_and_reports_its_state(person, server_env):
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = a.ok("POST", f"/projects/{project}/export", json={})["job"]
    assert job["state"] == "queued" and job["attempts"] == 0
    assert asyncio.run(run_pending(server_env.worker_settings())) == 1
    done = a.ok("GET", f"/projects/{project}/jobs/{job['id']}")["job"]
    assert done["state"] == "succeeded" and done["attempts"] == 1
    assert done["has_result"] is True
    assert asyncio.run(run_pending(server_env.worker_settings())) == 0


def test_jobs_starting_an_export_wakes_the_worker_once(person, server):
    """D-037: on Cloud Run the worker sleeps until woken; the export route wakes it after the
    job is committed."""
    woken = []

    class Recorder:
        async def wake(self):
            woken.append(1)

    server.app.state.services.waker = Recorder()
    a = person("subject-a")
    project = create_project(a, "Wake")
    a.ok("POST", f"/projects/{project}/export", json={})
    assert woken == [1]


def test_jobs_a_failure_is_retried_and_then_succeeds(person, server_env):
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = _queue(server_env, project, "test.flaky")

    async def flaky(ctx):
        if ctx.attempt == 1:
            raise RuntimeError("first attempt fails")

    assert asyncio.run(run_pending(server_env.worker_settings(), {"test.flaky": flaky})) == 2
    row = _job(server_env, job)
    assert (row["state"], row["attempts"]) == ("succeeded", 2)
    shown = a.ok("GET", f"/projects/{project}/jobs/{job}")["job"]
    assert shown["state"] == "succeeded"


def test_jobs_stop_at_the_retry_limit(person, server_env):
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = _queue(server_env, project, "test.broken", max_attempts=3)

    async def broken(ctx):
        raise RuntimeError("secret detail that must not be shown")

    assert asyncio.run(run_pending(server_env.worker_settings(), {"test.broken": broken})) == 3
    row = _job(server_env, job)
    assert (row["state"], row["attempts"]) == ("failed", 3)
    shown = a.ok("GET", f"/projects/{project}/jobs/{job}")["job"]
    assert shown["state"] == "failed" and shown["error"]
    assert "secret detail" not in json.dumps(shown)


def test_jobs_a_long_job_keeps_its_lease_and_runs_once_with_two_workers(person, server_env):
    """Backlog 16, D-037: on Cloud Run several worker runs can overlap. A job that runs longer
    than its lease (2 s in the tests) keeps renewing it, so a second worker started after the
    first lease would have run out finds nothing to claim, and the job runs once."""
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = _queue(server_env, project, "test.long")
    settings = server_env.worker_settings()
    runs = []

    async def long(ctx):
        runs.append(ctx.attempt)
        await asyncio.sleep(settings.lease_seconds * 3)

    async def go():
        first = asyncio.create_task(run_pending(settings, {"test.long": long}))
        await asyncio.sleep(settings.lease_seconds + 1.5)
        second = await run_pending(settings, {"test.long": long})
        return await first, second

    assert asyncio.run(go()) == (1, 0)
    assert runs == [1]
    row = _job(server_env, job)
    assert (row["state"], row["attempts"]) == ("succeeded", 1)


def test_jobs_a_worker_that_lost_its_job_does_not_overwrite_the_new_owner(person, server_env):
    """Review finding 2 (D-037): if worker A's lease ran out and worker B claimed the job, A's
    renewals and A's final result must not touch B's attempt. B's claim is played here by
    the database administrator, while A's handler runs."""
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = _queue(server_env, project, "test.lost")
    settings = server_env.worker_settings()

    async def lost(ctx):
        # In a thread: the test kit runs its own event loop for each statement.
        await asyncio.to_thread(
            server_env.admin,
            "UPDATE app.jobs SET attempts = attempts + 1,"
            " lease_until = clock_timestamp() + interval '1 hour' WHERE job_id = $1::uuid",
            job,
        )
        await asyncio.sleep(settings.lease_seconds)

    assert asyncio.run(run_pending(settings, {"test.lost": lost})) == 1
    row = server_env.admin(
        "SELECT state, attempts, lease_until > clock_timestamp() + interval '50 minutes' AS kept"
        " FROM app.jobs WHERE job_id = $1::uuid",
        job,
    )[0]
    assert (row["state"], row["attempts"], row["kept"]) == ("running", 2, True)


def test_jobs_a_job_that_hangs_is_stopped_at_its_time_limit(person, server_env):
    """Review finding 3 (D-037): lease renewal must not keep a hung job alive for ever. A job
    that runs past `job_seconds` is stopped and counted as a failed attempt."""
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = _queue(server_env, project, "test.hang", max_attempts=1)
    settings = dataclasses.replace(server_env.worker_settings(), job_seconds=1)

    async def hang(ctx):
        await asyncio.sleep(3600)

    started = time.monotonic()
    assert asyncio.run(run_pending(settings, {"test.hang": hang})) == 1
    assert time.monotonic() - started < 30
    row = _job(server_env, job)
    assert (row["state"], row["attempts"]) == ("failed", 1)


def test_jobs_survive_a_worker_killed_in_mid_job(person, server_env, tmp_path):
    from api.jobs.worker import run_pending

    a = person("subject-a")
    project = create_project(a, "Jobs")
    job = _queue(server_env, project, "test.slow")
    settings = server_env.worker_settings()
    flag = tmp_path / "started.flag"
    fields = {f.name: getattr(settings, f.name) for f in dataclasses.fields(settings)}
    fields["secrets"] = list(fields["secrets"])
    worker = subprocess.Popen(
        [sys.executable, str(HERE / "job_worker_script.py"), json.dumps(fields), str(flag)]
    )
    try:
        deadline = time.monotonic() + 60
        while not flag.exists():
            assert time.monotonic() < deadline, "the worker never started the job"
            assert worker.poll() is None, "the worker stopped before the job started"
            time.sleep(0.1)
        assert _job(server_env, job)["state"] == "running"
    finally:
        worker.kill()
        worker.wait()
    time.sleep(settings.lease_seconds + 1)  # the dead worker's lease runs out

    async def slow(ctx):
        assert ctx.attempt == 2

    assert asyncio.run(run_pending(settings, {"test.slow": slow})) == 1
    row = _job(server_env, job)
    assert (row["state"], row["attempts"]) == ("succeeded", 2)


def test_jobs_are_visible_only_inside_their_project(person, server_env):
    a, b = person("subject-a"), person("subject-b")
    a1 = create_project(a, "A1")
    a2 = create_project(a, "A2")
    job = a.ok("POST", f"/projects/{a1}/export", json={})["job"]["id"]
    assert a("GET", f"/projects/{a2}/jobs/{job}").status_code == 404
    assert b("GET", f"/projects/{a1}/jobs/{job}").status_code == 404
    assert a("GET", f"/projects/{a1}/jobs/{job}").status_code == 200


def test_jobs_the_worker_works_inside_the_job_project_only(person, server_env):
    from api.jobs.worker import run_pending

    a = person("subject-a")
    a1 = create_project(a, "A1")
    a2 = create_project(a, "A2")
    job = _queue(server_env, a1, "test.look")
    seen = {}

    async def look(ctx):
        seen["project"] = ctx.project
        rows = await ctx.fetch("SELECT replace(project_id::text, '-', '') AS p FROM app.projects")
        seen["visible"] = [r["p"] for r in rows]

    asyncio.run(run_pending(server_env.worker_settings(), {"test.look": look}))
    assert seen == {"project": a1, "visible": [a1]}
    assert a2 not in seen["visible"]
    assert _job(server_env, job)["state"] == "succeeded"
