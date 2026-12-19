"""Settings, read only from the environment (R12). Nothing here has a secret default."""

import os
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path

from api.auth.tokens import SIGN_IN_SERVICES
from api.jobs.waker import valid as waker_valid


class ConfigError(Exception):
    """A setting is missing or malformed. The message names the setting, never its value."""


def _need(env: Mapping[str, str], name: str) -> str:
    value = env.get(name, "")
    if not value:
        raise ConfigError(f"the setting {name} is missing")
    return value


@dataclass(frozen=True)
class Settings:
    """Everything the server needs to start.

    `database_url`: the server's own role (`arcazar_app`), never the owner.
    `issuer`, `audience`: what a sign-in token must name. `jwks_url`: where the sign-in
    service publishes its public keys; empty only when keys are given in code (tests).
    `storage`: `local:<folder>`, `gcs:<bucket>` or `s3:<bucket>`; `s3_region` with S3.
    `sign_in`: which service's ID tokens are accepted, `cognito` (the default) or
    `identity-platform` (D-037). `job_waker`: empty, or the Cloud Run job to start when a job is
    queued (`api.jobs.waker`). `job_seconds`: the longest one job attempt may run.
    `secrets`: the values that must never appear in a log or an answer (V12).
    """

    database_url: str
    issuer: str
    audience: str
    jwks_url: str
    storage: str
    s3_region: str = ""
    sign_in: str = "cognito"
    job_waker: str = ""
    lease_seconds: int = 60
    job_seconds: int = 600
    secrets: tuple[str, ...] = field(default=(), repr=False)
    # The register's switch until B0.6's switches (D-093 item 5): off for everyone, or for
    # the accounts listed.
    register_off: bool = False
    register_off_accounts: tuple[str, ...] = ()
    # The catalogue's office and project layers switched off: projects use the standard and
    # say so (B0.11 module C4, D-095).
    library_off: bool = False
    # A test's standard catalogue bundle, built in in place of the shipped one: the path of a
    # JSON file `{"files": [[path, text], …]}` (B0.14 Q11, V30, V35). No production start sets
    # it.
    test_bundle: str = ""

    def __repr__(self) -> str:
        return f"Settings(issuer={self.issuer!r}, storage={self.storage!r})"

    @staticmethod
    def from_env(env: Mapping[str, str] | None = None) -> Settings:
        """Reads `ARCAZAR_*` settings. Raises `ConfigError` naming the first missing one."""
        env = os.environ if env is None else env
        database_url = _need(env, "ARCAZAR_DATABASE_URL")
        storage = _need(env, "ARCAZAR_STORAGE")
        if not storage.startswith(("local:", "gcs:", "s3:")):
            raise ConfigError("the setting ARCAZAR_STORAGE must start with local:, gcs: or s3:")
        sign_in = env.get("ARCAZAR_SIGN_IN", "") or "cognito"
        if sign_in not in SIGN_IN_SERVICES:
            raise ConfigError("the setting ARCAZAR_SIGN_IN must be cognito or identity-platform")
        job_waker = env.get("ARCAZAR_JOB_WAKER", "")
        if not waker_valid(job_waker):
            raise ConfigError("the setting ARCAZAR_JOB_WAKER is malformed")
        if storage.startswith("local:"):
            Path(storage.removeprefix("local:")).mkdir(parents=True, exist_ok=True)
        return Settings(
            database_url=database_url,
            issuer=_need(env, "ARCAZAR_ISSUER"),
            audience=_need(env, "ARCAZAR_AUDIENCE"),
            jwks_url=_need(env, "ARCAZAR_JWKS_URL"),
            storage=storage,
            s3_region=env.get("ARCAZAR_S3_REGION", ""),
            sign_in=sign_in,
            job_waker=job_waker,
            secrets=_secret_parts(database_url),
            register_off=_register_off(env),
            register_off_accounts=tuple(
                a.strip().replace("-", "").lower()
                for a in env.get("ARCAZAR_REGISTER_OFF_ACCOUNTS", "").split(",")
                if a.strip()
            ),
            library_off=_library_off(env),
            test_bundle=env.get("ARCAZAR_TEST_BUNDLE", ""),
        )


def _library_off(env: Mapping[str, str]) -> bool:
    """`ARCAZAR_LIBRARY`: `on` (the default) or `off` (D-095)."""
    value = env.get("ARCAZAR_LIBRARY", "") or "on"
    if value not in ("on", "off"):
        raise ConfigError("the setting ARCAZAR_LIBRARY must be on or off")
    return value == "off"


def _secret_parts(database_url: str) -> tuple[str, ...]:
    """The password inside a database address, if any."""
    rest = database_url.split("://", 1)[-1]
    credentials = rest.rsplit("@", 1)[0] if "@" in rest else ""
    password = credentials.split(":", 1)[1] if ":" in credentials else ""
    return (password,) if password else ()


def _register_off(env: Mapping[str, str]) -> bool:
    """`ARCAZAR_REGISTER`: `on` (the default) or `off` (D-093 item 5)."""
    value = env.get("ARCAZAR_REGISTER", "") or "on"
    if value not in ("on", "off"):
        raise ConfigError("the setting ARCAZAR_REGISTER must be on or off")
    return value == "off"
