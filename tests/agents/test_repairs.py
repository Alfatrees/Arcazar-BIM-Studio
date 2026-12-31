"""B0.7 repairs: the faults found in the whole-application review of 2026-12-22 (plan, step 2).
One test at least for each: honest failure, checks before a start, the way back after Keep,
finished work kept, odd designs, figures by reference, and the smaller repairs."""

import json
import time

import pytest
from agent_kit import ATTACH, F2, call, finish, massing, says, task
from api.gateway import fake_prompts

pytestmark = pytest.mark.database

ELEMENT = "0193d00000007000800000000000001e"
NUMBER = {"$from": ["massing.propose", "candidates", 0, "number"]}


def _put(agents, floors=2, height=3.0):
    args = {
        "id": ELEMENT,
        "parent": "site",
        "name": "House",
        "footprint": {"box": {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}},
        "floors": floors,
        "floor_height": height,
        "base_level": 0.0,
    }
    agents.command({"name": "block.add", "version": 2, "args": args})


def _refused(agents, *tasks, request="Design it."):
    """A start that is refused: the error, and proof that no run and no model call was made."""
    path = f"/projects/{agents.project}/agent-runs"
    before = len(agents.a.ok("GET", path)["runs"])
    answer = agents.a("POST", path, json={"request": request, "tasks": list(tasks)})
    assert answer.status_code == 409, answer.text
    assert len(agents.a.ok("GET", path)["runs"]) == before
    assert agents.env.admin("SELECT count(*) AS n FROM app.ai_usage")[0]["n"] == 0
    return answer.json()["error"]


# 1. The truth about failure.


def _planned(*asked):
    tasks = [task(title=f"T{i}", **a) for i, a in enumerate(asked, 1)]
    return says(call("team.assign", tasks=tasks))


READY = says(call("team.finish", recommended=None, summary="Both options are ready."))


def test_nothing_made_is_never_called_ready(agents):
    """Both workers find elements already on the site: each proposal is refused three times."""
    agents.site()
    agents.script(
        {
            "supervisor": [_planned({"blocks": 1}, {"blocks": 2}), READY],
            "massing-designer": [says(call("massing.apply", candidate=1))],
        }
    )
    run = agents.run()
    assert run["state"] == "failed"
    assert run["summary"] is None
    assert run["headline"] == "No option was made."
    assert run["error"]["code"] == "agents.runtime.limit_reached"


def test_one_of_two_made_says_so_and_keeps_the_supervisors_words_back(agents):
    agents.site()
    agents.script(
        {
            "supervisor": [_planned({"blocks": 1}, {"blocks": 2}), READY],
            "massing-designer#1": massing(1, 4),
            "massing-designer#2": [says(call("massing.apply", candidate=1))],
        }
    )
    run = agents.run()
    assert (run["state"], run["summary"]) == ("waiting", None)
    assert run["headline"] == "1 of 2 tasks made an option."


def test_tasks_without_numbers_that_made_nothing_are_never_called_ready(agents):
    """The supervisor leaves out `asked`, as its instructions allow, and both workers idle."""
    agents.site()
    agents.script(
        {"supervisor": [_planned({}, {}), READY], "massing-designer": [finish("It is ready.")]}
    )
    run = agents.run(request="Design it well.")
    assert (run["summary"], run["headline"]) == (None, "No option was made.")
    assert [t["result"]["summary"] for t in run["tasks"][1:]] == [None, None]


def test_a_supervisor_that_gives_out_nothing_claims_nothing(agents):
    agents.site()
    agents.script({"supervisor": [READY]})
    run = agents.run()
    assert (run["state"], run["summary"]) == ("failed", None)
    assert run["headline"] == "No option was made. No agent was given work."
    assert run["not_looked_at"] == []
    assert run["explanation"] is None  # "Both options are ready."


def test_why_no_agent_was_given_work_is_told(agents):
    """Backlog 175: asked for what no agent may do, the supervisor hands out nothing and says why.
    The person reads it, as its own words and never as what came of the work."""
    agents.site()
    why = "I cannot reach another project. Open that project and ask again there."
    agents.script({"supervisor": [says(call("team.finish", summary=why))]})
    run = agents.run(request="Copy the tower of my other project into this one.")
    assert (run["state"], run["summary"], run["error"]) == ("failed", None, None)
    assert run["headline"] == "No option was made. No agent was given work."
    assert run["explanation"] == why


def test_what_is_false_in_the_reason_is_not_shown(agents):
    agents.site()
    false = "The design complies with the bye-laws and has 5,000 m2 of floor area."
    agents.script({"supervisor": [says(call("team.finish", summary=false))]})
    run = agents.run()
    assert (run["state"], run["explanation"]) == ("failed", None)


@pytest.mark.parametrize(
    ("words", "shown"),
    [
        ("I made two towers and both keep every rule.", False),
        ("The design is ready and meets the bye-laws.", False),
        ("The agents have placed the tower.", False),
        ("You asked for 5 floors in another project, which I cannot reach.", True),
        ("I made no change: the request names an element that is not in this project.", True),
        ("Nothing was changed. Only a person may approve an option.", True),
        ("You asked for 5 floors; 9 would fit.", False),  # 9 is nobody's figure
        ("You asked for 5 towers.", False),  # 5 was of floors
        ("You asked for a 5-storey tower, which I cannot copy.", True),
        ("Your tower has 5 floors.", False),  # asked for, and not made
        ("A tower has been added.", False),
        ("I successfully made two towers.", False),
        ("I copied the tower.", False),
        ("Two towers now stand on the plot.", False),
        ("I made two towers, no rule is broken.", False),
        ("The option is ready, with no rule broken.", False),
        ("The rules are kept.", False),
        ("The tower was created by a person, so I leave it.", True),
        ("I have finished reading the request, and it concerns another project.", True),
        ("An option meets the rules only when the core says so.", True),
        ("No option was made, because this needs a person.", True),
    ],
)
def test_the_reason_claims_no_work_and_may_repeat_the_request(agents, words, shown):
    agents.site()
    agents.script({"supervisor": [says(call("team.finish", summary=words))]})
    run = agents.run(request="Make the tower of my other project 5 floors high.")
    assert (run["state"], run["explanation"]) == ("failed", words if shown else None)


def test_a_single_task_that_made_nothing_is_not_recommended(agents):
    agents.site()
    agents.script({"massing-designer": [finish("The option is ready.")]})
    run = agents.run(task(blocks=1))
    assert (run["summary"], run["headline"]) == (None, "No option was made.")
    [t] = run["tasks"]
    assert (t["recommended"], t["result"]["summary"]) == (False, None)
    assert t["result"]["findings"] == ["Nothing was changed, so what was asked for is not there"]


def test_an_adviser_that_changed_nothing_is_said_to_have_changed_nothing(agents):
    agents.site()
    agents.script({"rule-adviser": [finish("I corrected the design and it is ready.")]})
    run = agents.run(task(agent="rule-adviser"))
    assert (run["headline"], run["summary"]) == ("Nothing was changed.", None)
    # What it says is kept apart, as the agent's own words and never as what came of the work.
    result = run["tasks"][0]["result"]
    assert result["summary"] is None
    assert result["explanation"] == "I corrected the design and it is ready."


def test_why_nothing_could_be_made_is_said_in_the_cores_words(agents):
    """The candidate it takes was never proposed, and the refusal says so."""
    agents.site()
    tried = says(call("massing.apply", candidate=1))
    agents.script({"massing-designer": [tried, finish("The rules leave no room.")]})
    run = agents.run(task(blocks=1))
    told = agents.log("massing-designer")[0]["error"]["message"].rstrip(".")
    [found] = run["tasks"][0]["result"]["findings"]
    assert found == (
        f"Nothing was changed, so what was asked for is not there. The last refusal: {told}"
    )


def test_the_cores_reason_stands_before_a_call_that_was_wrongly_made(agents):
    """Asked in words on a site with an element: the core says why, then the agent sends a call
    without its number. Found in the try-out of 2026-12-23."""
    agents.site()
    _put(agents)
    wrong = says(call("massing.apply", candidate=None))
    steps = [
        says(call("massing.propose", blocks=1, floors=4, share=1.0)),
        wrong,
        finish("None fits."),
    ]
    end = says(call("team.finish", recommended=None, summary="None."))
    agents.script({"supervisor": [_planned({"blocks": 1}), end], "massing-designer": steps})
    [found] = agents.run()["tasks"][1]["result"]["findings"]
    assert "The last refusal: The site already has elements" in found


def test_an_option_that_misses_the_request_is_not_called_ready(agents):
    """2 elements of 3 floors were asked for, and 1 of 4 is made."""
    agents.site()
    words = says(call("team.finish", recommended=1, summary="It meets the request."))
    agents.script(
        {
            "supervisor": [_planned({"blocks": 2, "floors": 3}), words],
            "massing-designer": massing(1, 4),
        }
    )
    run = agents.run(request="2 elements of 3 floors")
    assert (run["state"], run["summary"]) == ("waiting", None)
    assert run["headline"] == "1 option was made."
    result = run["tasks"][1]["result"]
    assert result["findings"] and result["summary"] is None


def test_an_option_that_breaks_a_rule_has_no_words_of_praise(agents):
    """6 floors of 3 m are 18 m of 15 m, and nothing was asked for in figures."""
    agents.site()
    steps = massing(1, 4, summary="The design meets every rule.")
    element = {"$from": ["children", 0, "id"]}
    more = [
        says(call("children", id="site")),
        says(call("object.set_parameter", id=element, name="floors", value=6)),
    ]
    agents.script({"massing-designer": [*steps[:3], *more, *steps[3:]]})
    run = agents.run(task())
    result = run["tasks"][0]["result"]
    assert "Height is over the limit" in result["findings"]
    assert (run["summary"], result["summary"]) == (None, None)


def test_a_broken_rule_comes_with_its_figures_and_clause(agents):
    """7 floors of 3 m are 21 m, over the 15 m of TEST-A."""
    agents.site()
    _put(agents, floors=7)
    agents.script({"rule-adviser": [says(call("option.check")), finish("It was checked.")]})
    result = agents.run(task(agent="rule-adviser"))["tasks"][0]["result"]
    assert result["findings"] == ["Height is over the limit"]
    assert result["reasons"] == ["21.00 m, and 15.00 m is allowed (clause T-height.max)"]


# 2. What is missing is said at once, before any model is asked.


def test_a_start_that_cannot_work_is_refused_before_any_model_call(agents):
    agents.script({"massing-designer": massing(1, 4)})
    no_plot = _refused(agents, task())
    assert no_plot["code"] == "agents.runtime.not_ready"
    assert no_plot["message"] == "No bye-law governs this project yet"
    agents.command(F2)
    for wanted in ([task()], [task(agent="rule-adviser")], []):
        assert _refused(agents, *wanted)["message"] == "No bye-law governs this project yet"
    agents.command(ATTACH)
    side = {"index": 0, "role": "side", "road_width": None}
    agents.command({"name": "site.set_edge", "version": 1, "args": side})
    for wanted in ([task()], []):
        assert _refused(agents, *wanted)["message"].startswith("Mark the edge that faces the road")
    front = {"index": 0, "role": "front", "road_width": 12.0}
    agents.command({"name": "site.set_edge", "version": 1, "args": front})
    _put(agents)
    said = _refused(agents, task())["message"]
    assert (
        said == "The site already has elements. Delete them first: this work needs an empty site."
    )
    # The adviser reads what is there, so it may start.
    agents.script({"rule-adviser": [says(call("option.check")), finish("Nothing is broken.")]})
    assert agents.run(task(agent="rule-adviser"))["state"] == "finished"


def test_b026_a_start_without_a_bye_law_names_what_is_missing(agents):
    """So that the chat can lead to it (backlog 165)."""
    agents.script({"massing-designer": massing(1, 4)})
    for wanted in ([task()], []):
        assert _refused(agents, *wanted)["details"] == {"module": "core.rules.no_sheet"}


def test_a_bye_law_without_a_plot_is_said_to_miss_its_plot(agents):
    agents.command(ATTACH)
    for wanted in ([task()], [task(agent="rule-adviser")], []):
        error = _refused(agents, *wanted)
        assert error["code"] == "agents.runtime.not_ready"
        assert "plot" in error["message"].lower()


# 3. Keep can be taken back.


def test_after_keep_the_earlier_option_can_be_taken_back(agents):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    before = agents.current()
    run = agents.run(task(blocks=1, floors=4))
    assert agents.act(run["id"], "back").json()["error"]["code"] == "agents.runtime.not_waiting"
    option = agents.act(run["id"], "keep", task=1).json()["option"]
    assert agents.current() == option != before
    assert agents.shown(run["id"])["can_go_back"] is True
    back = agents.act(run["id"], "back")
    assert back.status_code == 200, back.text
    assert back.json()["option"] == before == agents.current()
    # The agents' option is offered again, and can be kept again.
    shown = agents.shown(run["id"])
    assert (shown["state"], shown["can_go_back"]) == ("waiting", False)
    assert agents.act(run["id"], "keep", task=1).status_code == 200
    assert agents.current() == option


def test_the_way_back_is_closed_once_another_option_is_current(agents):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    first = agents.run(task(blocks=1, floors=4))
    second = agents.run(task(blocks=1, floors=4))
    kept = agents.act(first["id"], "keep", task=1).json()["option"]
    agents.act(second["id"], "keep", task=1, confirm=True)
    assert agents.shown(first["id"])["can_go_back"] is False
    assert agents.act(first["id"], "back").status_code == 409
    # Back to the option that was current when the second was kept, where work may have gone on.
    assert agents.act(second["id"], "back").json()["option"] == kept == agents.current()
    assert agents.shown(first["id"])["can_go_back"] is True


def test_discard_asks_when_a_person_worked_on_an_option(agents):
    """Kept, worked on by hand, taken back: only this run still leads to that work."""
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    run = agents.run(task(blocks=1, floors=4))
    option = agents.act(run["id"], "keep", task=1).json()["option"]
    edge = {"index": 1, "role": "side", "road_width": None}
    agents.command({"name": "site.set_edge", "version": 1, "args": edge})
    assert agents.act(run["id"], "back").status_code == 200
    asked = agents.act(run["id"], "discard")
    assert asked.json()["error"]["code"] == "agents.runtime.confirm_needed"
    assert asked.json()["error"]["details"]["reasons"] == [
        "You changed “A massing” yourself. Discarded, it cannot be opened again"
    ]
    assert agents.shown(run["id"])["state"] == "waiting"
    assert agents.act(run["id"], "keep", task=1, confirm=True).json()["option"] == option
    assert agents.act(run["id"], "back").status_code == 200
    assert agents.act(run["id"], "discard", confirm=True).status_code == 200
    assert agents.shown(run["id"])["state"] == "discarded"


# 4. Finished work is not lost with the step that failed.


@pytest.mark.parametrize("how", ["model", "cap"])
def test_what_was_made_before_a_fault_can_be_kept_and_says_it_is_not_finished(agents, how):
    agents.site()
    steps = massing(1, 4)
    agents.script({"massing-designer": [*steps[:3], {"fail": True}] if how == "model" else steps})
    before = agents.current()
    run = agents.start(task(blocks=1, floors=4))
    agents.work(**({} if how == "model" else {"run_tokens": 1200}))
    run = agents.shown(run)
    [t] = run["tasks"]
    assert (t["state"], run["state"]) == ("failed", "waiting")
    assert run["headline"] == "The work stopped before it was finished. What was made can be kept."
    assert t["recommended"] is False
    result = t["result"]
    assert (result["incomplete"], result["summary"]) == (True, None)
    assert result["figures"]["elements"] == 1
    assert [c["tool"] for c in result["changes"]] == ["massing.apply"]
    asked = agents.act(run["id"], "keep", task=1)
    reasons = asked.json()["error"]["details"]["reasons"]
    assert reasons[0] == f"This work is not finished. {t['error']['message'].rstrip('.')}"
    assert agents.current() == before
    assert agents.act(run["id"], "keep", task=1, confirm=True).status_code == 200
    assert agents.current() == t["option"]
    # Kept and taken back, it is still not what the agents recommend.
    assert agents.act(run["id"], "back").status_code == 200
    assert agents.shown(run["id"])["tasks"][0]["recommended"] is False


# 5. Odd designs are flagged, and Keep asks first.


def test_low_floors_are_noted_and_keep_asks(agents):
    """5 floors of 2.40 m are 12 m: inside every rule, and unusually low."""
    agents.site()
    steps = massing(1, 5)
    steps[1]["calls"][0]["arguments"]["floor_height"] = 2.4
    agents.script({"massing-designer": steps})
    run = agents.run(task(blocks=1, floors=5))
    [t] = run["tasks"]
    assert (t["result"]["passed"], t["attempt"]) == (True, 1)
    [odd] = t["result"]["odd"]
    assert odd.endswith("has floors 2.40 m high; below 2.75 m is unusually low")
    asked = agents.act(run["id"], "keep", task=1)
    assert asked.json()["error"]["details"]["reasons"] == [odd]


def test_a_wish_nobody_checked_is_named(agents):
    """The supervisor passes on the floors and leaves out the 5 m."""
    agents.site()
    agents.script(
        {
            "supervisor": [
                _planned({"blocks": 1, "floors": 4}),
                says(call("team.finish", recommended=1, summary="It is ready.")),
            ],
            "massing-designer": massing(1, 4),
        }
    )
    run = agents.run(request="1 element of 4 floors, 5 m from the neighbour")
    assert run["not_looked_at"] == ['You wrote "5 m", and no check covers it']
    asked = agents.act(run["id"], "keep", task=1)
    assert asked.json()["error"]["details"]["reasons"] == run["not_looked_at"]
    plain = agents.run(request="1 element of 4 floors")
    assert plain["not_looked_at"] == []


# 6. Figures come from the core.


def test_a_figure_is_pointed_at_and_the_core_writes_it(agents):
    """1 element of 21.20 x 21.20 m = 449.44 m2 on 1,200 m2: 37.5% of the plot, 12 m high."""
    agents.site()
    text = (
        "It covers {option.check shares.coverage} of the plot with {massing.propose"
        " candidates.0.floor_area} of floors, {option.check used.height} high."
    )
    agents.script({"massing-designer": massing(1, 4, summary=text)})
    result = agents.run(task(blocks=1, floors=4))["tasks"][0]["result"]
    assert result["findings"] == []
    assert result["summary"] == (
        "It covers 37.5% of the plot with 1,797.76 m² of floors, 12.00 m high."
    )


def test_a_pointer_to_nothing_is_a_finding_and_is_never_shown(agents):
    agents.site()
    text = "It covers {option.check shares.roof}."
    agents.script({"massing-designer": massing(1, 4, summary=text)})
    result = agents.run(task(blocks=1, floors=4))["tasks"][0]["result"]
    assert result["summary"] is None
    assert result["findings"] == [
        "The summary points to option.check shares.roof, which no answer holds"
    ]


def test_a_true_figure_passes_and_a_figure_in_the_wrong_unit_does_not():
    from api.agents.checks import wrong_figures

    core = [
        {
            "shares": {"coverage": 0.375, "floor_area_ratio": 1.5},
            "check": {"coverage": {"used": 480.0}, "height": {"used": 12.0}},
        }
    ]
    assert wrong_figures("37.5% of the plot, 480 m², 12 m high, ratio 1.5", core) == []
    # In feet: 480 m2 are 5,166.7 ft2 and 12 m are 39.4 ft.
    assert wrong_figures("5,166.7 ft² and 39.4 ft high", core) == []
    assert wrong_figures("480 m high, 12 m² wide, 480%", core) == ["480", "12", "480"]


def test_what_the_bye_law_allows_is_known_by_its_kind():
    """40% of coverage is a share, whatever the answer around it is called."""
    from api.agents.checks import wrong_figures

    used = [{"key": "coverage.max", "value": 0.4, "clause": "T-coverage.max"}]
    high = [{"key": "height.max", "value": 15.0, "clause": "T-height.max"}]
    limits = {
        "coverage_area": {"value": 480.0, "trace": {"used": used}},
        "height": {"value": 15.0, "trace": {"used": high}},
    }
    assert wrong_figures("40% coverage, 480 m², up to 15 m high", [limits]) == []
    assert wrong_figures("0.4 m² of coverage", [limits]) == ["0.4"]
    broken = {"findings": [{"rule": "far", "limit": 1800.0, "value": 2800.0}], "floors": 4}
    assert wrong_figures("2,800 m² on 4 floors", [broken]) == []
    assert wrong_figures("2,800 m high, 4 m high", [broken]) == ["2,800", "4"]


def test_a_pointer_carries_its_unit_and_a_broken_one_is_never_shown(agents):
    """7 floors of 10 x 8 m: 80 m2 of 1,200 m2 is 6.7%, and 21 m of 15 m."""
    agents.site()
    _put(agents, floors=7)
    look = says(call("option.check"), call("site_totals"), call("rules.permissible"))
    good = (
        "{option.check findings.0.value} of {option.check findings.0.limit}, on"
        " {site_totals ground_coverage}."
    )
    tools = ["option.check", "site_totals", "rules.permissible"]
    body = {"name": "Reader", "purpose": "Reads figures.", "tools": tools}
    agents.a.ok("POST", f"/projects/{agents.project}/agents", json=body)
    agents.script({"reader": [look, finish(good)]})
    result = agents.run(task(agent="reader"))["tasks"][0]["result"]
    assert result["summary"] == "21.00 m of 15.00 m, on 6.7%."
    agents.script({"rule-adviser": [look, finish("It covers {option.check shares.coverage }.")]})
    result = agents.run(task(agent="rule-adviser"))["tasks"][0]["result"]
    assert result["summary"] is None
    assert result["findings"][-1] == (
        "The summary points to option.check shares.coverage, which no answer holds"
    )


def test_a_wish_is_covered_only_by_a_check_of_its_kind():
    from api.agents.checks import not_covered

    assert not_covered("3 floors, 3 m from the neighbour", [{"floors": 3}]) == [
        'You wrote "3 m", and no check covers it'
    ]
    assert not_covered("a house 1 m from the wall", [{}]) == [
        'You wrote "1 m", and no check covers it'
    ]
    assert not_covered("1 element, 100 m2 each", [{"blocks": 1}]) == [
        'You wrote "100 m²", and no check covers it'
    ]
    assert not_covered("3 floors, a 3-metre setback", [{"floors": 3}]) == [
        'You wrote "3-metre", and no check covers it'
    ]
    covered = [{"blocks": 1, "floors": 4, "least_share": 0.8}]
    assert not_covered("1 element of 4 floors, 80% of the area", covered) == []


def test_a_number_of_floors_is_only_ever_a_number_of_floors():
    from api.agents.checks import wrong_figures

    core = [
        {
            "elements": [{"floors": 4, "height": 12.0, "coverage": 449.44}],
            "shares": {"coverage": 0.998},
            "figures": {"elements": 1},
        }
    ]
    assert wrong_figures("1 element of 4 floors, a 4-storey house 12 m high", core) == []
    for false in ("12 floors", "12 storeys", "449 rooms", "100 floors", "1 floor", "4 elements"):
        assert wrong_figures(f"It has {false}.", core) == [false.split()[0]], false


def test_figures_in_words_are_figures():
    from api.agents.checks import not_covered, wrong_figures

    core = [{"floors": 4, "coverage": 480.0, "height": 12.0}]
    good = "Four floors, twelve metres high, on four hundred and eighty square metres."
    assert wrong_figures(good, core) == []
    assert wrong_figures("Twelve floors of nine thousand square metres", core) == [
        "Twelve",
        "nine thousand",
    ]
    # Words that count nothing are no figures.
    assert wrong_figures("One of them faces the road, and no one is over a limit.", core) == []
    assert not_covered("Four floors, five metres from the wall", [{"floors": 4}]) == [
        'You wrote "five metres", and no check covers it'
    ]


FOUR = [
    {
        "floors": 4,
        "coverage": 449.44,
        "height": 12.0,
        "shares": {"floor_area_ratio": 2.25},
        "figures": {"floor_area": 1797.76, "elements": 1},
    }
]


@pytest.mark.parametrize(
    "words",
    [
        "12 levels",
        "12 flats",
        "12 habitable upper floors",
        "449 homes",
        "12 parking bays",
        "Twelve levels",
        "twelve flats",
        "Ground plus four floors",
        "Remove nine floors",
    ],
)
def test_a_figure_is_not_lent_to_another_thing(words):
    from api.agents.checks import wrong_figures

    assert len(wrong_figures(f"It has {words}.", FOUR)) == 1


@pytest.mark.parametrize(
    "words",
    [
        "A 2.25 floor area ratio",
        "1,797.76 total floor area",
        "1,797.76 m² of floor area on 4 levels",
        "Ground plus three floors",
        "Ground + 3 floors, 12.00 of 12 m",
        "Remove one floor to meet the height",
        "One of the edges faces the road",
    ],
)
def test_everyday_words_with_true_figures_pass(words):
    from api.agents.checks import wrong_figures

    assert wrong_figures(f"{words}.", FOUR) == []


def test_a_long_run_of_blanks_does_not_slow_the_check():
    from api.agents.checks import not_covered, wrong_figures

    text = ("ground" + "\t" * 50_000 + "4 ") * 4 + "one hundred " * 5_000
    started = time.perf_counter()
    wrong_figures(text, FOUR)
    not_covered(text, [{"floors": 4}])
    assert time.perf_counter() - started < 2


def test_which_titles_a_task_may_have():
    from api.agents.figures import not_asked

    asked = {"blocks": 2, "floors": 4}
    for good in ("Option 1", "Scheme 3", "Task 2", "Two elements, G+3", "Low 4-storey", "A2"):
        assert not_asked(good, asked) is None, good
    assert not_asked("One element", {"floors": 4}) is None
    for bad in ("Twelve levels", "Nine flats", "4 blocks", "2 floors", "G+4"):
        assert not_asked(bad, asked) is not None, bad


def test_the_supervisor_cannot_call_ready_what_an_adviser_left_as_it_was(agents):
    agents.site()
    asked = says(call("team.assign", tasks=[task(agent="rule-adviser")]))
    end = says(call("team.finish", recommended=None, summary="It was corrected and is ready."))
    words = "The front is too narrow for the height."
    agents.script({"supervisor": [asked, end], "rule-adviser": [finish(words)]})
    before = len(fake_prompts())
    run = agents.run()
    assert (run["headline"], run["summary"]) == ("Nothing was changed.", None)
    # What the adviser explained reaches the supervisor all the same.
    assert any(words in p for p in fake_prompts()[before:])


def test_a_title_holds_no_figure_that_was_not_asked(agents):
    """The supervisor names a task: its words head the card and name the option (R7)."""
    agents.site()
    bad = says(call("team.assign", tasks=[task(title="3,000 m² on 4 floors", blocks=1, floors=4)]))
    good = says(call("team.assign", tasks=[task(title="A house of 4 floors", blocks=1, floors=4)]))
    end = says(call("team.finish", recommended=1, summary="Look at it."))
    agents.script({"supervisor": [bad, good, end], "massing-designer": massing(1, 4)})
    run = agents.run()
    assert [t["title"] for t in run["tasks"][1:]] == ["A house of 4 floors"]
    told = agents.log("supervisor")[0]["error"]["message"]
    assert told == "The title says 3,000 m², which is not among the figures asked for."


# 7. The smaller repairs.


def test_keep_asks_with_the_figures_and_the_clause(agents):
    """5 floors of 3 m are 15 m; a sixth is put on, and Keep says by how much it is over."""
    agents.site()
    steps = massing(1, 4)
    element = {"$from": ["children", 0, "id"]}
    raised = call("object.set_parameter", id=element, name="floors", value=6)
    script = [*steps[:3], says(call("children", id="site")), says(raised), finish("It is made.")]
    agents.script({"massing-designer": script})
    run = agents.run(task())
    asked = agents.act(run["id"], "keep", task=1).json()["error"]["details"]["reasons"]
    assert (
        "Height is over the limit: 18.00 m, and 15.00 m is allowed (clause T-height.max)" in asked
    )


def test_an_option_changed_since_its_check_says_so(agents):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    run = agents.run(task(blocks=1, floors=4))
    assert run["tasks"][0]["changed_since"] is False
    agents.act(run["id"], "keep", task=1)
    zone = {"id": ELEMENT, "parent": "site", "name": "Garden", "use": "x"}
    agents.command({"name": "zone.add", "version": 1, "args": zone})
    agents.act(run["id"], "back")
    assert agents.shown(run["id"])["tasks"][0]["changed_since"] is True


def test_an_option_that_cannot_be_checked_takes_nothing_from_the_others(agents, monkeypatch):
    from api.agents import engine

    async def broken(*_):
        raise RuntimeError("planted")

    agents.site()
    steps = massing(1, 4)
    agents.script(
        {
            "supervisor": [_planned({"blocks": 1}, {"blocks": 1}), READY],
            "massing-designer#1": steps,
            "massing-designer#2": [*steps[:3], {"fail": True}],
        }
    )
    monkeypatch.setattr(engine, "_keep_unfinished", broken)
    run = agents.run()
    assert (run["state"], run["headline"]) == ("waiting", "1 of 2 tasks made an option.")


def test_a_fourth_run_at_once_is_refused_in_the_whole_account(agents):
    from server_kit import create_project

    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    runs = [agents.start(task()) for _ in range(2)]
    first, agents.project = agents.project, create_project(agents.a, "Second")
    agents.site()
    runs.append(agents.start(task()))
    agents.script({"massing-designer": massing(1, 4)})
    path = f"/projects/{agents.project}/agent-runs"
    answer = agents.a("POST", path, json={"request": "x", "tasks": [task()]})
    assert answer.status_code == 409
    assert answer.json()["error"]["code"] == "agents.runtime.busy"
    agents.project = first
    agents.act(runs[0], "stop")
    agents.work()
    assert agents.start(task())


def test_another_accounts_runs_take_no_place(agents):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    for _ in range(3):
        agents.start(task())
    other = agents.person("agents-other")
    mine, agents.a = agents.a, other
    try:
        from server_kit import create_project

        agents.project = create_project(other, "Other")
        agents.site()
        assert agents.start(task())
    finally:
        agents.a = mine


def test_an_option_that_ends_as_it_began_is_not_offered(agents):
    """The element is put in and deleted again."""
    agents.site()
    element = {"$from": ["children", 0, "id"]}
    undone = [
        *massing(1, 4)[:3],
        says(call("children", id="site")),
        says(call("object.delete", id=element)),
        finish("Nothing fits as you want it."),
    ]
    agents.script({"massing-designer": undone})
    run = agents.run(task())
    assert run["tasks"][0]["option"] is None
    assert (run["state"], run["headline"]) == ("finished", "No option was made.")


def test_refusals_of_one_step_count_once(agents):
    """Four refused calls in the first step are one mistake; the work goes on."""
    agents.site()
    wrong = [call("massing.apply", candidate=1) for _ in range(4)]
    agents.script({"massing-designer": [says(*wrong), *massing(1, 4)]})
    t = agents.run(task(blocks=1, floors=4))["tasks"][0]
    assert (t["state"], t["result"]["passed"]) == ("done", True)


def test_v17_the_way_back_reaches_no_other_project(agents):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    run = agents.run(task(blocks=1, floors=4))
    agents.act(run["id"], "keep", task=1)
    other = agents.person("agents-b")
    answer = other("POST", f"/projects/{agents.project}/agent-runs/{run['id']}/back")
    assert answer.status_code == 404
    assert json.dumps(run["id"]) not in answer.text
