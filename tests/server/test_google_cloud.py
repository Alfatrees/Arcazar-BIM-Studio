"""D-037: the settings, the job waker and the worker's run-once mode used by the Google Cloud
deployment. No account and no network: the waker is given a stand-in session."""

import asyncio
import logging

import pytest

JOB = "projects/arcazar-test/locations/asia-south1/jobs/arcazar-worker"
BASE = {
    "ARCAZAR_DATABASE_URL": "postgresql://arcazar_app:pw-123-secret@/arcazar?host=/cloudsql/arcazar-test:asia-south1:arcazar-db",
    "ARCAZAR_ISSUER": "https://securetoken.google.com/arcazar-test",
    "ARCAZAR_AUDIENCE": "arcazar-test",
    "ARCAZAR_JWKS_URL": "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    "ARCAZAR_STORAGE": "gcs:arcazar-test-files",
}


def test_settings_for_google_cloud_are_read():
    from api.config import Settings

    settings = Settings.from_env(
        {**BASE, "ARCAZAR_SIGN_IN": "identity-platform", "ARCAZAR_JOB_WAKER": f"cloudrun:{JOB}"}
    )
    assert settings.storage == "gcs:arcazar-test-files"
    assert settings.sign_in == "identity-platform"
    assert settings.job_waker == f"cloudrun:{JOB}"
    # The password of a database address that reaches Cloud SQL through its socket folder.
    assert settings.secrets == ("pw-123-secret",)
    assert "pw-123-secret" not in repr(settings)


def test_settings_default_to_cognito_and_no_waker():
    from api.config import Settings

    settings = Settings.from_env(BASE)
    assert settings.sign_in == "cognito"
    assert settings.job_waker == ""


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("ARCAZAR_SIGN_IN", "firebase"),
        ("ARCAZAR_JOB_WAKER", "cloudrun:projects/x"),
        ("ARCAZAR_JOB_WAKER", f"http:{JOB}"),
        ("ARCAZAR_STORAGE", "gs://arcazar-test-files"),
    ],
)
def test_malformed_google_cloud_settings_are_refused_by_name(name, value):
    from api.config import ConfigError, Settings

    with pytest.raises(ConfigError) as error:
        Settings.from_env({**BASE, name: value})
    assert name in str(error.value)
    assert "pw-123-secret" not in str(error.value)


class _Session:
    def __init__(self, status=200, fail=False):
        self.calls = []
        self.status = status
        self.fail = fail

    def post(self, url, json=None, timeout=None):
        self.calls.append((url, json, timeout))
        if self.fail:
            raise ConnectionError("network down")
        return type("Answer", (), {"status_code": self.status})()


def test_the_waker_starts_the_cloud_run_job():
    from api.jobs.waker import make_waker

    session = _Session()
    asyncio.run(make_waker(f"cloudrun:{JOB}", session=session).wake())
    assert [c[0] for c in session.calls] == [f"https://run.googleapis.com/v2/{JOB}:run"]


def test_no_waker_setting_means_nothing_is_called():
    from api.jobs.waker import make_waker

    asyncio.run(make_waker("").wake())


@pytest.mark.parametrize("session", [_Session(status=403), _Session(fail=True)])
def test_a_waker_failure_is_logged_by_type_and_never_raised(session, caplog):
    """The job stays queued; the scheduled run picks it up (infra/README.md)."""
    from api.jobs.waker import make_waker

    caplog.set_level(logging.WARNING)
    asyncio.run(make_waker(f"cloudrun:{JOB}", session=session).wake())
    assert any("worker not woken" in r.getMessage() for r in caplog.records)
    assert not any("network down" in r.getMessage() for r in caplog.records)


def test_the_worker_runs_once_and_exits_with_the_once_option(monkeypatch, tmp_path):
    from api.jobs import worker

    calls = []

    async def run_pending(settings, handlers=None):
        calls.append("pending")
        return 0

    async def run_forever(settings, pause_seconds=2.0):
        raise AssertionError("the forever loop must not run with --once")

    for name, value in {**BASE, "ARCAZAR_STORAGE": f"local:{tmp_path}"}.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(worker, "run_pending", run_pending)
    monkeypatch.setattr(worker, "run_forever", run_forever)
    assert worker.main(["--once"]) == 0
    assert calls == ["pending"]
