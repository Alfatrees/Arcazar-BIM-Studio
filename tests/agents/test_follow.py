"""Tasks that follow each other (B0.25, D-193), and the other faults the first run with a real
model showed: each test here failed before its repair."""

import asyncio
import json

import pytest
from agent_kit import call, finish, massing, says, task
from api.agents import checks, figures
from api.agents.brief import Reader

BRIEF = "Two bedrooms of 12 sq m each, each with an attached toilet of 4 sq m. We are 6 people."
ROWS = [
    {"words": "Two bedrooms of 12 sq m each", "type": "bedroom", "count": "Two", "area": "12 sq m"},
    {
        "words": "each with an attached toilet of 4 sq m",
        "type": "attached_toilet",
        "count": "each",
        "area": "4 sq m",
    },
]
READS = [
    says(call("programme.propose", rows=ROWS)),
    finish("The brief is read."),
]


def follows(number, *of, **asked):
    return {**task(*of, **asked), "after": number}


@pytest.mark.database
def test_a_massing_follows_the_programme_and_the_advice_follows_the_massing(agents):
    agents.site()
    first = [task("brief-reader", "Programme"), follows(1, "massing-designer", "House", blocks=1)]
    second = [follows(2, "rule-adviser", "Limits"), follows(2, "ready-to-submit", "Missing")]
    agents.script(
        {
            "supervisor": [
                says(call("team.assign", tasks=first)),
                says(call("team.assign", tasks=second)),
                says(call("team.finish", recommended=2, summary="Take the house.")),
            ],
            "brief-reader": READS,
            "massing-designer": [says(call("programme.totals")), *massing(1, 2, share=0.3)],
            "rule-adviser": [
                says(call("option.check"), call("children", id="site")),
                # Words that cannot be shown: they say nothing against the house.
                finish("It would hold 9,999 people."),
            ],
            "ready-to-submit": [says(call("submission.check")), finish("Look at the list.")],
        }
    )
    run = agents.run(request=BRIEF)
    lead, brief, house, advice, ready = run["tasks"]
    assert [t["state"] for t in run["tasks"]] == ["done"] * 5, run
    # The programme and the house stand in one option, so that keeping it keeps both.
    totals = agents.env.admin(
        "SELECT result::text AS r FROM app.agent_calls WHERE tool = 'programme.totals'"
    )[0]["r"]
    # 2 x 12 + 2 x 4 = 32 m2, seen by the worker that places the house.
    assert json.loads(totals)["totals"]["carpet"] == pytest.approx(32)
    assert [e["command"]["name"] for e in agents.history(house["option"])] == ["block.add"]
    assert brief["option"] not in (None, house["option"])
    # The advice looked at the house, not at the empty plot.
    looked = agents.log("rule-adviser")[1]
    assert looked["tool"] == "children"
    assert advice["option"] is None and advice["result"]["limits"]["height"]["used"] == 6.0
    said = agents.env.admin(
        "SELECT result::text AS r FROM app.agent_calls WHERE tool = 'submission.check'"
    )[0]["r"]
    assert "The programme is missing" not in said and ready["result"]["passed"]
    # An adviser that found nothing broken does not silence the recommendation.
    assert run["summary"] == "Take the house."
    assert run["proposal"]["passed"] and lead["state"] == "done"
    # What a row was read from is not said again; what no row holds is.
    assert run["not_looked_at"] == ['You wrote "6 people", and no check covers it']


@pytest.mark.database
def test_rows_read_after_a_massing_do_not_hide_its_broken_rule(agents):
    """A brief alone asks nothing of a bye-law; a brief on top of a design does."""
    agents.site()
    tall = [
        *massing(1, 4)[:3],
        says(call("children", id="site")),
        says(
            call(
                "object.set_parameter",
                id={"$from": ["children", 0, "id"]},
                name="floors",
                value=9,
            )
        ),
        finish("It is tall."),
    ]
    tasks = [
        task("massing-designer", "Tall"),
        follows(1, "brief-reader", "Programme"),
        task("massing-designer", "Plain", blocks=1),
    ]
    agents.script(
        {
            "supervisor": [
                says(call("team.assign", tasks=tasks)),
                says(call("team.finish", recommended=2, summary="Take it.")),
            ],
            "massing-designer": tall,
            "brief-reader": READS,
        }
    )
    run = agents.run(request=BRIEF)
    read = run["tasks"][2]
    assert "Height is over the limit" in read["result"]["findings"], read
    assert run["proposal"]["passed"] is False and run["summary"] is None
    kept = agents.act(run["id"], "keep")
    assert kept.status_code == 409 and "Height is over the limit" in kept.text
    # Another option can be kept that holds no row: then nothing of the brief is looked at.
    assert any("12 sq" in said for said in run["not_looked_at"])


@pytest.mark.database
def test_a_task_whose_forerunner_failed_ends_and_the_run_goes_on(agents):
    agents.site()
    agents.script(
        {
            "supervisor": [
                says(
                    call(
                        "team.assign",
                        tasks=[
                            task("brief-reader", "Programme"),
                            follows(1, "massing-designer", "House", blocks=1),
                            follows(2, "rule-adviser", "Limits"),
                        ],
                    )
                ),
                says(call("team.finish", summary="Nothing came of it.")),
            ],
            "brief-reader": [says(call("block.add", floors=1))],
        }
    )
    run = agents.run(request=BRIEF)
    states = [t["state"] for t in run["tasks"]]
    assert states == ["done", "failed", "failed", "failed"]
    assert run["tasks"][2]["error"]["message"] == (
        "It was to follow task 1, which was not finished."
    )
    assert run["tasks"][3]["steps"] == 0 and run["state"] == "failed"


@pytest.mark.database
def test_a_stop_ends_the_tasks_that_wait(agents, monkeypatch):
    from api.gateway import FakeProvider

    agents.site()
    tasks = [task("brief-reader", "Programme"), follows(1, "massing-designer", "House", blocks=1)]
    agents.script({"supervisor": [says(call("team.assign", tasks=tasks))], "brief-reader": READS})
    run = agents.start(request=BRIEF)
    real = FakeProvider.converse
    seen = []

    async def stopping(self, turn):
        answer = await real(self, turn)
        if turn.agent == "brief-reader" and not seen:
            seen.append(await asyncio.to_thread(agents.act, run, "stop"))
        return answer

    monkeypatch.setattr(FakeProvider, "converse", stopping)
    agents.work()
    shown = agents.shown(run)
    assert seen and shown["state"] == "stopped"
    assert {t["state"] for t in shown["tasks"]} == {"stopped"}


@pytest.mark.database
def test_a_task_follows_only_an_earlier_one(agents):
    agents.site()
    agents.script(
        {
            "supervisor": [
                says(call("team.assign", tasks=[follows(1, "rule-adviser", "Limits")])),
                says(call("team.finish", summary="I could not.")),
            ]
        }
    )
    run = agents.run()
    assert len(run["tasks"]) == 1
    refused = agents.log("supervisor")[0]
    assert "Task 1 cannot follow task 1" in refused["error"]["message"]


class Core:
    async def ask(self, _name, wanted):
        return {"texts": [f"<{v['value']}>" for v in wanted["values"]]}


LIMIT = {"clause": "3.2.2.1", "value": 2, "condition": "three storeys at most (4.1.1)."}
ANSWERS = {
    "rules.results": {
        "check": {"far": {"used": 480.0, "trace": {"used": [LIMIT], "notes": ["It complies."]}}},
        "name": "Approved for all",
    }
}


def words(text):
    return asyncio.run(checks.words(Core(), text, [ANSWERS["rules.results"]], ANSWERS))


def test_a_clause_may_be_pointed_to_and_named_bare():
    said, faults = words(
        "Clause {rules.results check.far.trace.used.0.clause}: {rules.results check.far.used}."
    )
    assert (said, faults) == ("Clause 3.2.2.1: <480.0>.", [])
    assert words("Floor area (3.2.2.1) is kept.")[1] == []
    # Also one that only a condition names.
    assert words("At most so many storeys (4.1.1).")[1] == []
    # A clause no answer names is still a figure nobody can vouch for.
    assert words("Floor area (3.2.9.1) is kept.")[1] != []


def test_a_ratio_is_a_number_and_never_an_area():
    """B0.26 F59: a real agent's summary read "a limit of 1.50 m²" for the floor area ratio."""
    asked = []

    class Units:
        async def ask(self, name, args):
            asked.extend((v["value"], v["quantity"]) for v in args["values"])
            return {"texts": [f"<{v['value']}>" for v in args["values"]]}

    far = {"used": 1797.76, "used_ratio": 1.498, "base_ratio": 1.5, "max_ratio": 2.25}
    check = {"check": {"far": far, "coverage": {"used": 400.0, "ratio": 0.4}}}
    beside = {"ratio_allowed": 1.5, "ratio_used": 1.2}
    text = " ".join(f"{{rules.results check.far.{n}}}" for n in far)
    text += " {rules.results check.coverage.used} {rules.results check.coverage.ratio}"
    text += " " + " ".join(f"{{programme.comparison {n}}}" for n in beside)
    answers = {"rules.results": check, "programme.comparison": beside}
    assert asyncio.run(checks.words(Units(), text, [check, beside], answers))[1] == []
    assert asked == [
        (1797.76, "area"),
        (1.498, "ratio"),
        (1.5, "ratio"),
        (2.25, "ratio"),
        (400.0, "area"),
        (0.4, "percent"),
        (1.5, "ratio"),
        (1.2, "ratio"),
    ]
    # Typed by the agent itself, a ratio with a unit is refused too.
    assert asyncio.run(checks.words(Units(), "It is 1.50 m².", [check], answers))[1] != []


def test_a_pointer_that_names_nothing_is_named_so_that_it_can_be_put_right():
    _, faults = words("It is {rules.results check.far.trace.used.4.condition}.")
    assert faults == [
        "The summary points to rules.results check.far.trace.used.4.condition,"
        " which no answer holds"
    ]
    # What may be a figure or a claim is never repeated.
    assert "something in braces" in words("It is {option.check 9999}.")[1][0]
    assert "something in braces" in words("It {is approved}.")[1][0]


def test_the_words_of_a_programme_are_never_quoted_nor_its_clauses_believed():
    """A client's words stand in the notes of a programme, also in a task's result."""
    said = {"notes": ["The council gave us 9,999 sq ft under 7.7.7."]}
    answers = {
        "programme.propose": {"rows": [said]},
        "task 1": {"notes": ["On a condition: with stilts."], "programme": said},
    }

    def tried(text):
        return asyncio.run(checks.words(Core(), text, list(answers.values()), answers))

    assert tried("See {task 1 notes.0}.") == ("See On a condition: with stilts.", [])
    assert tried("See {programme.propose rows.0.notes.0}.")[0] is None
    assert tried("See {task 1 programme.notes.0}.")[0] is None
    assert tried("It is allowed (7.7.7).")[0] is None


def test_the_areas_of_a_programme_are_areas_and_its_share_is_none():
    from api.agents.figures import AREA, kind_of

    assert kind_of(("totals", "gross_only")) == AREA
    assert kind_of(("comparison", "storeys", "area", "target")) == AREA
    assert kind_of(("programme", "circulation")) is None
    assert kind_of(("comparison", "tolerance")) is None


def test_a_condition_may_be_quoted_and_a_name_or_a_verdict_may_not():
    said, faults = words("On this: {rules.results check.far.trace.used.0.condition}.")
    assert (said, faults) == ("On this: three storeys at most (4.1.1).", [])
    assert words("It is {rules.results name}.")[0] is None
    # A quoted sentence that judges is no more shown than the agent's own.
    said, faults = words("Note: {rules.results check.far.trace.notes.0}.")
    assert said is None and faults[0].startswith(checks.NO_VERDICT)


def test_only_the_age_and_not_the_joining_word_is_said():
    assert figures.not_covered("a girl of 14 and a boy", [{}]) == [
        'You wrote "14", and no check covers it'
    ]


def test_each_takes_the_count_of_the_rooms_before_it():
    reader = Reader(BRIEF, [])
    reader.row(ROWS[1])
    row = reader.out.of[0]
    assert row["count"] == 2
    assert "“each” is taken as 2, from “Two bedrooms of 12”: look at it." in row["notes"]
    alone = Reader("A hall, each with a toilet.", [])
    alone.row({"words": "each with a toilet", "type": "common_toilet", "count": "each"})
    assert alone.out.of[0]["count"] == 1


@pytest.mark.database
def test_a_plot_with_elements_says_why_no_option_was_made(agents):
    """A real model reads the site, sees that it is not empty and stops: no call is refused but
    the one for a programme that is not there."""
    agents.site()
    agents.command(
        {
            "name": "block.add",
            "version": 2,
            "args": {
                "id": "0193d00000007000800000000000000a",
                "parent": "site",
                "name": "Old house",
                "footprint": {"box": {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}},
                "floors": 2,
                "floor_height": 3.0,
                "base_level": 0.0,
            },
        },
        agents.current(),
    )
    looks = [
        says(call("children", id="site"), call("programme.totals")),
        finish("The plot is not empty."),
        finish("The plot is not empty."),
    ]
    agents.script(
        {
            "supervisor": [
                says(call("team.assign", tasks=[task("massing-designer", "House", blocks=1)])),
                says(call("team.finish", recommended=None, summary="Nothing was made.")),
            ],
            "massing-designer": looks,
        }
    )
    run = agents.run()
    assert run["headline"] == (
        "No option was made. The plot already has elements, and a new design is made on an"
        " empty one. Open an empty option and ask again there."
    )
    assert "The last refusal" not in run["tasks"][1]["result"]["findings"][0]


@pytest.mark.parametrize(
    ("brief", "count"),
    [
        ("3 bedrooms, each with a toilet.", 3),
        ("Two bedrooms of 20 sq m each, each with a toilet.", 2),
        # Whose "each" is, is not certain: one is taken, and the row says so.
        ("Two bedrooms and a kitchen, each with a toilet.", 1),
        ("3 bedrooms and 2 studies, each with a toilet.", 1),
        ("3 bedrooms for 2 couples, each with a toilet.", 1),
        ("3 bedrooms, a toilet on each floor.", 1),
    ],
)
def test_each_is_counted_only_where_it_is_certain(brief, count):
    words = brief[brief.rindex(", ") + 2 : -1]
    reader = Reader(brief, [])
    reader.row({"words": words, "type": "common_toilet", "count": "each"})
    assert reader.out.of[0]["count"] == count, reader.out.of[0]


def test_the_same_words_said_twice_are_two_wishes():
    from api.agents.engine import _unread

    request = "A 3 BHK for me and a 3 BHK for my son. 12 toilets for the hall, 2 toilets for us."
    rows = [{"words": "3 BHK"}] * 3 + [{"words": "2 toilets"}]
    made = {
        "number": 1,
        "option_id": "o",
        "run_id": "r",
        "request": "{}",
        "result": json.dumps({"programme": {"added": rows}}),
    }

    class Alone:
        async def fetch(self, *_):
            return [made]

    left = asyncio.run(_unread(Alone(), request, [made]))
    assert left.count("3 BHK") == 1
    assert "12 toilets for the hall" in left and ", 2 toilets" not in left


def test_a_number_beside_a_clause_is_still_checked():
    said, faults = words("Under clause 3.2.2.1 3.7 m of setback is left.")
    assert said is None and "3.7" in faults[0]


def test_what_was_not_looked_at_names_the_thing():
    from api.agents.figures import not_covered

    assert not_covered("we want 3 floors", []) == ['You wrote "3 floors", and no check covers it']


def test_b027_what_permits_the_use_counts_as_an_answer_too():
    """From the check of 2026-12-26: a plot permitted only by a person's answer was not marked."""
    from api.agents import checks

    plain = {"used": [], "unverified": False, "notes": []}
    by = {"used": [{"by_answer": {"question": "least-plot"}}], "unverified": True, "notes": []}
    rule = {"outcome": "pass", "used": 1.0, "trace": plain}

    class Permitted:
        async def ask(self, name, args=None):
            return {"broken": [], "odd": [], "coverage_share": 0.1, "floor_area_ratio": 0.1}

        async def rule_results(self):
            return {
                "check": {
                    "permission": {"outcome": "permitted", "needs": [], "trace": by},
                    **dict.fromkeys(("coverage", "far", "height"), rule),
                    "blocks": [],
                },
                "envelope": None,
                "blocks": [],
                "permission": "",
                "permissible": {"height": {"trace": plain}},
                "sheet": "TEST-A",
                "version": "1",
            }

    found = asyncio.run(checks.verify(Permitted()))
    assert (found["passed"], found["by_answer"], found["unverified"]) == (True, True, True)


def test_b026_f33_a_design_with_too_many_floors_breaks_a_rule():
    """The exit test of B0: four and five floors read "Keeps every rule that was checked", with
    the bye-law's three floors at most as a note only. Five are too many however they are counted."""
    import json
    from pathlib import Path

    from api.agents import checks
    from reports.report_kit import OPTION, ask, block, build

    path = "packs/rule-sheets/up/da-residential-plotted-single-unit.json"
    sheet = json.loads(Path(__file__).parents[2].joinpath(path).read_text("utf-8"))
    outline = [[0.0, 0.0, 0.0], [10.0, 0.0, 0.0], [10.0, 20.0, 0.0], [0.0, 20.0, 0.0]]
    edges = [{"role": r, "road_width": 9.0 if r == "front" else None} for r in ("front", "side")]
    edges += [{"role": r, "road_width": None} for r in ("rear", "side")]

    def verdict(floors: int):
        house = block(1, (5.0, 10.0), (4.0, 4.0), floors)
        project = build(outline, edges, sheet, [house], "Test authority")

        class Drawn:
            async def ask(self, name, args=None):
                return ask(project, name, args or {})

            async def rule_results(self):
                return ask(project, "rules.results", {})

        # The report says it too, beside the height.
        parts = ask(project, "report_data", {"option": OPTION})["sections"]
        items = [i for part in parts for i in part["items"]]
        height = next(i["text"] for i in items if i["id"] == "check.height")
        assert f"an element has {floors} floors" in height
        return asyncio.run(checks.verify(Drawn()))

    [found] = verdict(5)["findings"]
    assert (found["rule"], found["value"], found["limit"]) == ("storeys", 5, 3)
    assert found["clause"] == "3.2.4.1" and "beside a stilt floor" in found["reason"]
    four = verdict(4)
    assert four["findings"] == [] and "three floors at most" in four["odd"][0]
