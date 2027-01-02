"""Settings, read only from the environment (R12). Nothing here has a secret default."""

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from api.auth.seal import key_of
from api.jobs.waker import valid as waker_valid

# The AI providers the environment may name: none, or the fake model of the tests (B0.6). The
# owner's own Claude plan, "claude-code", is not among them: only the start command on this
# computer switches it on (B0.25).
AI_PROVIDERS = ("", "fake")
# The sign-in services whose ID tokens are accepted.
# Which application runs (B1.22 R7). It decides how people sign in, which addresses and AI modes are
# offered and where the data stand:
#   desktop      installed, for the one person of this computer (`python -m api.desktop`)
#   development  the start commands of the repository and the tests, which make `Settings` in code
#   hosted       every server that reads its settings from its environment
EDITIONS = ("desktop", "development", "hosted")
SIGN_IN_SERVICES = ("cognito", "identity-platform")
HERE = ("127.0.0.1", "localhost", "::1")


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
    `edition`: one of `EDITIONS`.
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
    # The operator's module switches (B0.6 module J, R29): screen modules switched off for
    # everyone, and `account:module` pairs for one account. The page leaves them out.
    modules_off: tuple[str, ...] = ()
    modules_off_accounts: tuple[str, ...] = ()
    # A test's standard catalogue bundle, built in in place of the shipped one: the path of a
    # JSON file `{"files": [[path, text], …]}` (B0.14 Q11, V30, V35). No production start sets
    # it.
    test_bundle: str = ""
    # The AI model behind the gateway (B0.6 module H): "" for none, or "fake", the scripted
    # model of the tests, read from the JSON file `fake_model`. Real providers come with the
    # owner's key (key checks, D-148); the key is a secret, kept out of `repr` and every log.
    ai_provider: str = ""
    ai_key: str = field(default="", repr=False)
    fake_model: str = ""
    # With "claude-code": the program and its first arguments, and the model it is asked for.
    claude_program: tuple[str, ...] = ("claude",)
    claude_model: str = "opus"
    # What a person chose for it (B0.29 R9): the thought, and the longest answer; empty, its own.
    claude_thought: str = ""
    claude_reply: int = 0
    # The research job's source pages for tests, a JSON file `{url: text | {"fail": true} |
    # {"status": 404}}`;
    # empty: pages are fetched from the web.
    fake_sources: str = ""
    # The report template (B0.8 module D2): the path of its template.json; empty, the shipped
    # `packs/report-templates/feasibility-1`.
    report_template: str = ""
    # A research job's budget, in tokens, and the price of a million tokens in US dollars.
    research_budget_tokens: int = 100_000
    # The same for research that reads the bye-law it found itself, on the person's own plan.
    research_search_tokens: int = 250_000
    ai_price_in: float = 0.0
    ai_price_out: float = 0.0
    # The agents (B0.7): the longest a model may take to answer, the caps of one run, and the
    # rupees one dollar is counted as for the second cap, set on the high side on purpose.
    ai_seconds: float = 120.0
    run_tokens: int = 150_000
    run_rupees: int = 150
    rupees_per_dollar: float = 100.0
    # What seals the keys of persons (B0.29 R4): 32 bytes in base 64, kept outside the database;
    # empty: no key can be kept. The provider's address is given here and never by the
    # environment, so nobody sends keys elsewhere by it; the tests name a stand-in in code.
    seal_key: str = field(default="", repr=False)
    provider_url: str = "https://api.anthropic.com"
    # The longest a model may take with a person's key: it thinks before it answers.
    key_seconds: float = 300.0
    # Whether a key also pays for searches of the web, for a bye-law: the owner's yes (D-206).
    key_search: bool = False
    # When a day of the caps begins, in minutes before midnight in London: in India (D-061).
    day_begins_minutes: int = 330
    # How many jobs one worker process runs side by side.
    job_lanes: int = 4
    # Where the job worker finds the server's agent door.
    server_url: str = "http://127.0.0.1:8000"
    # The self-audit (B0.9): the longest one check may take, and one repair.
    audit_check_seconds: float = 60.0
    repair_seconds: float = 120.0
    # The names this server is reached by, for outside assistants (B0.7 R22): `host` or
    # `host:*` for any port.
    hosts: tuple[str, ...] = ("127.0.0.1:*", "localhost:*")
    # The folder of the built-in agents; empty, the shipped `packs/skills`.
    skills: str = ""
    edition: str = "development"

    def __post_init__(self) -> None:
        """A person's own plan serves that person, on their own computer (B0.25 R6), and is not
        offered in the installed application (D-219)."""
        if self.edition not in EDITIONS:
            raise ConfigError("the edition must be desktop, development or hosted")
        if self.ai_provider == "claude-code" and self.edition == "desktop":
            raise ConfigError("the installed application does not offer a person's own AI plan")
        if self.ai_provider == "claude-code" and not self.own_computer:
            raise ConfigError("a person's own Claude plan works on their own computer only")

    @property
    def own_computer(self) -> bool:
        """Whether the server runs on the computer of the person it serves. The edition says so;
        settings that name another place take it back, and never give it."""
        return (
            self.edition != "hosted"
            and not self.jwks_url
            and self.storage.startswith("local:")
            and urlsplit(self.database_url).hostname in HERE
        )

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
            secrets=_secret_parts(database_url)
            + _present(env.get("ARCAZAR_AI_KEY", ""))
            + _present(_seal_key(env)),
            register_off=_register_off(env),
            register_off_accounts=tuple(
                a.strip().replace("-", "").lower()
                for a in env.get("ARCAZAR_REGISTER_OFF_ACCOUNTS", "").split(",")
                if a.strip()
            ),
            library_off=_library_off(env),
            modules_off=_modules_off(env),
            modules_off_accounts=_modules_off_accounts(env),
            test_bundle=env.get("ARCAZAR_TEST_BUNDLE", ""),
            ai_provider=_ai_provider(env),
            ai_key=env.get("ARCAZAR_AI_KEY", ""),
            fake_model=env.get("ARCAZAR_FAKE_MODEL", ""),
            report_template=env.get("ARCAZAR_REPORT_TEMPLATE", ""),
            server_url=_server_url(env),
            hosts=_hosts(env),
            skills=env.get("ARCAZAR_SKILLS", ""),
            seal_key=_seal_key(env),
            edition="hosted",
        )


# The screen modules, and the self-audit (B0.9 R24).
_MODULE = re.compile(r"^(web\.[a-z0-9_]{1,40}|server\.audit)$")


def _modules_off(env: Mapping[str, str]) -> tuple[str, ...]:
    """`ARCAZAR_MODULES_OFF`: screen modules off for everyone, such as `web.rules`."""
    names = tuple(m.strip() for m in env.get("ARCAZAR_MODULES_OFF", "").split(",") if m.strip())
    if not all(_MODULE.match(m) for m in names):
        raise ConfigError("the setting ARCAZAR_MODULES_OFF lists screen modules, as web.rules")
    return names


def _modules_off_accounts(env: Mapping[str, str]) -> tuple[str, ...]:
    """`ARCAZAR_MODULES_OFF_ACCOUNTS`: `account:module` pairs, separated by commas."""
    pairs = []
    for item in env.get("ARCAZAR_MODULES_OFF_ACCOUNTS", "").split(","):
        if not item.strip():
            continue
        account, _, module = item.strip().partition(":")
        account = account.strip().replace("-", "").lower()
        if not re.fullmatch(r"[0-9a-f]{32}", account) or not _MODULE.match(module.strip()):
            raise ConfigError(
                "the setting ARCAZAR_MODULES_OFF_ACCOUNTS lists account:module pairs, each"
                " account by its whole id of 32 hexadecimal digits,"
                " as 0b2f...:web.rules"
            )
        pairs.append(f"{account}:{module.strip()}")
    return tuple(pairs)


def _library_off(env: Mapping[str, str]) -> bool:
    """`ARCAZAR_LIBRARY`: `on` (the default) or `off` (D-095)."""
    value = env.get("ARCAZAR_LIBRARY", "") or "on"
    if value not in ("on", "off"):
        raise ConfigError("the setting ARCAZAR_LIBRARY must be on or off")
    return value == "off"


def _ai_provider(env: Mapping[str, str]) -> str:
    """`ARCAZAR_AI`: empty (no model) or `fake` (B0.6 module H)."""
    value = env.get("ARCAZAR_AI", "")
    if value not in AI_PROVIDERS:
        raise ConfigError("the setting ARCAZAR_AI must be empty or fake")
    return value


def _seal_key(env: Mapping[str, str]) -> str:
    """`ARCAZAR_SEAL_KEY`: what seals the keys of persons (B0.29); empty, none can be kept."""
    value = env.get("ARCAZAR_SEAL_KEY", "")
    try:
        if value:
            key_of(value)
    except ValueError:
        raise ConfigError("the setting ARCAZAR_SEAL_KEY must be 32 bytes in base 64") from None
    return value


def forwarded_address(env: Mapping[str, str] | None = None) -> str:
    """`ARCAZAR_FORWARDED_ADDRESS`: one whole address through which a development machine is
    reached, as https://name-4173.app.github.dev. Only the development start reads it."""
    value = (os.environ if env is None else env).get("ARCAZAR_FORWARDED_ADDRESS", "").lower()
    if value and not re.fullmatch(r"https://[a-z0-9.-]+(:\d+)?", value):
        raise ConfigError("the setting ARCAZAR_FORWARDED_ADDRESS must be as https://a.example.com")
    return value


def _server_url(env: Mapping[str, str]) -> str:
    """`ARCAZAR_SERVER_URL`: the server's address, for the job worker's agents (B0.7)."""
    value = env.get("ARCAZAR_SERVER_URL", "") or "http://127.0.0.1:8000"
    if not re.fullmatch(r"https?://[^/\s]+", value):
        raise ConfigError("the setting ARCAZAR_SERVER_URL must be as http://127.0.0.1:8000")
    return value


def _hosts(env: Mapping[str, str]) -> tuple[str, ...]:
    """`ARCAZAR_HOSTS`: names separated by commas; this computer when it is empty (B0.7)."""
    names = tuple(h.strip() for h in env.get("ARCAZAR_HOSTS", "").split(",") if h.strip())
    if not all(re.fullmatch(r"[A-Za-z0-9.-]+(:(\d+|\*))?", h) for h in names):
        raise ConfigError("the setting ARCAZAR_HOSTS lists host names, as app.example.com")
    return names or ("127.0.0.1:*", "localhost:*")


def _present(secret: str) -> tuple[str, ...]:
    return (secret,) if secret else ()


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
