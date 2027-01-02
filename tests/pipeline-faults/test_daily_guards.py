"""B0.17 V4 and V5: the daily check of the repository's settings (FF-08) and the daily scan for
known faults in the locked libraries (FF-06), each with planted answers. The shapes of the
answers were read from the real tools on 2026-12-24."""

import copy
import json
import sys
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "daily-guards"))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))

import daily_guards as guards  # noqa: E402
from common import REQUIRED_CHECKS  # noqa: E402

TODAY = date(2026, 12, 24)

ALL_ON: dict[str, Any] = {
    "": {
        "security_and_analysis": {
            "secret_scanning": {"status": "enabled"},
            "secret_scanning_push_protection": {"status": "enabled"},
            "dependabot_security_updates": {"status": "enabled"},
        }
    },
    "/rulesets": [{"id": 1, "name": "Guard main"}],
    "/rulesets/1": {
        "enforcement": "active",
        "conditions": {"ref_name": {"include": ["~DEFAULT_BRANCH"], "exclude": []}},
        "bypass_actors": [],
        "rules": [
            {"type": "deletion"},
            {"type": "non_fast_forward"},
            {"type": "pull_request"},
            {
                "type": "required_status_checks",
                "parameters": {"required_status_checks": [{"context": c} for c in REQUIRED_CHECKS]},
            },
        ],
    },
    "/vulnerability-alerts": {},
    "/code-scanning/default-setup": {"state": "configured"},
    "/private-vulnerability-reporting": {"enabled": True},
    "/actions/permissions": {"enabled": True, "sha_pinning_required": True},
    "/actions/permissions/fork-pr-contributor-approval": {
        "approval_policy": "first_time_contributors"
    },
    "/interaction-limits": {"limit": "collaborators_only", "expires_at": "2027-06-12T14:55:03Z"},
}


def _settings(answers: dict[str, Any], here: bool = True, root: Path | None = None) -> list[str]:
    def read(path: str) -> Any:
        return answers.get(path, guards.UNREADABLE)

    return guards.settings_findings(read, here=here, today=TODAY, root=root or guards.ROOT)


def _with(path: str, *keys: Any, value: Any) -> dict[str, Any]:
    answers = copy.deepcopy(ALL_ON)
    if not keys:
        answers[path] = value
        return answers
    at = answers[path]
    for key in keys[:-1]:
        at = at[key]
    at[keys[-1]] = value
    return answers


def test_all_on_has_no_finding():
    assert _settings(ALL_ON) == []


@pytest.mark.parametrize(
    ("answers", "named"),
    [
        (_with("/rulesets", value=[]), "ruleset"),
        (_with("/rulesets/1", "enforcement", value="disabled"), "ruleset"),
        (_with("/rulesets/1", "conditions", "ref_name", "include", value=["x"]), "ruleset"),
        (_with("/rulesets/1", "bypass_actors", value=[{"actor_id": 5}]), "bypass"),
        (_with("/rulesets/1", "rules", 0, "type", value="other"), "deletion"),
        (_with("/rulesets/1", "rules", 1, "type", value="other"), "non_fast_forward"),
        (_with("/rulesets/1", "rules", 2, "type", value="other"), "pull_request"),
        (_with("/rulesets/1", "rules", 3, "type", value="other"), "required_status_checks"),
        (
            _with(
                "/rulesets/1", "rules", 3, "parameters", "required_status_checks", 0, "context",
                value="Something else",
            ),
            REQUIRED_CHECKS[0],
        ),
        (
            _with("", "security_and_analysis", "secret_scanning", "status", value="disabled"),
            "secret scanning",
        ),
        (
            _with(
                "", "security_and_analysis", "secret_scanning_push_protection", "status",
                value="disabled",
            ),
            "push protection",
        ),
        (
            _with(
                "", "security_and_analysis", "dependabot_security_updates", "status",
                value="disabled",
            ),
            "Dependabot security updates",
        ),
        (_with("/vulnerability-alerts", value=None), "Dependabot alerts"),
        (_with("/code-scanning/default-setup", "state", value="not-configured"), "code scanning"),
        (_with("/private-vulnerability-reporting", "enabled", value=False), "private"),
        (_with("/actions/permissions", "sha_pinning_required", value=False), "pinning"),
        (
            _with(
                "/actions/permissions/fork-pr-contributor-approval", "approval_policy",
                value="first_time_contributors_new_to_github",
            ),
            "forks",
        ),
        (_with("/interaction-limits", value={}), "interaction"),
        (_with("/interaction-limits", "limit", value="existing_users"), "interaction"),
    ],
)  # fmt: skip
def test_each_setting_that_is_off_is_named(answers, named):
    for here in (True, False):
        found = _settings(answers, here=here)
        assert len(found) == 1, found
        assert named in found[0]


@pytest.mark.parametrize("path", list(ALL_ON))
def test_a_setting_that_cannot_be_read_fails_only_with_the_owners_sign_in(path, capsys):
    answers = {k: v for k, v in ALL_ON.items() if k != path}
    assert _settings(answers, here=False) == []
    assert "cannot be read" in capsys.readouterr().out
    assert any("cannot be read" in f for f in _settings(answers, here=True))


def test_the_public_answer_without_the_security_part_cannot_be_read(capsys):
    """GitHub's own key gets the repository without `security_and_analysis`: not "off"."""
    assert _settings(_with("", value={"name": "x"}), here=False) == []
    assert capsys.readouterr().out.count("cannot be read") == 3


NOW = datetime(2026, 12, 24, 12, 0, tzinfo=UTC)
PRINTED = """2026-12-24T01:24:20.1234567Z   on              secret scanning
2026-12-24T01:24:20.1234568Z   cannot be read  code scanning
2026-12-24T01:24:20.1234569Z   off             push protection
"""


def _night(log: str = PRINTED, ours: bool = False, **job: Any) -> set[str]:
    """What the nightly reading vouches for, with one run and its job changed as planted."""
    run = {"id": 7, "head_branch": job.pop("branch", "main"), "head_sha": "abc"}
    made = {
        "id": 9,
        "name": "Repository settings",
        "status": "completed",
        "conclusion": "success",
        "completed_at": "2026-12-24T01:24:25Z",
        **job,
    }
    answers = {
        "/actions/workflows/settings.yml/runs?per_page=20": {"workflow_runs": [run]},
        "/actions/runs/7/jobs?per_page=100": {"jobs": [made]},
    }
    return guards.read_at_night(
        lambda path: answers.get(path, guards.UNREADABLE), lambda _: log, lambda _: ours, NOW
    )


def test_a_setting_unread_here_is_taken_from_a_fresh_nightly_reading(capsys):
    assert _night() == {"secret scanning"}
    answers = _with("", "security_and_analysis", value=guards.UNREADABLE)
    found = guards.settings_findings(
        lambda path: answers.get(path, guards.UNREADABLE), True, TODAY, guards.ROOT, _night
    )
    assert found == [
        "push protection: cannot be read",
        "Dependabot security updates: cannot be read",
    ]
    assert "on, last night  secret scanning" in capsys.readouterr().out


def test_a_setting_that_is_off_here_stays_off_whatever_the_night_said():
    answers = _with("", "security_and_analysis", "secret_scanning", "status", value="disabled")
    answers["/code-scanning/default-setup"] = guards.UNREADABLE
    found = guards.settings_findings(
        lambda path: answers.get(path, guards.UNREADABLE),
        True,
        TODAY,
        guards.ROOT,
        lambda: {"secret scanning", "code scanning"},
    )
    assert found == ["secret scanning: off"]


@pytest.mark.parametrize(
    "planted",
    [
        {"completed_at": "2026-12-23T05:59:00Z"},
        {"conclusion": "failure"},
        {"conclusion": "cancelled"},
        {"status": "in_progress", "conclusion": None},
        {"name": "Another job"},
        {"branch": "elsewhere"},
        {"log": ""},
    ],
)
def test_an_old_red_or_foreign_nightly_reading_vouches_for_nothing(planted):
    assert _night(**planted) == set()


def test_a_reading_on_a_commit_of_this_branch_counts():
    assert _night(branch="elsewhere", ours=True) == {"secret scanning"}


def test_a_newer_red_reading_is_not_passed_over_for_an_older_green_one():
    jobs = [
        {
            "id": n,
            "name": "Repository settings",
            "status": "completed",
            "conclusion": conclusion,
            "completed_at": "2026-12-24T01:24:25Z",
        }
        for n, conclusion in ((1, "failure"), (2, "success"))
    ]
    runs = [{"id": n, "head_branch": "main", "head_sha": "abc"} for n in (1, 2)]
    answers: dict[str, Any] = {
        "/actions/workflows/settings.yml/runs?per_page=20": {"workflow_runs": runs},
        "/actions/runs/1/jobs?per_page=100": {"jobs": jobs[:1]},
        "/actions/runs/2/jobs?per_page=100": {"jobs": jobs[1:]},
    }
    assert (
        guards.read_at_night(answers.__getitem__, lambda _: PRINTED, lambda _: False, NOW) == set()
    )


@pytest.mark.parametrize(("days", "count"), [(29, 1), (30, 1), (31, 0), (-1, 1)])
def test_the_interaction_limit_is_renewed_in_time(days, count):
    until = datetime(2026, 12, 24, 12, tzinfo=UTC) + timedelta(days=days)
    answers = _with("/interaction-limits", "expires_at", value=until.isoformat())
    assert len(_settings(answers)) == count


def test_the_two_files_must_be_there(tmp_path):
    found = _settings(ALL_ON, root=tmp_path)
    assert [f.split(" ")[0] for f in found] == ["SECURITY.md", "LICENSE"]


# --- known faults ----------------------------------------------------------------------------

RUST = "\n".join(
    json.dumps(d)
    for d in (
        {
            "type": "diagnostic",
            "fields": {
                "code": "unmaintained",
                "advisory": {"id": "RUSTSEC-2026-0192"},
                "message": "`ttf-parser` is unmaintained",
                "graphs": [{"Krate": {"name": "ttf-parser", "version": "0.25.1"}}],
            },
        },
        {
            "type": "diagnostic",
            "fields": {
                "code": "yanked",
                "message": "detected yanked crate",
                "graphs": [{"Krate": {"name": "serde", "version": "1.0.229"}}],
            },
        },
        {"type": "summary", "fields": {}},
    )
)
RUST_CLEAN = json.dumps({"type": "summary", "fields": {}})
PYTHON = json.dumps(
    {
        "summary": {"audited_packages": 2},
        "vulnerabilities": [
            {
                "dependency": {"name": "jinja2", "version": "2.11.2"},
                "id": "GHSA-g3rq-g295-4j3m",
                "summary": "Regular expression denial of service",
            }
        ],
        "adverse_statuses": [],
    }
)
PYTHON_CLEAN = json.dumps(
    {"summary": {"audited_packages": 2}, "vulnerabilities": [], "adverse_statuses": []}
)
WEB = json.dumps(
    {
        "advisories": {
            "1096465": {
                "module_name": "minimist",
                "findings": [{"version": "1.2.0"}],
                "github_advisory_id": "GHSA-vh95-rmgr-6w4m",
                "severity": "moderate",
                "title": "Prototype Pollution in minimist",
            }
        },
        "metadata": {"totalDependencies": 1},
    }
)
WEB_CLEAN = json.dumps({"advisories": {}, "metadata": {"totalDependencies": 1}})


def _accept(
    ident: str, until: str, severity: str = "moderate", accepted: str = "2026-12-24"
) -> list[dict[str, str]]:
    return [
        {
            "id": ident,
            "severity": severity,
            "reason": "A reason",
            "accepted": accepted,
            "look_again": until,
        }
    ]


@pytest.mark.parametrize(
    ("severity", "last"), [("critical", 2), ("high", 7), ("moderate", 90), ("unmaintained", 90)]
)
def test_an_acceptance_lasts_no_longer_than_its_severity_allows(severity, last):
    # R9, INV-13: 2 days for a critical fault, 7 for a high one, 90 for the rest.
    clean = (RUST_CLEAN, PYTHON_CLEAN, WEB)
    for days, count in ((last, 0), (last + 1, 1)):
        until = (date(2026, 12, 24) + timedelta(days=days)).isoformat()
        entry = _accept("GHSA-vh95-rmgr-6w4m", until, severity)
        assert len(guards.advisory_findings(*clean, entry, date(2026, 12, 24))) == count


@pytest.mark.parametrize("severity", ["Critical", "crit", "unknown"])
def test_a_severity_that_is_not_in_the_list_fails(severity):
    entry = _accept("GHSA-vh95-rmgr-6w4m", "2026-12-25", severity)
    found = guards.advisory_findings(RUST_CLEAN, PYTHON_CLEAN, WEB, entry, date(2026, 12, 24))
    assert len(found) == 1
    assert severity in found[0]


def test_a_fault_accepted_as_milder_than_its_source_says_fails():
    answer = json.loads(WEB)
    for advisory in answer["advisories"].values():
        advisory["severity"] = "critical"
    clean = (RUST_CLEAN, PYTHON_CLEAN, json.dumps(answer))
    today = date(2026, 12, 24)
    mild = guards.advisory_findings(*clean, _accept("GHSA-vh95-rmgr-6w4m", "2026-12-25"), today)
    assert len(mild) == 1
    assert "critical" in mild[0]
    same = _accept("GHSA-vh95-rmgr-6w4m", "2026-12-25", "critical")
    assert guards.advisory_findings(*clean, same, today) == []


@pytest.mark.parametrize("field", ["severity", "accepted", "look_again"])
def test_an_acceptance_that_leaves_a_field_out_fails(field):
    entry = _accept("GHSA-vh95-rmgr-6w4m", "2026-12-30")
    del entry[0][field]
    clean = (RUST_CLEAN, PYTHON_CLEAN, WEB)
    found = guards.advisory_findings(*clean, entry, date(2026, 12, 24))
    assert any(field in f for f in found)


def test_no_fault_no_finding():
    assert guards.advisory_findings(RUST_CLEAN, PYTHON_CLEAN, WEB_CLEAN, [], TODAY) == []


@pytest.mark.parametrize(
    ("answers", "named"),
    [
        ((RUST, PYTHON_CLEAN, WEB_CLEAN), ["ttf-parser 0.25.1", "serde 1.0.229"]),
        ((RUST_CLEAN, PYTHON, WEB_CLEAN), ["jinja2 2.11.2"]),
        ((RUST_CLEAN, PYTHON_CLEAN, WEB), ["minimist 1.2.0"]),
    ],
)
def test_a_fault_that_is_not_accepted_fails(answers, named):
    found = guards.advisory_findings(*answers, [], TODAY)
    assert len(found) == len(named)
    for name, finding in zip(named, found, strict=True):
        assert name in finding


def test_an_accepted_fault_passes_until_its_date():
    accepted = _accept("GHSA-vh95-rmgr-6w4m", "2026-12-24")
    clean = (RUST_CLEAN, PYTHON_CLEAN, WEB)
    assert guards.advisory_findings(*clean, accepted, TODAY) == []
    late = guards.advisory_findings(*clean, accepted, TODAY + timedelta(days=1))
    assert len(late) == 1
    assert "2026-12-24" in late[0]


def test_a_withdrawn_version_cannot_be_accepted():
    found = guards.advisory_findings(
        RUST, PYTHON_CLEAN, WEB_CLEAN, _accept("RUSTSEC-2026-0192", "2027-01-01"), TODAY
    )
    assert len(found) == 1
    assert "serde 1.0.229" in found[0]


def test_an_acceptance_without_a_reason_or_that_is_not_needed_fails():
    entry = _accept("GHSA-vh95-rmgr-6w4m", "2027-01-01")
    entry[0]["reason"] = " "
    assert any(
        "reason" in f for f in guards.advisory_findings(RUST_CLEAN, PYTHON_CLEAN, WEB, entry, TODAY)
    )
    unused = _accept("GHSA-none", "2027-01-01")
    found = guards.advisory_findings(RUST_CLEAN, PYTHON_CLEAN, WEB_CLEAN, unused, TODAY)
    assert len(found) == 1
    assert "GHSA-none" in found[0]


@pytest.mark.parametrize("bad", ["", "error: no network", '{"error": {"code": "X"}}'])
@pytest.mark.parametrize("which", [0, 1, 2])
def test_a_source_that_does_not_answer_is_a_failure(which, bad):
    answers = [RUST_CLEAN, PYTHON_CLEAN, WEB_CLEAN]
    answers[which] = bad
    found = guards.advisory_findings(*answers, [], TODAY)
    assert len(found) == 1
    assert "no answer" in found[0]


def test_both_guards_run_every_night(root):
    nightly = (root / ".github" / "workflows" / "nightly.yml").read_text(encoding="utf-8")
    settings = (root / ".github" / "workflows" / "settings.yml").read_text(encoding="utf-8")
    assert "schedule:" in settings
    assert "pull_request" not in settings
    assert "just settings --all" in settings
    assert "GH_TOKEN: ${{ secrets.SETTINGS_READ_KEY }}" in settings
    assert "schedule:" in nightly
    assert "just advisories" in nightly
