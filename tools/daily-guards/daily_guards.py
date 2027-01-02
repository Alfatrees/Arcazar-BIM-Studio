#!/usr/bin/env python3
"""The two guards that run every night (B0.17).

    daily_guards.py settings [--all | --here]   FF-08: the repository's settings are still on
    daily_guards.py advisories                  FF-06: no known fault in the locked libraries

Not every key may read every setting. One it may not read is printed as "cannot be read". With
`--all` (the nightly run, which holds the owner's read-only key) that is a failure. So it is with
`--here` (before a merge), but for a setting that the newest nightly reading found on, at most
30 hours ago (D-224): a cloud session may not read them all itself. A fault is accepted only in `accepted.json`, with a reason and the last day it
holds; a withdrawn version is never accepted. A source that does not answer is a failure.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import REQUIRED_CHECKS, report  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
REPOSITORY = "repos/Alfatrees/Arcazar-BIM-Studio"
ACCEPTED = Path(__file__).parent / "accepted.json"
UNREADABLE = object()
RENEW_BEFORE = timedelta(days=30)
# One night to the next, and the hours by which GitHub may start a nightly run late.
FRESH = timedelta(hours=30)
JOB = "Repository settings"
# How long a known fault may stay accepted, in days, by its severity (INV-13). No other word is
# taken, so a slip of the pen never gives a critical fault 90 days.
LONGEST = {"critical": 2, "high": 7, "moderate": 90, "low": 90, "info": 90, "unmaintained": 90}
RULES = ("deletion", "non_fast_forward", "pull_request", "required_status_checks")
MAIN = {"~DEFAULT_BRANCH", "~ALL", "refs/heads/main"}
FORKS = {"first_time_contributors", "all_external_contributors"}

Read = Callable[[str], Any]


def _run(*cmd: str) -> subprocess.CompletedProcess[str]:
    exe = shutil.which(cmd[0])
    if exe is None:
        return subprocess.CompletedProcess(cmd, 127, "", f"{cmd[0]} is not installed")
    return subprocess.run(
        [exe, *cmd[1:]],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )


def _github(path: str) -> Any:
    """GitHub's answer; None when it says the setting does not exist; UNREADABLE otherwise."""
    done = _run("gh", "api", REPOSITORY + path)
    if done.returncode == 0:
        return json.loads(done.stdout) if done.stdout.strip() else {}
    return None if "HTTP 404" in done.stderr else UNREADABLE


def _log(job: int) -> str:
    """What a job printed; nothing when it cannot be read."""
    return _run("gh", "api", f"{REPOSITORY}/actions/jobs/{job}/logs").stdout


def _holds(commit: str) -> bool:
    """Whether the commit checked out is this one or comes after it."""
    return _run("git", "merge-base", "--is-ancestor", commit, "HEAD").returncode == 0


def read_at_night(
    read: Read, log: Callable[[int], str], ours: Callable[[str], bool], now: datetime
) -> set[str]:
    """The settings that the newest finished nightly reading found on. It counts when it is fresh,
    passed, and ran on main or on a commit that the checked out one holds."""
    runs = read("/actions/workflows/settings.yml/runs?per_page=20")
    for run in _get(runs, "workflow_runs") if isinstance(runs, dict) else []:
        if run["head_branch"] != "main" and not ours(run["head_sha"]):
            continue
        jobs = read(f"/actions/runs/{run['id']}/jobs?per_page=100")
        if not isinstance(jobs, dict):
            return set()
        for job in jobs["jobs"]:
            if job["name"] != JOB or job["status"] != "completed":
                continue
            if (
                job["conclusion"] != "success"
                or now - datetime.fromisoformat(job["completed_at"]) > FRESH
            ):
                return set()
            return set(re.findall(r"^\S+Z   on {14}(.+?)\s*$", log(job["id"]), re.M))
    return set()


def _get(answer: Any, *keys: str) -> Any:
    """A part of an answer; UNREADABLE when GitHub left it out, as it does without the right."""
    for key in keys:
        if answer is UNREADABLE:
            return UNREADABLE
        answer = (answer or {}).get(key, UNREADABLE)
    return answer


def _ruleset(read: Read) -> list[tuple[str, Any]]:
    """The ruleset on main: each part with True, False or UNREADABLE."""
    listed = read("/rulesets")
    if listed is UNREADABLE:
        return [("the ruleset on main", UNREADABLE)]
    ours = [r for r in listed or [] if r.get("name") == "Guard main"]
    if not ours:
        return [("the ruleset on main", False)]
    rules = read(f"/rulesets/{ours[0]['id']}")
    if rules is UNREADABLE:
        return [("the ruleset on main", UNREADABLE)]
    names = (rules.get("conditions") or {}).get("ref_name") or {}
    active = (
        rules.get("enforcement") == "active"
        and bool(MAIN.intersection(names.get("include", [])))
        and not names.get("exclude")
    )
    kinds = {r["type"]: r.get("parameters") or {} for r in rules.get("rules", [])}
    asked = {
        c["context"]
        for c in kinds.get("required_status_checks", {}).get("required_status_checks", [])
    }
    bypass = _get(rules, "bypass_actors")
    parts: list[tuple[str, Any]] = [
        ("the ruleset on main", active),
        ("no bypass of the ruleset", bypass if bypass is UNREADABLE else not bypass),
    ]
    parts += [(f"the rule {rule} on main", rule in kinds) for rule in RULES]
    if "required_status_checks" in kinds:
        parts += [(f"the required check {c}", c in asked) for c in REQUIRED_CHECKS]
    return parts


def _limit(answer: Any, today: date) -> Any:
    if answer is UNREADABLE:
        return UNREADABLE
    if not answer or answer.get("limit") != "collaborators_only":
        return False
    until = datetime.fromisoformat(answer["expires_at"]).date()
    return until - today > RENEW_BEFORE


def settings_findings(
    read: Read,
    here: bool,
    today: date,
    root: Path,
    night: Callable[[], set[str]] = set,
) -> list[str]:
    """What is off. What cannot be read is printed, and is a finding only with `here`, unless
    the nightly reading found it on."""

    def equals(value: Any, *wanted: Any) -> Any:
        return UNREADABLE if value is UNREADABLE else value in wanted

    security = _get(read(""), "security_and_analysis")
    alerts = read("/vulnerability-alerts")
    parts = [
        *_ruleset(read),
        ("secret scanning", equals(_get(security, "secret_scanning", "status"), "enabled")),
        (
            "push protection",
            equals(_get(security, "secret_scanning_push_protection", "status"), "enabled"),
        ),
        (
            "Dependabot security updates",
            equals(_get(security, "dependabot_security_updates", "status"), "enabled"),
        ),
        ("Dependabot alerts", alerts if alerts is UNREADABLE else alerts is not None),
        (
            "code scanning",
            equals(_get(read("/code-scanning/default-setup"), "state"), "configured"),
        ),
        (
            "private vulnerability reporting",
            equals(_get(read("/private-vulnerability-reporting"), "enabled"), True),
        ),
        (
            "enforced pinning of actions",
            equals(_get(read("/actions/permissions"), "sha_pinning_required"), True),
        ),
        (
            "approval of runs from forks",
            equals(
                _get(
                    read("/actions/permissions/fork-pr-contributor-approval"), "approval_policy"
                ),
                *FORKS,
            ),
        ),
        (
            "the interaction limit, to be renewed 30 days before it lapses",
            _limit(read("/interaction-limits"), today),
        ),
    ]  # fmt: skip
    findings = []
    at_night = night() if here and any(state is UNREADABLE for _, state in parts) else set()
    for name, state in parts:
        word = "cannot be read" if state is UNREADABLE else "on" if state else "off"
        if state is UNREADABLE and name in at_night:
            word = "on, last night"
        print(f"  {word:15} {name}")
        if word == "off" or (here and word == "cannot be read"):
            findings.append(f"{name}: {word}")
    findings += [f"{f} is missing" for f in ("SECURITY.md", "LICENSE") if not (root / f).is_file()]
    return findings


def _rust(text: str) -> list[tuple[str, str, str]]:
    lines = [json.loads(line) for line in text.splitlines()]
    if not lines or lines[-1]["type"] != "summary":
        raise ValueError
    found = []
    for line in lines[:-1]:
        fields = line["fields"]
        crates = [f"{g['Krate']['name']} {g['Krate']['version']}" for g in fields.get("graphs", [])]
        if line["type"] != "diagnostic" or not crates:
            continue
        ident = (fields.get("advisory") or {}).get("id") or f"{fields['code']}"
        found += [(ident, crate, fields["message"]) for crate in crates]
    return found


def _python(text: str) -> list[tuple[str, str, str]]:
    answer = json.loads(text)
    if not answer["summary"]["audited_packages"]:
        raise ValueError
    return [
        (f["id"], f"{f['dependency']['name']} {f['dependency']['version']}", f["summary"])
        for f in answer["vulnerabilities"]
    ] + [("withdrawn", json.dumps(f), "adverse status") for f in answer["adverse_statuses"]]


def _web(text: str) -> list[tuple[str, str, str]]:
    answer = json.loads(text)
    if not answer["metadata"]["totalDependencies"]:
        raise ValueError
    return [
        (f["github_advisory_id"], f"{f['module_name']} {at['version']}", f["title"])
        for f in answer["advisories"].values()
        for at in f["findings"]
    ]


def advisory_findings(
    rust: str, python: str, web: str, accepted: list[dict[str, str]], today: date
) -> list[str]:
    """The known faults that are not accepted, and what is wrong with the acceptances."""
    faults: list[tuple[str, str, str]] = []
    findings = []
    for name, read, text in (
        ("Rust", _rust, rust),
        ("Python", _python, python),
        ("web", _web, web),
    ):
        try:
            faults += read(text)
        except ValueError, KeyError, TypeError:
            findings.append(f"{name}: no answer from the list of known faults")
    said: dict[str, str] = {}
    try:
        # Of the three sources, only the web's names a severity.
        advisories = json.loads(web)["advisories"].values()
        said = {f["github_advisory_id"]: f["severity"] for f in advisories}
    except ValueError, KeyError, TypeError:
        findings = findings or ["web: no severity in the list of known faults"]
    if findings:
        return findings
    by_id = {a["id"]: a for a in accepted}
    for ident, library, title in faults:
        entry = by_id.get(ident)
        if ident in ("yanked", "withdrawn"):
            findings.append(f"{library}: withdrawn by its makers ({title}); take another version")
        elif entry is None:
            findings.append(f"{library}: {ident}, {title}")
        elif entry.get("look_again") and today > date.fromisoformat(entry["look_again"]):
            findings.append(f"{library}: {ident} was accepted until {entry['look_again']}")
    known = {ident for ident, _, _ in faults}
    for a in accepted:
        missing = [
            f for f in ("reason", "severity", "accepted", "look_again") if not a.get(f, "").strip()
        ]
        findings += [f"{a['id']}: accepted without a {f}" for f in missing]
        if not missing:
            days = LONGEST.get(a["severity"])
            if days is None:
                findings.append(f"{a['id']}: {a['severity']} is not one of {', '.join(LONGEST)}")
                continue
            if days > LONGEST.get(said.get(a["id"], ""), 90):
                findings.append(f"{a['id']}: its source calls it {said[a['id']]}")
            allowed = date.fromisoformat(a["accepted"]) + timedelta(days=days)
            if date.fromisoformat(a["look_again"]) > allowed:
                findings.append(f"{a['id']}: accepted for more than {days} days")
            if date.fromisoformat(a["accepted"]) > today:
                findings.append(f"{a['id']}: accepted on a day that has not come")
        if a["id"] not in known:
            findings.append(f"{a['id']}: accepted, but no locked library has it any more")
    return findings


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("guard", choices=["settings", "advisories"])
    which = parser.add_mutually_exclusive_group()
    which.add_argument("--all", action="store_true")
    which.add_argument("--here", action="store_true")
    args = parser.parse_args()
    now = datetime.now(UTC)
    today = now.date()
    if args.guard == "settings":

        def night() -> set[str]:
            return read_at_night(_github, _log, _holds, now) if args.here else set()

        return report(
            "settings", settings_findings(_github, args.all or args.here, today, ROOT, night)
        )
    return report(
        "known faults",
        advisory_findings(
            # The core's libraries, and those of the window of the installed application.
            "".join(
                _run(
                    *("cargo", "deny", "--manifest-path", f"{folder}Cargo.toml", "--locked"),
                    *("--format", "json", "check", "advisories"),
                ).stderr
                for folder in ("", "apps/desktop/shell/")
            ),
            _run("uv", "audit", "--locked", "--output-format", "json").stdout,
            _run("pnpm", "audit", "--json").stdout,
            json.loads(ACCEPTED.read_text(encoding="utf-8")),
            today,
        ),
    )


if __name__ == "__main__":
    sys.exit(main())
