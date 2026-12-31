"""V23 of B0.18 (R32, D-119 item 4): the screen-test rule.

A browser test sets up its state through the screen, as a person would. This scan reads every
file of `apps/web/tests/`, at any depth, that Playwright's default `testMatch` runs (`.spec` or
`.test`, `.ts`, `.js` and their variants), and the helpers of the folder they import; follows the
helpers' calls; and reports, by file and line, every reach past the screen that R32 does not
allow. A reach made inside a helper is reported at the line of the spec file that calls the
helper, with the chain of helpers it went through.

The scan fails closed: what it cannot follow is reported as not readable, at its file and line,
not passed. That is a default or namespace import of a helper, an import run for what it does on
loading or while the test runs, a re-export, an import from outside the folder and `src`, a name
imported from a helper that is not one of its functions or values, and a class. Requests are
looked for on any receiver for the methods that change things, and through `XMLHttpRequest`,
`sendBeacon` and a context not of `browser`; a request path must be one whole literal. Routes are
looked for on any receiver, and an answer (`fulfill`) outside a route's own handler is reported.
A page script must be written as a function (or name one the scan follows); one run from text
(`addScriptTag`, `eval`, `new Function`), a saved browser state (`storageState`) and a storage
used under another name are reported, and so are `setContent`, `Function`, any `eval`, a timer
given anything but a function written out or the first parameter of the `new Promise` executor
it sits in (D-130), `insertAdjacentHTML`, `fetch` named without a call, and a member named by a
string,
except on a `const` object literal declared at the top level of the same file (a data table)
whose name is not declared again or taken as a parameter there. A `get` or `head` on any
receiver to an `/api/` or `/dev/` path that is not an allowed read is reported.
Code that runs when a file is imported is scanned: top-level statements, and the code of a
top-level value made by a call (`T.f(…)` and `T["k"](…)` are calls), with the functions
passed to that call. A function written or
named as a value in a table is not called on import; it is followed where a test calls it. From the application's source only types and the
values of `SOURCE_VALUES` may be imported. The Playwright configuration is scanned for reaches
too, and may not hold `globalSetup`, `globalTeardown`, `dependencies` or `storageState`; by D-130
it may read Playwright's device table by name (`devices["…"]`), and its `env` may hold only
`SIGN_IN_ENV`, the test sign-in's build switch; `process.env` may only be read, and the web
server's command is written once, as `command:` with the text of `WEB_SERVER_COMMAND`. A call through a key that is not written out
(`request[method](…)`) is reported, and so are `eval`, `Function` and a timer given text as
members (`globalThis.eval`). Each call site counts, inside helpers too: a helper that calls
another twice counts its reaches twice. Counts on the allow-list are of
call sites written in the tests and helpers (two calls on one line are two), not of calls made at
run time.

How the TypeScript is read. No parser library: comments, strings, template text and regular
expressions are first blanked out (lengths and lines kept), so the searches below see only code.
Functions are the top-level `function` declarations and `const` (or `let`) values of a file,
such as an arrow function or a table of checks; a function's reaches are its own and those of every known function it names (a call, or a function
passed by name, as `page.evaluate(storedRecords)`), whichever branch it is in.

How tests and titles are found. A test is `test("title", …)` (also `test.only`, `test.skip`,
`test.fixme`, `test.fail`, `test.slow` with a written title); `test.describe("title", …)` nests.
A test's title is its describes' titles and its own joined by " › ", as Playwright's reporter
prints them; a title written as a template keeps its `${…}` as written. A reach in a
`test.beforeEach`/`afterEach`/`beforeAll`/`afterAll` hook counts for every test in the hook's
scope, at the hook's line. An allow-list entry matches a test when its file and its title are
equal to the test's, character for character.
"""

from __future__ import annotations

import bisect
import os
import re
import shutil
import time
from dataclasses import dataclass
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
TESTS = ROOT / "apps/web/tests"
SPEC = ROOT / "docs/specs/B0/B0.18-tryout-repairs-and-sitting.md"
CONFIG = ROOT / "apps/web/playwright.config.ts"
# The values a test may import from the application's source (`apps/web/src/`); types may come
# from anywhere in it. `laterOf` (B0.6 module J) reads the same registry: whether a control's
# phase has arrived; it touches no page.
SOURCE_VALUES = {"shell/commands": {"control", "controls", "laterOf", "RIBBON_TABS"}}
# The one `env` entry the Playwright configuration may hold: the test sign-in's build switch
# (R32's sign-in (c), D-130).
SIGN_IN_ENV = ("VITE_SIGN_IN", "development")
# The web server's command, pinned to today's text: a flag added to it (such as `--local`, the
# permanent database) is reported.
WEB_SERVER_COMMAND = (
    "pnpm run build-dev && uv run --no-sync python ../../tests/web/server/harness.py"
    " --port ${port} --web dist-dev"
)

# (a) The named reads of the page link (`apps/web/src/state/pageLink.ts`).
READS = (
    "project",
    "query",
    "stateHash",
    "worker",
    "selection",
    "plan.toScreen",
    "plan.camera",
    "plan.drawingBytes",
    "view3d.objects",
    "view3d.camera",
    "view3d.objectCount",
    "view3d.drawingBytes",
)
# (b) the two read-only server requests, (c) the sign-in, (d) an empty project and a prepared
# model (D-131 item 5).
ALLOWED_REQUESTS = (
    "GET /api/v1/projects/{id}/state",
    "GET /api/v1/projects/{id}/history",
    "POST /dev/sign-in",
    "POST /api/v1/projects",
    "POST /dev/fixture",
)
TRYOUT = tuple(
    f"{name}.spec.ts"
    for name in (
        "tryout-a",
        "tryout-b",
        "tryout-c",
        "map",
        "plot-typed",
        "plot-trace",
        "plot-corners",
        "plot-dxf",
        "plan",
        "sketch",
        "views",
        "typed-values",
        "element-questions",
        "elements-table",
        "programme",
        "planning",
        "units",
        "switch",
        "two-projects",
        "rooms-by-hand",
        "rules",
        "reports",
        "unfinished",
        "report-v14",
        # B0.7: the Arcazar AI panel.
        "arcazar-ai",
    )
)
NOT_TRYOUT = tuple(
    f"{name}.spec.ts"
    for name in (
        "layout",
        "command-line",
        "controls",
        "signin",
        "open-failure",
        "smoke",
        "canvas-screens",
        "smooth",
        "massing",
        "no-graphics",
        "large",
        "offline",
        "worker",
        "hello",
        "design-system",
        "themes",
        "project-number",
        "save-retry",
        # B0.14 V18 (D-140 item 7): a planted fault, another engine on the server.
        "engine-handshake",
        "rules-timing",
        "rules-switch",
        "rules-hand-and-script",
        "reports-switch",
        # B0.19 V9: a planted fault in a site form holding typed values.
        "unfinished-fault",
        # B0.21: labels measured on prepared plans, and a planted fault in their layer.
        "annotations",
        # B0.7: Arcazar AI switched off, and a planted fault in its panel.
        "ai-switch",
        # B0.7 V23: calls from another program.
        "outside-assistant",
        # B0.23: repairs measured on the screens, and the drawings opened as pages.
        "foundation",
        "drawings",
        "parts",
        "one-layout",
        "pictures",
        # B0.9: faults planted in a throw-away database, and in the panel itself.
        "issues",
        # B0.24: the new screen, measured on prepared models.
        "new-look",
        "new-frame",
        "new-panels",
        "new-parameters",
        "new-labels",
        "new-chat",
        "new-settings",
        "agents-page",
        "unsent-change",
        "new-real-project",
        # B0.27: the sides of a plot, with bends of exact angles.
        "new-sides",
        # B0.27: the open questions of the bye-law, and an order in English.
        "new-questions",
        # B0.28: views, sections, four windows and layers, measured on prepared models.
        "new-views",
        "new-layers",
        "views-timing",
        # B0.29: the table of agents and tools, on a prepared project.
        "new-permissions",
        "new-servers",
        "new-privacy",
        "new-keys",
        "new-all-settings",
        # B0.26 part 7: every control of the checklist, on prepared models and planted faults.
        "new-controls",
        "new-controls-drawing",
        "new-controls-panels",
        "new-controls-issues",
        # B0.26 part 9: what a fresh reader missed in older tests.
        "new-closing",
        # B0.24 V3, V4, V6 and V7 (D-210): every state of every part, measured.
        "new-inspection",
    )
)


@dataclass(frozen=True)
class Exempt:
    """One allow-list entry. With `only`, the entry exempts only reports of those kinds, at most
    `count` of them (None: any number); those reached directly in the test are taken first.
    Counts are of call sites written in the test and its helpers, not of calls made at run time."""

    file: str
    title: str
    reason: str
    only: tuple[str, ...] | None = None
    count: int | None = None


_PLANTED = (
    "A project with the faults of B0.9 section 8, planted in a throw-away database as the "
    "server's tests plant them (`POST /dev/planted`): no screen makes a fault."
)
_MEASURE = "A measurement test (a file that is not a try-out path, R32)"
_AI_STATE = (
    "A state of the AI that no screen can make (B0.24 V23): what the server has set up for the "
    "account, or the answer of a stand-in for the owner's own plan, which no test uses"
)
ALLOW: tuple[Exempt, ...] = (
    # Files that are not try-out paths (R32): measurements, planted faults, control coverage, the
    # link and the cache. A test of these files whose only reach is the storage clear of
    # `openWorkspace` is not listed: R32 removes that clear.
    Exempt(
        "canvas-screens.spec.ts",
        "screens of the plan, the 3D view and the panels: ${theme}",
        f"{_MEASURE}: screenshots of a scene set through the link and selected through it.",
    ),
    Exempt(
        "command-line.spec.ts",
        "V25: the command line lists every action with its author, and selects on click",
        "The link and an agent's command (`/dev/agent-command`) are the authors the command line "
        "must list: they are the event under test (file not a try-out path).",
    ),
    Exempt(
        "controls.spec.ts",
        '${c.id} (${kind ?? ""}) shows its effect',
        "Control coverage (file not a try-out path): each check sets the one scene its control "
        "needs through the link, so that every control of the screen is tested on its own.",
    ),
    Exempt(
        "controls.spec.ts",
        "every working control has an effect check, and every check a working control",
        "Control coverage (file not a try-out path): it names the table of effect checks to "
        "compare it with the controls; it runs none of them.",
    ),
    Exempt(
        "large.spec.ts",
        "V19: 5,000 boxes over 20 levels open, and the 3D view turns within the thresholds",
        f"{_MEASURE}: 5,000 boxes are sent to the server to measure opening and turning.",
    ),
    Exempt(
        "massing.spec.ts",
        "V9: the 3D boxes have the model's footprint, floors and height",
        f"{_MEASURE}: the 3D scene is measured against the model for boxes given exactly.",
    ),
    Exempt(
        "massing.spec.ts",
        "V9: the 3D view turns, zooms and goes to the view cube's faces; styles switch",
        f"{_MEASURE}: the camera of the 3D view is measured on a scene given exactly.",
    ),
    Exempt(
        "offline.spec.ts",
        "V14: commands made offline survive a reload and reach the server in order",
        "The cache (file not a try-out path): commands are given through the link while the "
        "network is cut, and their order on the server is compared.",
    ),
    Exempt(
        "unfinished-fault.spec.ts",
        "V9: a form that fails while holding typed values leaves no record; the queue moves on",
        "A planted fault (file not a try-out path, B0.19 V9): `arcazar.plant` makes the site "
        "form throw while it holds typed values, and is cleared after.",
        only=("storage.write arcazar.plant",),
    ),
    Exempt(
        "unfinished-fault.spec.ts",
        "V9: the plan failing while it holds corners leaves no record; the queue moves on",
        "A planted fault (file not a try-out path, B0.19 V9): `arcazar.plant` makes the plan "
        "throw while it holds corners, and is cleared after.",
        only=("storage.write arcazar.plant",),
    ),
    Exempt(
        "annotations.spec.ts",
        "V4: no label over another, or over the bar, the key or a grip, at three zooms and after a pan",
        f"{_MEASURE}, B0.21: labels are measured over elements given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "annotations.spec.ts",
        "V5: a label with no room is a number, and the key gives its name and area",
        f"{_MEASURE}, B0.21: labels are measured over elements given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "annotations.spec.ts",
        "V6: an element's area in metres and in feet, and the plot's",
        f"{_MEASURE}, B0.21: labels are measured over elements given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "annotations.spec.ts",
        "V8: areas switched off leave names, and Large text is larger, from the button on the plan",
        f"{_MEASURE}, B0.21: labels are measured over elements given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "annotations.spec.ts",
        "V10: in a narrow window every control of the plan's bar can be reached, and the key is "
        "clear",
        f"{_MEASURE}, B0.21: labels are measured over elements given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "annotations.spec.ts",
        "a fault in the annotations stays in them, and the plan goes on",
        "A planted fault (file not a try-out path, B0.21): `arcazar.plant` makes the annotations "
        "throw while they are drawn.",
        only=("storage.write arcazar.plant",),
    ),
    Exempt(
        "open-failure.spec.ts",
        "a project that cannot be opened says so and opens on Try again",
        "A planted fault (file not a try-out path): the server's answer is damaged on its way.",
    ),
    Exempt(
        "engine-handshake.spec.ts",
        "V18: on another engine the page sends nothing and offers Reload",
        "A planted fault (file not a try-out path, D-140 item 7): the page's handshake names an "
        "older engine on its way to the real server, which refuses it; no screen makes two "
        "engines meet. Only that one route and its one request.",
        only=("route.own-path", "request"),
        count=2,
    ),
    Exempt(
        "issues.spec.ts",
        "V13: badge, message, list, detail, repair, log and ready list, in three themes",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "issues.spec.ts",
        "V13: by touch every control of the issues is 44 px or more",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "issues.spec.ts",
        "V22: edits are saved while two checks of the audit fail",
        f"{_PLANTED} The edits go through the link, to fall inside the seconds of the audit, and "
        "the list of issues is read to see that it still looks.",
    ),
    Exempt(
        "issues.spec.ts",
        "V33: a project whose saved state is wrong opens again after Keep",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "issues.spec.ts",
        "V33: a design that does not open is opened as it was one change earlier",
        f"{_PLANTED} The options are read, to see that the old one is as it was.",
        only=(
            "request POST /dev/planted",
            "request GET /api/v1/projects/{id}/options",
        ),
        count=2,
    ),
    Exempt(
        "issues.spec.ts",
        "V25: a broken panel, routes that answer errors, and the switch off",
        "Planted faults (B0.9 R25): the panel throws, and the list of issues answers an error. "
        "The switch is the account's, which Settings also offers.",
        only=(
            "storage.write arcazar.plant",
            "route.own-path",
            "request PUT /api/v1/audit/switch",
        ),
    ),
    Exempt(
        "issues.spec.ts",
        "V34: a panel fault reported twice is one issue that names the module",
        "A planted fault in a panel (B0.9 R35): the event under test, set in session storage.",
        only=("storage.write arcazar.plant",),
        count=1,
    ),
    Exempt(
        "issues.spec.ts",
        "V34: an agent's entry in the command line opens the issues of its run",
        "The state before an audit has looked at the run (D-191): the server audits by itself as "
        "soon as a run ends, so no screen can hold it. Only the list of issues, until Look now.",
        only=("route.own-path", "request"),
        count=2,
    ),
    Exempt(
        "issues.spec.ts",
        "R13: an answer about the project left behind does not reach the next one",
        f"{_PLANTED} The list of issues is answered late, as a slow server answers it.",
        only=("request POST /dev/planted", "route.own-path"),
    ),
    Exempt(
        "new-controls-issues.spec.ts",
        "an issue shown, repaired, refused and kept; the list to submit; the repairs",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "new-controls-issues.spec.ts",
        "an issue of one element leads to it",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "new-controls-issues.spec.ts",
        "a design that does not open is opened as it was one change earlier",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "new-controls-issues.spec.ts",
        "a project whose answer is damaged says so, and opens on Try again",
        "A damaged answer (B0.26 part 7): the event under test. The server's own answer is changed "
        "on its way, only for the project's state, until Try again is pressed.",
        only=("route.own-path", "request"),
    ),
    Exempt(
        "new-closing.spec.ts",
        "B0.6 V29: with Rules broken a box is drawn and moved, and other panels work",
        "Planted fault: `arcazar.plant` makes the Rules panel throw.",
        only=("storage.write arcazar.plant",),
        count=1,
    ),
    Exempt(
        "new-closing.spec.ts",
        "B0.9 V25: with Issues broken, unanswered or off, a box is drawn and moved",
        "Planted faults (B0.9 R25): the panel throws, and the list of issues answers an error.",
        only=("storage.write arcazar.plant", "route.own-path"),
        count=3,
    ),
    Exempt(
        "new-closing.spec.ts",
        "B0.9 V13: the words while the self-audit looks and while a repair is worked out",
        f"{_PLANTED} The server's own list of issues is read until it holds the state under test, "
        "and stands until a picture is taken.",
        only=("request POST /dev/planted", "route.own-path", "request"),
        count=4,
    ),
    Exempt(
        "new-inspection.spec.ts",
        "V4: the chat folds with one button, by key too, and a run stays in sight with its Stop",
        "The answer about the run is held back until the folded chat was looked at; what the server "
        "says is not changed.",
        only=("route.own-path",),
        count=1,
    ),
    Exempt(
        "new-inspection.spec.ts",
        "V6: a list that is on its way, and one that cannot be had, are each said",
        "Planted fault: the lists of the server are held back, then answered with an error.",
        only=("route.own-path",),
        count=1,
    ),
    Exempt(
        "new-inspection.spec.ts",
        "V6: a panel that stops working says so, and offers to report it",
        "Planted fault: `arcazar.plant` makes a panel throw; it is then taken away, so that Try "
        "again can bring the panel back.",
        only=("storage.write arcazar.plant",),
        count=2,
    ),
    Exempt(
        "new-chat.spec.ts",
        "backlog 175: work that nobody was given says why, and not that it could not finish",
        "The test model gives out work or none, never with words of its own: the answer of a run "
        "that nobody was given stands in for it. The server's own side is in test_repairs.py.",
        only=("route.own-path",),
        count=2,
    ),
    Exempt(
        "new-controls-panels.spec.ts",
        "a value an agent proposes is confirmed in the elements table",
        "Agent proposal, as in V28 of element-questions: the test model proposes no such value.",
        only=("request POST /dev/agent-command",),
        count=1,
    ),
    Exempt(
        "pictures.spec.ts",
        "V16: the issues, and what is missing before the design is handed in",
        _PLANTED,
        only=("request POST /dev/planted",),
        count=1,
    ),
    Exempt(
        "views-timing.spec.ts",
        "V10: with 200 elements each view appears within 200 ms and holds nothing up",
        f"{_MEASURE}: its speed test applies a plot, 200 elements and a section (B0.28 R15).",
        only=("link.apply",),
    ),
    Exempt(
        "new-sides.spec.ts",
        "V2: a triangle's rear is not known until it is marked",
        f"{_MEASURE}: a triangle given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "new-sides.spec.ts",
        "R6: a bend near 5 degrees says how it was read, and is split and joined",
        f"{_MEASURE}: bends of exactly 4.5 and 5.5 degrees.",
        only=("link.apply",),
    ),
    Exempt(
        "new-sides.spec.ts",
        "V4: a stored plot whose area the rule changed is told of it once",
        f"{_MEASURE}: a plot as projects of before B0.27 have it, with a bend of 4.5 degrees.",
        only=("link.apply",),
    ),
    Exempt(
        "new-sides.spec.ts",
        "at ${String(width)} px › the sides, light and dark",
        f"{_MEASURE}: screenshots of a plot with a bend of exactly 4.5 degrees.",
        only=("link.apply",),
    ),
    Exempt(
        "new-questions.spec.ts",
        "R15: the order in English beside its original, at five sizes, and the way back",
        "An invented order in place of a real one, whose wording stays outside the repository "
        "(D-111); the real route is tested on the server.",
        only=("route.own-path",),
    ),
    Exempt(
        "new-labels.spec.ts",
        'V18: text grows with the building, ${String(area)} m² in ${feet ? "feet" : "metres"}',
        f"{_MEASURE}: text is measured on plots of exactly 200 and 20,000 m², and in 3D in metres.",
        only=("link.apply", "link.view3d.labels"),
    ),
    Exempt(
        "new-labels.spec.ts",
        "V19: the sides of a plot turned to 24 headings",
        f"{_MEASURE}: the angle of text is measured on one plot turned 24 times.",
        only=("link.apply",),
    ),
    Exempt(
        "new-labels.spec.ts",
        "at ${String(size.width)} px › the drawing with its text, light and dark",
        f"{_MEASURE}: screenshots of a scene given exactly.",
        only=("link.apply",),
    ),
    Exempt(
        "new-settings.spec.ts",
        "with nothing connected, the ways to connect stand first",
        f"{_AI_STATE}.",
        only=("request", "route.own-path"),
        count=2,
    ),
    Exempt(
        "new-chat.spec.ts",
        "at ${String(width)} by ${String(height)} › V23: each state has its words, and nothing moves",
        f"{_AI_STATE}.",
        only=(
            "request",
            "route.own-path",
            "request POST /dev/no-model",
            "request POST /dev/modules-off",
        ),
        count=6,
    ),
    Exempt(
        "new-chat.spec.ts",
        "V23: nothing connected: the line finds tools, and what was typed waits",
        f"{_AI_STATE}. The assistant's first call comes from another program, as in B0.7 R22, and "
        "nobody waits for the 30 days of a connection to pass.",
        only=(
            "request",
            "route.own-path",
            "request POST /dev/no-model",
            "request POST /api/v1/mcp",
        ),
        count=4,
    ),
    Exempt(
        "new-chat.spec.ts",
        "V23: Not now holds after a reload and in a second project",
        f"{_AI_STATE}.",
        only=("request POST /dev/no-model",),
        count=1,
    ),
    Exempt(
        "new-chat.spec.ts",
        "V23: a refusal shows the state at once, and the words stay",
        f"{_AI_STATE}; the refusal is the event under test.",
        only=("request", "route.own-path"),
        count=6,
    ),
    Exempt(
        "new-chat.spec.ts",
        "V23: switched off, and out of reach: what was made is read, stopped and discarded",
        f"{_AI_STATE}.",
        only=("request POST /dev/modules-off",),
        count=1,
    ),
    Exempt(
        "smooth.spec.ts",
        "V10: dragging a box among 200 others stays smooth, unslowed and slowed four times",
        f"{_MEASURE}: its speed test applies 200 boxes through an alias of the link (R32).",
    ),
    Exempt(
        "smooth.spec.ts",
        "B0.9 V9: a drag is as smooth with the self-audit at work as with it switched off",
        f"{_MEASURE}: the 200 boxes of V10, and audits asked for while the pointer drags.",
    ),
    Exempt(
        "rules-switch.spec.ts",
        "V30: Rules switched off for the account by the operator, and on again",
        "The operator's switch for one account (R29): a server setting no screen offers.",
        only=("request POST /dev/modules-off", "request POST /dev/modules-on"),
    ),
    Exempt(
        "reports-switch.spec.ts",
        "V22: reports switched off for the account say so in place of the button, and on again",
        "The operator's switch for one account (B0.8 R22): a server setting no screen offers.",
        only=("request POST /dev/modules-off", "request POST /dev/modules-on"),
    ),
    Exempt(
        "outside-assistant.spec.ts",
        "V23: a person connects an assistant, and keeps what it made",
        "The call of an outside assistant (B0.7 R22): it comes from another program, never from "
        "the screen, and is the event under test.",
        count=1,
    ),
    Exempt(
        "ai-switch.spec.ts",
        "V21: Arcazar AI switched off for the account says so, and editing goes on",
        "The operator's switch for one account (B0.7 R25): a server setting no screen offers.",
        only=("request POST /dev/modules-off",),
        count=1,
    ),
    Exempt(
        "ai-switch.spec.ts",
        "V21: a fault in the panel stays in the panel, and editing goes on",
        "A planted fault in the panel (B0.7 R25): the event under test, set in session storage.",
        count=1,
    ),
    Exempt(
        "ai-switch.spec.ts",
        "B0.25 V4: with the person's own Claude plan, the panel and Settings say so",
        "The tests never use the owner's plan: the server's answer names it, and what the screen "
        "says of it is under test.",
    ),
    Exempt(
        "rules-timing.spec.ts",
        "V14: the envelope check follows a box dragged among 50 blocks within one frame",
        f"{_MEASURE}: its speed test applies 51 boxes, two edges and the sheet through an alias "
        "of the link (B0.6 module J).",
        only=("link.not-literal",),
    ),
    # Try-out files: planted-fault and switch-off tests, only for their `arcazar.plant` and
    # `arcazar.off` settings and the register's switch.
    Exempt(
        "element-questions.spec.ts",
        "V29: a fault in the questions shows its message with Report, and the panel still edits",
        "Planted fault: `arcazar.plant` makes the questions throw.",
        only=("storage.write arcazar.plant",),
    ),
    Exempt(
        "elements-table.spec.ts",
        "V27: a fault in the table shows its message with Report; switched off, it is hidden",
        "Planted fault and switch-off: `arcazar.plant` and the register's switch "
        "(`/dev/register-off`).",
        only=("storage.write arcazar.plant", "request POST /dev/register-off"),
    ),
    Exempt(
        "planning.spec.ts",
        "V20: a failed check, a thrown view and the switch each leave the rest working",
        "Planted fault and switch-off: `arcazar.plant` and `arcazar.off`.",
        only=("storage.write arcazar.plant", "storage.write arcazar.off"),
    ),
    Exempt(
        "planning.spec.ts",
        "C6: a room dragged near a grid line snaps onto the wall face; far off, or snap off, it "
        "lands as dropped",
        "Planted fault: `arcazar.plant` makes the snap query fail, then slows it, and is cleared "
        "at the end (D-130).",
        only=("storage.write arcazar.plant",),
    ),
    Exempt(
        "programme.spec.ts",
        "V18: a fault in the panel stays in the panel; switched off, the Program tools are gone",
        "Planted fault and switch-off: `arcazar.plant` and `arcazar.off`.",
        only=("storage.write arcazar.plant", "storage.write arcazar.off"),
    ),
    Exempt(
        "layout.spec.ts",
        "Open a view does not offer the Programme while web.programme is switched off",
        "Switch-off: `arcazar.off` switches web.programme off for the session; no screen does "
        "(B0.18 F7, D-130).",
        only=("storage.write arcazar.off",),
    ),
    # B0.6 module J: a planted panel fault, and the module's session switch.
    Exempt(
        "rules.spec.ts",
        "V29: the panel made to throw shows the fault, and the rest of the screen works",
        "Planted fault: `arcazar.plant` makes the Rules panel throw.",
        only=("storage.write arcazar.plant",),
    ),
    Exempt(
        "rules.spec.ts",
        "V30: Rules switched off for the session, and on again",
        "Switch-off: `arcazar.off` turns the Rules module off for the session.",
        only=("storage.write arcazar.off",),
    ),
    # B0.8 module E: a planted panel fault.
    Exempt(
        "reports.spec.ts",
        "V23: a fault in the panel shows only there, with Report; editing goes on",
        "Planted fault: `arcazar.plant` makes the Reports panel throw.",
        only=("storage.write arcazar.plant",),
    ),
    # Try-out files: an agent's proposal, until B0.7 gives proposals a screen.
    Exempt(
        "element-questions.spec.ts",
        "V28: answering a question raises the level; confirming an agent's value clears its mark",
        "Agent proposal: no screen makes an agent's value until B0.7.",
        only=("request POST /dev/agent-command",),
    ),
    # Try-out files: a change that lands from elsewhere while a person is typing (one call).
    Exempt(
        "sketch.spec.ts",
        "V8: what is typed in Properties is kept when another change lands before Enter",
        "A change lands from elsewhere while a person types: the event under test, which no "
        "screen action can make without moving the focus.",
        only=("link.undo",),
        count=1,
    ),
    Exempt(
        "sketch.spec.ts",
        "a selection in a Properties field survives a value that lands before typing",
        "A change lands from elsewhere while a person types: the event under test, which no "
        "screen action can make without moving the focus.",
        only=("link.undo",),
        count=1,
    ),
    Exempt(
        "element-questions.spec.ts",
        "a change never blanks the panel's values while the core answers",
        "A change lands from elsewhere while the panel is open: the event under test, which no "
        "screen action can make without moving the focus.",
        only=("link.apply",),
        count=1,
    ),
    # Try-out files: a state no screen can make yet (the owner's approval, D-130), until it can.
    Exempt(
        "elements-table.spec.ts",
        "D-100: a value outside its usual range is kept and noted, in the table and in Properties",
        "Not yet on screen: fire resistance is asked only from LOD 350 and no screen changes the "
        "target LOD, so the value is set through the link until such a screen exists (D-130).",
        only=("link.apply",),
        count=1,
    ),
    Exempt(
        "elements-table.spec.ts",
        "a long Elements list scrolls inside the panel; the panel stays within the window",
        "Not yet on screen: no screen makes a zone, so the zone and block are applied through "
        "the link until such a screen exists (D-130).",
        only=("link.apply",),
        count=1,
    ),
    Exempt(
        "elements-table.spec.ts",
        "a long Elements list scrolls inside the panel; the panel stays within the window",
        "Not yet on screen: no screen makes a zone, so the block is selected through the link "
        "until such a screen exists (D-130).",
        only=("link.select",),
        count=1,
    ),
)


@dataclass(frozen=True)
class Report:
    file: str
    line: int
    title: str
    kind: str
    what: str
    via: str = ""

    def __str__(self) -> str:
        title = f' "{self.title}"' if self.title else ""
        via = f" (through {self.via})" if self.via else ""
        return f"{self.file}:{self.line}{title}: {self.what}{via}"


# --- Reading TypeScript ------------------------------------------------------------------------

_REGEX_BEFORE = set("(,=:[!&|?{};+-*%<>~^")
_REGEX_WORDS = {"return", "typeof", "case", "in", "of", "void", "delete", "throw", "new", "await"}


class Source:
    """One file with its comments, strings and regular expressions blanked out of `code`."""

    def __init__(self, path: Path, name: str) -> None:
        self.path = path
        self.name = name  # the path from the tests folder
        self.text = path.read_text(encoding="utf-8")
        self.strings: dict[int, str] = {}  # opening quote's index -> the literal's raw text
        self.regexes: dict[int, str] = {}
        self.code = self._mask()
        self._newlines = [i for i, ch in enumerate(self.text) if ch == "\n"]

    def line(self, index: int) -> int:
        return bisect.bisect_left(self._newlines, index) + 1

    def literal(self, index: int) -> str | None:
        """The string literal starting at `index`, past spaces, if there is one."""
        while index < len(self.code) and self.code[index].isspace():
            index += 1
        return self.strings.get(index)

    def whole_literal(self, index: int) -> str | None:
        """The string literal starting at `index` when it is a whole argument or value (a `,`,
        `)` or `}` follows it), not part of a joined-up expression."""
        while index < len(self.code) and self.code[index].isspace():
            index += 1
        raw = self.strings.get(index)
        if raw is None:
            return None
        after = self.code[index + len(raw) + 2 :].lstrip()
        return raw if after[:1] in (",", ")", "}") else None

    def _mask(self) -> str:
        text, out = self.text, list(self.text)
        n = len(text)
        stack: list[int] = []  # -1: a brace; otherwise a template's start, inside `${…}`

        def blank(a: int, b: int) -> None:
            for k in range(a, b):
                if out[k] != "\n":
                    out[k] = " "

        def template(j: int, start: int) -> int:
            k = j
            while k < n:
                if text[k] == "\\":
                    k += 2
                elif text[k] == "`":
                    blank(j, k)
                    self.strings[start] = text[start + 1 : k]
                    return k + 1
                elif text.startswith("${", k):
                    blank(j, k)
                    stack.append(start)
                    return k + 2
                else:
                    k += 1
            blank(j, n)
            return n

        def regex_here(i: int) -> bool:
            k = i - 1
            while k >= 0 and out[k].isspace():
                k -= 1
            if k < 0 or out[k] in _REGEX_BEFORE:
                return True
            m = re.search(r"\w+$", "".join(out[max(0, k - 10) : k + 1]))
            return m is not None and m.group() in _REGEX_WORDS

        i = 0
        while i < n:
            c = text[i]
            if text.startswith("//", i):
                j = text.find("\n", i)
                j = n if j < 0 else j
                blank(i, j)
                i = j
            elif text.startswith("/*", i):
                j = text.find("*/", i + 2)
                j = n if j < 0 else j + 2
                blank(i, j)
                i = j
            elif c in "\"'":
                j = i + 1
                while j < n and text[j] != c and text[j] != "\n":
                    j += 2 if text[j] == "\\" else 1
                self.strings[i] = text[i + 1 : j]
                blank(i + 1, j)
                i = j + 1
            elif c == "`":
                i = template(i + 1, i)
            elif c == "{":
                stack.append(-1)
                i += 1
            elif c == "}":
                start = stack.pop() if stack else -1
                i = template(i + 1, start) if start >= 0 else i + 1
            elif c == "/" and regex_here(i):
                j, cls = i + 1, False
                while j < n and text[j] != "\n" and (cls or text[j] != "/"):
                    if text[j] == "\\":
                        j += 1
                    elif text[j] == "[":
                        cls = True
                    elif text[j] == "]":
                        cls = False
                    j += 1
                if j < n and text[j] == "/":
                    self.regexes[i] = text[i + 1 : j]
                    blank(i + 1, j)
                    i = j + 1
                else:
                    i += 1
            else:
                i += 1
        return "".join(out)


def _close(code: str, i: int) -> int:
    """The index of the bracket that closes the one at `i`."""
    depth = 0
    for k in range(i, len(code)):
        if code[k] in "([{":
            depth += 1
        elif code[k] in ")]}":
            depth -= 1
            if depth == 0:
                return k
    return len(code) - 1


def _depths(code: str) -> list[int]:
    out, depth = [], 0
    for ch in code:
        if ch in ")]}":
            depth -= 1
        out.append(depth)
        if ch in "([{":
            depth += 1
    return out


_FUNC = re.compile(r"\b(?:export\s+)?(?:async\s+)?function\s*\*?\s*(\w+)")
_CONST = re.compile(r"\b(?:export\s+)?(?:const|let)\s+(\w+)\s*(?::[^=;]+)?=")
_SPEC_FILE = re.compile(r"\.(?:spec|test)\.[cm]?[jt]sx?$")  # Playwright's default testMatch


def _name(file: str) -> str:
    """A spec file's name without its folder: R32's lists and the allow-list name files so, and
    each name is used once (D-131 item 8 groups the files into folders)."""
    return file.rsplit("/", 1)[-1]


def _spec_files(folder: Path) -> list[str]:
    """Every file Playwright's default `testMatch` runs in `folder`, at any depth."""
    return sorted(
        p.relative_to(folder).as_posix()
        for p in folder.rglob("*")
        if p.is_file() and _SPEC_FILE.search(p.name)
    )


def _is_function(code: str, i: int) -> bool:
    """Whether the expression starting at `i` is a function written out."""
    rest = code[i:].lstrip()
    if re.match(r"(?:async\b|function\b)", rest):
        return True
    if re.match(r"\w+\s*=>", rest):
        return True
    if rest.startswith("("):
        k = _close(rest, 0) + 1
        return re.match(r"\s*(?::[^=;{]+)?=>", rest[k:]) is not None
    return False


def _functions(src: Source) -> tuple[dict[str, tuple[int, int]], set[str]]:
    """The top-level functions and values of a file: name -> (start, end) of the definition; and
    the names among them that are functions."""
    code, depth = src.code, _depths(src.code)
    out: dict[str, tuple[int, int]] = {}
    callable_: set[str] = set()
    for m in _FUNC.finditer(code):
        if depth[m.start()] != 0:
            continue
        params = code.index("(", m.end())
        k = _close(code, params) + 1
        while k < len(code):
            if code[k] == "{":
                before = code[:k].rstrip()[-1:]
                if before not in (":", "<", "|", "&", ","):
                    break
                k = _close(code, k)
            k += 1
        out[m.group(1)] = (m.start(), _close(code, k))
        callable_.add(m.group(1))
    for m in _CONST.finditer(code):
        if depth[m.start()] != 0:
            continue
        k = m.end()
        while k < len(code) and not (code[k] == ";" and depth[k] == 0):
            k += 1
        out[m.group(1)] = (m.start(), k)
        if _is_function(code, m.end()):
            callable_.add(m.group(1))
    return out, callable_


def _bodies(code: str, start: int, end: int) -> list[tuple[int, int, bool]]:
    """The functions written inside a top-level value: (start, end, passed to a call?). Arrow
    and function expressions and methods are functions."""
    out: list[tuple[int, int, bool]] = []

    def passed(k: int) -> bool:
        depth = 0
        while k > start:
            k -= 1
            if code[k] in ")]}":
                depth += 1
            elif code[k] in "([{":
                if depth == 0:
                    before = code[start:k].rstrip()[-1:]
                    return code[k] == "(" and (before.isalnum() or before in "_$)]>")
                depth -= 1
        return False

    for m in re.finditer(r"=>\s*", code[start:end]):
        k = start + m.end()
        if k < end and code[k] == "{":
            out.append((k, _close(code, k), passed(start + m.start())))
            continue
        depth, j = 0, k
        while j < end:
            depth += code[j] in "([{"
            depth -= code[j] in ")]}"
            if depth < 0 or (depth == 0 and code[j] in ",;"):
                break
            j += 1
        out.append((k, j - 1, passed(start + m.start())))
    for m in re.finditer(r"\bfunction\b[^{]*\{", code[start:end]):
        out.append(
            (start + m.start(), _close(code, start + m.end() - 1), passed(start + m.start()))
        )
    for m in re.finditer(
        r"(?<![\w$.])(?!(?:if|for|while|switch|catch|function)\b)(?:(?:async|get|set)\s+)?"
        r"[\w$]+\s*\([^()]*\)\s*(?::[^{=;]+)?\{",
        code[start:end],
    ):
        out.append((start + m.start(), _close(code, start + m.end() - 1), False))
    return out


def _runs(code: str, start: int, end: int) -> bool:
    """Whether a top-level value's code runs when the file is imported: a call, `new`, `await`
    or a tagged template outside the functions written inside it."""
    text = list(code[start:end])
    for a, b, _ in _bodies(code, start, end):
        text[a - start : b - start + 1] = " " * (b - a + 1)
    rest = "".join(text)
    return (
        re.search(r"(?<![\w$])(?!async\b)[\w$]+\s*(?:\?\.\s*)?\(|[)\]]\s*(?:\?\.\s*)?\(", rest)
        is not None
        or re.search(r"\b(?:new|await)\b|[\w$)\]]\s*`", rest) is not None
    )


def _tables(code: str) -> set[str]:
    """The `const` object literals declared at the top level of a file: its data tables."""
    depth, out = _depths(code), set()
    for m in re.finditer(r"\b(?:export\s+)?const\s+(\w+)\b", code):
        if depth[m.start()] != 0:
            continue
        eq = re.search(r"(?<![=!<>])=(?![=>])", code[m.end() :])
        if eq is not None and code[m.end() + eq.end() :].lstrip().startswith("{"):
            out.add(m.group(1))
    # A name declared again, or taken as a parameter, is not the table there: not allowed.
    params = _params(code)
    return {
        name
        for name in out
        if len(re.findall(rf"\b(?:const|let|var|function|class)\s+{name}\b", code)) == 1
        and not re.search(rf"(?<![\w$.]){name}\b", params)
    }


def _params(code: str) -> str:
    """The parameters of every function written in `code`: arrows, `function`, methods of
    objects and classes, and `catch`."""
    return " ".join(
        [
            code[_open(code, m.start()) : m.start() + 1]
            for m in re.finditer(r"\)\s*(?::[^=;{]+)?=>", code)
        ]
        + re.findall(r"\bfunction\b[^(]*(\([^)]*\))", code)
        + re.findall(r"([\w$]+)\s*=>", code)
        + re.findall(
            r"(?<![\w$.])(?!(?:if|for|while|switch|catch|function)\b)(?:(?:async|get|set|static)\s+)*"
            r"[\w$]+\s*(\([^()]*\))\s*(?::[^{=;]+)?\{",
            code,
        )
        + re.findall(r"\bcatch\s*(\([^)]*\))", code)
    )


def _open(code: str, k: int) -> int:
    """The index of the bracket that opens the one that closes at `k`."""
    depth = 0
    while k >= 0:
        if code[k] in ")]}":
            depth += 1
        elif code[k] in "([{":
            depth -= 1
            if depth == 0:
                return k
        k -= 1
    return 0


Unreadable = tuple[int, str]  # index in the file, what the scan cannot follow


def _imports(
    src: Source, folder: Path
) -> tuple[dict[str, tuple[str, str, int]], list[tuple[int, int]], list[Unreadable]]:
    """Names imported from helpers of the folder: local name -> (file, exported name, index of
    the import); the spans
    of the import statements; and the imports and re-exports the scan does not follow."""
    code = src.code
    names: dict[str, tuple[str, str, int]] = {}
    spans: list[tuple[int, int]] = []
    unreadable: list[Unreadable] = []
    source_dir = folder.parent / "src"

    def where(module: str) -> tuple[str, str | None]:
        """("package" | "helper" | "source" | "outside", the helper's file)."""
        if not module.startswith((".", "/")):
            return "package", None
        target = Path(os.path.normpath(src.path.parent / module))
        if target.is_relative_to(folder):
            file = re.sub(r"\.[cm]?js$", ".ts", target.relative_to(folder).as_posix())
            if not (folder / file).is_file() and (folder / f"{file}.ts").is_file():
                file += ".ts"
            return "helper", file
        if target.is_relative_to(source_dir):
            return "source", re.sub(r"\.[cm]?[jt]s$", "", target.relative_to(source_dir).as_posix())
        return "outside", None

    for m in re.finditer(r"(?<![\w.$])import\s*\(", code):
        module = src.literal(m.end())
        if module is None or where(module)[0] != "package":
            unreadable.append((m.start(), "an import made while the test runs (`import(…)`)"))
    for m in re.finditer(r"(?<![\w.$])(import|export)\b(?!\s*\()", code):
        rest = m.end()
        bare = src.literal(rest) if m.group(1) == "import" else None
        if bare is not None:
            if where(bare)[0] != "package":
                unreadable.append((m.start(), f'an import of "{bare}" for what it does on loading'))
            spans.append((m.start(), rest))
            continue
        clause = re.match(
            r"\s*(type\s+)?((?:[\w$]+(?![\w$])|\*(?:\s*as\s+[\w$]+)?|\{[^}]*\}|\s|,)*?)\s*from\s*",
            code[rest:],
        )
        if clause is None:
            continue
        module = src.literal(rest + clause.end())
        spans.append((m.start(), rest + clause.end()))
        if module is None:
            unreadable.append((m.start(), f"an {m.group(1)} whose source is not written out"))
            continue
        if clause.group(1):  # `import type` / `export type`: types only
            continue
        kind, file = where(module)
        if m.group(1) == "export":
            unreadable.append((m.start(), f'a re-export from "{module}"'))
            continue
        if kind == "outside":
            unreadable.append(
                (m.start(), f'an import from "{module}", outside the tests and `src`')
            )
            continue
        if kind == "source":
            assert file is not None
            values = [
                part.strip().partition(" as ")[0]
                for part in re.sub(r"[{}]", ",", clause.group(2)).split(",")
                if part.strip() and not part.strip().startswith("type ")
            ]
            if not set(values) <= SOURCE_VALUES.get(file, set()):
                unreadable.append(
                    (m.start(), f'a value import from "{module}" not on the list of the scan')
                )
            continue
        if kind != "helper":
            continue
        assert file is not None
        if not (folder / file).is_file():
            unreadable.append(
                (m.start(), f'an import of "{module}", a helper the scan cannot find')
            )
            continue
        body = clause.group(2)
        braces = re.search(r"\{([^}]*)\}", body)
        others = re.sub(r"\{[^}]*\}", "", body).replace(",", " ").split()
        if others:
            unreadable.append(
                (
                    m.start(),
                    f'a default or namespace import of "{module}", which the scan does not follow',
                )
            )
        for part in (braces.group(1) if braces else "").split(","):
            part = part.strip()
            if not part or part.startswith("type "):
                continue
            exported, _, local = part.partition(" as ")
            names[(local or exported).strip()] = (file, exported.strip(), m.start())
    for m in re.finditer(r"(?<![\w.$])class(?:\s+[\w$]+)?(?:\s+extends\s+[\w$.]+)?\s*\{", code):
        unreadable.append((m.start(), "a class, whose methods the scan does not follow"))
    return names, spans, unreadable


# --- What reaches past the screen --------------------------------------------------------------

Reach = tuple[int, str, str]  # index in the file, kind, what


def _norm(raw: str) -> str:
    return re.sub(r"\$\{[^}]*\}", "{id}", raw).split("?")[0]


def _request_allowed(method: str, path: str) -> bool:
    for allowed in ALLOWED_REQUESTS:
        m, p = allowed.split(" ")
        pattern = "^" + re.escape(p).replace(r"\{id\}", r"(?:\{id\}|[^/{}]+)") + "$"
        if m == method and re.match(pattern, path):
            return True
    return False


def _outside_only(src: Source, start: int, end: int) -> bool:
    """Whether a page.route pattern can match only hosts other than the application's own."""
    raw = src.whole_literal(start)
    if raw is not None:
        m = re.match(r"(?:https?:)?//([^/*:]+)", raw)
        return m is not None and m.group(1) not in ("localhost", "127.0.0.1")
    pattern = re.sub(r"\s+", "", src.text[start:end])
    return "=>" in pattern and re.search(r"hostname!==(\"|')localhost\1", pattern) is not None


def _arguments(code: str, paren: int) -> list[tuple[int, int]]:
    """The spans of the top-level arguments of the call whose `(` is at `paren`."""
    end = _close(code, paren)
    out, depth, start = [], 0, paren + 1
    for k in range(paren + 1, end):
        depth += code[k] in "([{"
        depth -= code[k] in ")]}"
        if code[k] == "," and depth == 0:
            out.append((start, k))
            start = k + 1
    if code[start:end].strip():
        out.append((start, end))
    return out


_UNFOLLOWED = "the scan cannot follow it"
# `T(`, `T.f(`, `T?.f(` and `T["k"](`: a name that is called, not only named.
_CALLED = re.compile(
    r"[\w$]+(?:\s*(?:\?\.|\.)\s*[\w$]+|\s*(?:\?\.\s*)?\[[^\]]*\])*"
    r"\s*(?:\?\.\s*)?(?:<[^<>()]*>\s*)?\("
)
# Keys of the Playwright configuration the scan reads; written quoted, they are reported.
_CONFIG_KEYS = {
    "command",
    "env",
    "storageState",
    "globalSetup",
    "globalTeardown",
    "dependencies",
    "webServer",
}
_KEYWORDS = {
    "await",
    "case",
    "default",
    "delete",
    "do",
    "else",
    "extends",
    "in",
    "instanceof",
    "new",
    "of",
    "return",
    "throw",
    "typeof",
    "void",
    "yield",
}
_REQUEST = re.compile(
    r"(?:(?<![\w.$])|(?:[\w$\]]|\))\s*\.\s*)request\s*\.\s*(get|head)\s*\("
    r"|\.\s*(post|put|patch|delete|fetch)\s*\("
    r"|(?<![\w.$])(fetch)\s*\("
)


def _reaches(src: Source, functions: dict[str, tuple[int, int]], scripts: set[str]) -> list[Reach]:
    """The reaches past the screen written in a file. `scripts`: the names of functions a page
    script may be given by name (they are followed)."""
    code = src.code
    found: list[Reach] = []

    def enclosing(index: int) -> str | None:
        return next((n for n, (a, b) in functions.items() if a <= index <= b), None)

    # The page link.
    for m in re.finditer(r"\bwindow\s*(?:\?\.|!?\.)\s*arcazar\b", code):
        rest = code[m.end() :]
        names = []
        k = 0
        while len(names) < 2:
            mm = re.match(r"\s*!?\s*(?:\?\.|\.)\s*(\w+)", rest[k:])
            if mm is None:
                break
            names.append(mm.group(1))
            k += mm.end()
            if names[0] not in ("plan", "view3d"):
                break
        computed = re.match(r"\s*(?:!\s*)?(?:\?\.\s*)?\[", rest[k:]) is not None
        if not names:
            if re.match(r"\s*!==\s*undefined\b", rest) is None:
                found.append((m.start(), "link.not-literal", _NOT_LITERAL))
        elif computed:
            found.append((m.start(), "link.not-literal", _NOT_LITERAL))
        elif ".".join(names) not in READS:
            name = ".".join(names)
            found.append((m.start(), f"link.{name}", f"the page link's `{name}`, not a named read"))
    for m in re.finditer(r"\barcazar\b|\bwindow\s*\[", code):
        before = code[max(0, m.start() - 20) : m.start()].rstrip()
        if m.group() == "arcazar" and re.search(r"\bwindow\s*(?:\?\.|!?\.)$", before):
            continue
        found.append((m.start(), "link.not-literal", _NOT_LITERAL))

    # Requests, on any receiver for the methods that change things.
    for m in _REQUEST.finditer(code):
        paren = m.end() - 1
        call = code[paren : _close(code, paren) + 1]
        method = (m.group(1) or m.group(2) or m.group(3)).upper()
        if method == "FETCH":
            given = re.search(r"\bmethod\s*:\s*", call)
            literal = src.whole_literal(paren + given.end()) if given else None
            method = literal.upper() if literal else "GET" if given is None else "?"
        raw = src.whole_literal(paren + 1)
        if raw is None:
            found.append(
                (m.start(), "request", f"a {method} request whose path is not one whole literal")
            )
            continue
        path = _norm(raw)
        if method == "?" or not _request_allowed(method, path):
            found.append((m.start(), f"request {method} {path}", f"a {method} request to {path}"))
    for m in re.finditer(r"\.\s*(get|head)\s*\(", code):
        if re.search(r"\brequest\s*$", code[max(0, m.start() - 20) : m.start()]):
            continue  # found above
        raw = src.whole_literal(m.end())
        path = _norm(raw) if raw is not None else ""
        if re.search(r"/(?:api|dev)/", path) and not _request_allowed(m.group(1).upper(), path):
            found.append(
                (
                    m.start(),
                    f"request {m.group(1).upper()} {path}",
                    f"a {m.group(1).upper()} request to {path}",
                )
            )
    for m in re.finditer(r"(?<![\w$])fetch\b(?!\s*\()", code):
        found.append((m.start(), "request", f"`fetch` named without being called: {_UNFOLLOWED}"))
    for m in re.finditer(r"(?<![\w.$])XMLHttpRequest\b|\.\s*sendBeacon\s*\(", code):
        found.append(
            (m.start(), "request", f"a request by `{m.group().strip('.( ')}`: {_UNFOLLOWED}")
        )
    for m in re.finditer(r"([\w$]+|\))\s*\.\s*newContext\s*\(", code):
        if m.group(1) != "browser":
            found.append((m.start(), "request", f"a context not of `browser`: {_UNFOLLOWED}"))

    # Storage writes, saved state and storage under another name.
    for m in re.finditer(
        r"\b(sessionStorage|localStorage)\s*(?:\?\.|\.)\s*(setItem|removeItem|clear)\s*\(", code
    ):
        key = src.whole_literal(m.end())
        if (
            src.name == "session.ts"
            and enclosing(m.start()) == "signInPage"
            and m.group(2) == "setItem"
            and key == "arcazar.session"
        ):
            continue
        shown = f'"{key}", …' if key is not None else ""
        kind = f"storage.write {key}" if key is not None else "storage.write"
        found.append((m.start(), kind, f"`{m.group(1)}.{m.group(2)}({shown})`"))
    for m in re.finditer(
        r"\b(?:sessionStorage|localStorage)\s*(?:\.\s*\w+|\[[^\]]*\])\s*=(?![=>])", code
    ):
        found.append((m.start(), "storage.write", "a storage write by assignment"))
    for m in re.finditer(r"\bindexedDB\s*\.\s*(deleteDatabase|open)\s*\(", code):
        paren = m.end() - 1
        args = code[paren + 1 : _close(code, paren)]
        if m.group(1) == "deleteDatabase" or "," in args:
            found.append(
                (m.start(), "storage.write", f"`indexedDB.{m.group(1)}` that changes a database")
            )
    for index, raw in src.strings.items():
        if raw in ("readwrite", "versionchange"):
            found.append((index, "storage.write", "an IndexedDB transaction that writes"))
    for m in re.finditer(r"\b(localStorage|sessionStorage|indexedDB)\b", code):
        after = code[m.end() :]
        if re.match(r"\s*(?:\?\.|\.)\s*\w", after):
            continue  # a member: its writes are found above
        if after.lstrip().startswith("["):
            k = m.end() + after.index("[")
            if re.match(r"\s*\(", code[_close(code, k) + 1 :]) is None:
                continue  # a computed read; a computed write by assignment is found above
        elif re.search(
            r"\bObject\s*\.\s*(?:keys|values|entries)\s*\(\s*$",
            code[max(0, m.start() - 30) : m.start()],
        ):
            continue  # its keys or values read
        found.append(
            (m.start(), "storage.write", f"`{m.group(1)}` used under another name: {_UNFOLLOWED}")
        )
    for m in re.finditer(r"\bstorageState\b", code):
        found.append((m.start(), "storage.state", "a saved browser state (`storageState`)"))

    # Page scripts the scan cannot read: not written as a function, or run from text.
    for m in re.finditer(
        r"\.\s*(addInitScript|evaluate|evaluateHandle|evaluateAll|waitForFunction|\$eval|\$\$eval)\s*\(",
        code,
    ):
        args = _arguments(code, m.end() - 1)
        which = 1 if m.group(1) in ("$eval", "$$eval") else 0
        if len(args) <= which:
            found.append((m.start(), "script.text", f"a call of `{m.group(1)}` without a script"))
            continue
        a, b = args[which]
        given = code[a:b].strip()
        if _is_function(code, a) or (re.fullmatch(r"[\w$]+", given) and given in scripts):
            continue
        found.append(
            (m.start(), "script.text", f"a page script given to `{m.group(1)}` not as a function")
        )
    for m in re.finditer(
        r"\.\s*(?:addScriptTag|setContent|insertAdjacentHTML)\s*\(|(?<![\w$])eval\b"
        r"|(?<![\w$])(?:new\s+)?Function\b",
        code,
    ):
        found.append((m.start(), "script.text", f"a page script run from text: {_UNFOLLOWED}"))
    # A timer's first argument is a function written out, or the first parameter of the
    # `new Promise` executor the timer sits in (`new Promise((r) => setTimeout(r, ms))`, D-130).
    executors: list[tuple[int, int, str]] = []
    for m in re.finditer(r"\bnew\s+Promise\s*(?:<[^<>()]*>)?\s*\(", code):
        args = _arguments(code, m.end() - 1)
        if not args:
            continue
        a, b = args[0]
        p = re.match(
            r"\s*(?:async\s*)?(?:\(\s*([\w$]+)|([\w$]+)\s*=>|function\s*[\w$]*\s*\(\s*([\w$]+))",
            code[a:b],
        )
        if p is None or not _is_function(code, a):
            continue
        name = p.group(1) or p.group(2) or p.group(3)
        arrow = re.search(r"=>|\{", code[a + p.end() : b])  # the executor's body follows
        body = code[a + p.end() + (arrow.end() if arrow else 0) : b]
        changed = re.search(
            rf"(?<![\w$.]){re.escape(name)}\s*(?:=(?![=>])|[-+*/%&|^]=|\?\?=|\|\|=|&&=|\+\+|--)"
            rf"|(?:\+\+|--)\s*{re.escape(name)}\b"
            rf"|\b(?:const|let|var|function|class)\s+{re.escape(name)}\b",
            body,
        )
        if changed is None and not re.search(rf"(?<![\w$.]){re.escape(name)}\b", _params(body)):
            executors.append((a, b, name))
    for m in re.finditer(r"(?<![\w$])(?:setTimeout|setInterval)\s*\(", code):
        args = _arguments(code, m.end() - 1)
        if args and _is_function(code, args[0][0]):
            continue
        given = code[args[0][0] : args[0][1]].strip() if args else ""
        if re.fullmatch(r"\d[\d_]*(?:\.\d+)?", given):
            continue  # a number runs nothing: `test.setTimeout(90_000)` sets a test's time limit
        if any(a <= m.start() <= b and given == name for a, b, name in executors):
            continue
        found.append(
            (m.start(), "script.text", f"a timer not given a function written out: {_UNFOLLOWED}")
        )
    # A member named by a string, on any receiver (`window[…]` is found with the link above).
    # An array after a keyword (`of […]`, `return […]`) is not a member, and a type's member
    # (`Page["locator"]`, a type imported or declared as one) does nothing when the test runs.
    types = set(re.findall(r"\b(?:type|interface)\s+(\w+)", code))
    tables = _tables(code)  # a local data table read by its key
    for m in re.finditer(r"\bimport\s+type\s*\{([^}]*)\}", code):
        types |= set(re.findall(r"\w+", m.group(1)))
    for m in re.finditer(r"([\w$]+|\)|\])\s*(?:\?\.\s*)?\[\s*[\"'`]", code):
        if m.group(1) in _KEYWORDS | {"window"} | types | tables:
            continue
        found.append((m.start(1), "computed", f"a member named by a string: {_UNFOLLOWED}"))
    # A call through a key that is not written out (`request[method](…)`).
    for m in re.finditer(r"([\w$]+|\)|\])\s*(?:\?\.\s*)?\[", code):
        if m.group(1) in _KEYWORDS:
            continue
        k = _close(code, m.end() - 1)
        key = code[m.end() : k].strip()
        if re.match(r"\s*(?:\?\.\s*)?\(", code[k + 1 :]) and key[:1] not in ('"', "'", "`"):
            found.append((m.start(1), "computed", f"a call through a computed key: {_UNFOLLOWED}"))

    # A route that answers or changes a request, on any receiver.
    routes: list[tuple[int, int]] = []
    for m in re.finditer(r"(?:[\w$\]]|\))\s*\.\s*(route|routeFromHAR|routeWebSocket)\s*\(", code):
        paren = m.end() - 1
        end = _close(code, paren)
        routes.append((paren, end))
        if m.group(1) != "route":
            found.append((m.start(), "route.own-path", f"`{m.group(1)}` answers requests"))
            continue
        args = _arguments(code, paren)
        comma = args[1][0] - 1 if len(args) > 1 else end
        handler = code[comma + 1 : end]
        answers = "=>" not in handler and "function" not in handler
        answers |= re.search(r"\.\s*fulfill\s*\(", handler) is not None
        for c in re.finditer(r"\.\s*(continue|fallback)\s*\(", handler):
            inner = handler[c.end() : _close(handler, c.end() - 1)]
            answers |= inner.strip() != ""
        if answers and not _outside_only(src, paren + 1, comma):
            found.append(
                (
                    m.start(),
                    "route.own-path",
                    "a `page.route` that answers or changes requests the application makes to itself",
                )
            )
    for m in re.finditer(r"\.\s*fulfill\s*\(", code):
        if not any(a < m.start() < b for a, b in routes):
            found.append(
                (
                    m.start(),
                    "route.own-path",
                    "an answer (`fulfill`) given outside a route's handler",
                )
            )
    return found


_NOT_LITERAL = "`window.arcazar` not written as a named read (an alias or a computed member)"


# --- The scan ----------------------------------------------------------------------------------


@dataclass
class _Test:
    title: str
    start: int
    end: int
    describe: tuple[int, int] | None


class _Scan:
    def __init__(self, folder: Path) -> None:
        self.folder = folder
        self.sources: dict[str, Source] = {}
        self.functions: dict[str, dict[str, tuple[int, int]]] = {}
        self.callable: dict[str, set[str]] = {}
        self.types: dict[str, set[str]] = {}
        self.direct: dict[str, list[Reach]] = {}
        self.scope: dict[str, dict[str, tuple[str, str]]] = {}
        self.import_spans: dict[str, list[tuple[int, int]]] = {}
        self.unreadable: dict[str, list[Unreadable]] = {}
        self._names: dict[str, re.Pattern[str]] = {}
        self._memo: dict[tuple[str, str], list[tuple[str, str, str, tuple[str, ...], tuple]]] = {}
        self.quiet: dict[str, list[tuple[int, int]]] = {}
        self.running: dict[str, list[tuple[int, int]]] = {}

    def load(self, file: str) -> bool:
        if file in self.sources:
            return True
        path = self.folder / file
        if not path.is_file():
            return False
        src = self.sources[file] = Source(path, file)
        self.functions[file], self.callable[file] = _functions(src)
        # The code that does not run when the file is imported: its functions, values whose
        # code does not run, and the functions written inside the others that are not passed
        # to a call. `running`: the values whose code runs on import.
        self.quiet[file], self.running[file] = [], []
        for name, (a, b) in self.functions[file].items():
            if name in self.callable[file] or not _runs(src.code, a, b):
                self.quiet[file].append((a, b))
            else:
                self.running[file].append((a, b))
                self.quiet[file] += [(x, y) for x, y, arg in _bodies(src.code, a, b) if not arg]
        self.types[file] = set(re.findall(r"\bexport\s+(?:type|interface)\s+(\w+)", src.code))
        imported, self.import_spans[file], self.unreadable[file] = _imports(src, self.folder)
        scope = {name: (file, name) for name in self.functions[file]}
        for local, (other, name, index) in imported.items():
            self.load(other)
            if name in self.functions[other]:
                scope.setdefault(local, (other, name))
            elif name not in self.types[other]:
                self.unreadable[file].append(
                    (index, f"`{name}` of {other}, not a function or value the scan can follow")
                )
        self.scope[file] = scope
        scripts = {n for n, (f, g) in scope.items() if g in self.callable[f]}
        self.direct[file] = _reaches(src, self.functions[file], scripts)
        return True

    def uses(self, file: str, start: int, end: int, skip: str | None = None):
        """Known functions named between `start` and `end`: (index, file, function)."""
        src, scope = self.sources[file], self.scope[file]
        if file not in self._names:
            names = "|".join(sorted(map(re.escape, scope), key=len, reverse=True)) or r"(?!)"
            self._names[file] = re.compile(rf"(?<![\w.$])(?:{names})\b(?!\s*:)")
        for m in self._names[file].finditer(src.code, start, end):
            name = m.group()
            if name == skip:
                continue
            index = m.start()
            if any(a <= index < b for a, b in self.import_spans[file]):
                continue
            if re.search(
                r"\b(?:function\s*\*?|const|let)\s*$", src.code[max(0, index - 20) : index]
            ):
                continue
            yield (index, *scope[name])

    def through(self, file: str, fn: str):
        """Every reach of a function, and of every function it calls, once for each call site:
        (kind, what, where, chain, the positions of the calls and of the reach). A helper that
        calls another twice counts its reaches twice, also when both calls are on one line.
        A call back into a function already on the chain is not entered again."""
        return self._through(file, fn, frozenset())[0]

    def _through(self, file: str, fn: str, stack: frozenset[tuple[str, str]]):
        key = (file, fn)
        if key in self._memo:
            return self._memo[key], frozenset()
        src = self.sources[file]
        start, end = self.functions[file][fn]
        out = [
            (kind, what, f"{file}:{src.line(i)}", (fn,), ((file, i),))
            for i, kind, what in self.direct[file]
            if start <= i <= end
        ]
        cut: set[tuple[str, str]] = set()
        inner = stack | {key}
        for i, other, g in self.uses(file, start, end, skip=fn):
            if (other, g) in inner:
                cut.add((other, g))
                continue
            sub, subcut = self._through(other, g, inner)
            cut |= subcut
            here = f"{g} ({file}:{src.line(i)})"
            out.extend(
                (kind, what, where, (fn, here, *chain[1:]), ((file, i), *sites))
                for kind, what, where, chain, sites in sub
            )
        cut.discard(key)
        if not cut:
            self._memo[key] = out
        return out, frozenset(cut)

    def top_level(self, file: str, skip: list[tuple[int, int]]):
        """The reaches of the code that runs when the file is imported, outside `skip`. A
        function named as a value in a table (`{ move: moveCheck }`) is not called on import;
        it is followed where a test calls it."""
        code = self.sources[file].code
        for r in self.in_span(file, 0, len(code)):
            i = r[5]
            if any(a <= i <= b for a, b in self.quiet[file] + skip):
                continue
            # `T(`, `T.f(`, `T?.f(` and `T["k"](` call; `T` alone only names it.
            called = _CALLED.match(code, i)
            named = called is None
            if not r[1] and named and any(a <= i <= b for a, b in self.running[file]):
                continue
            yield r

    def in_span(self, file: str, start: int, end: int):
        """Reaches between two indices of a file: (line, direct?, kind, what, via, index of the
        call site, positions of every call on the way). Each call site counts, by its position:
        two calls on one line are two."""
        src = self.sources[file]
        for i, kind, what in self.direct[file]:
            if start <= i <= end:
                yield src.line(i), True, kind, what, "", i, ()
        for i, other, fn in self.uses(file, start, end):
            for kind, what, where, chain, sites in self.through(other, fn):
                yield src.line(i), False, kind, what, " → ".join(chain) + f" at {where}", i, sites

    def tests(self, file: str) -> tuple[list[_Test], list[tuple[int, int, tuple[int, int] | None]]]:
        src = self.sources[file]
        code = src.code
        describes: list[tuple[str, int, int]] = []
        found: list[tuple[str, int, int]] = []
        hooks: list[tuple[int, int]] = []
        for m in re.finditer(r"(?<![\w.$])test((?:\s*\.\s*\w+)*)\s*\(", code):
            mods = set(re.findall(r"\w+", m.group(1)))
            paren = m.end() - 1
            end = _close(code, paren)
            title = src.literal(paren + 1)
            if "describe" in mods and title is not None:
                describes.append((title, m.start(), end))
            elif mods & {"beforeEach", "afterEach", "beforeAll", "afterAll"}:
                hooks.append((m.start(), end))
            elif mods <= {"only", "skip", "fixme", "fail", "slow"} and title is not None:
                found.append((title, m.start(), end))

        def path(index: int) -> tuple[list[str], tuple[int, int] | None]:
            inside = [(t, a, b) for t, a, b in describes if a < index <= b]
            inside.sort(key=lambda d: d[1])
            return [t for t, _, _ in inside], ((inside[-1][1], inside[-1][2]) if inside else None)

        tests = []
        for title, a, b in found:
            names, innermost = path(a)
            tests.append(_Test(" › ".join([*names, title]), a, b, innermost))
        return tests, [(a, b, path(a)[1]) for a, b in hooks]


def scan(folder: Path = TESTS, allow: tuple[Exempt, ...] | None = None) -> list[Report]:
    """Every reach past the screen in the browser tests of `folder` that R32 does not allow, and
    everything in them the scan cannot follow."""
    allow = ALLOW if allow is None else allow
    s = _Scan(folder)
    reports: list[Report] = []
    titles: dict[str, set[str]] = {}
    for file in _spec_files(folder):
        s.load(file)
        if _name(file) not in TRYOUT and _name(file) not in NOT_TRYOUT:
            reports.append(
                Report(file, 1, "", "file.unlisted", "a spec file in neither list of R32")
            )
        tests, hooks = s.tests(file)
        titles[_name(file)] = {t.title for t in tests}
        found: dict[str, list[tuple[int, bool, str, str, str, int, tuple]]] = {
            t.title: [] for t in tests
        }
        covered: list[tuple[int, int]] = []
        for t in tests:
            found[t.title].extend(s.in_span(file, t.start, t.end))
            covered.append((t.start, t.end))
        for a, b, scope in hooks:
            covered.append((a, b))
            for t in tests:
                if scope is None or scope[0] < t.start <= scope[1]:
                    found[t.title].extend(s.in_span(file, a, b))
        outside = list(s.top_level(file, covered))
        for line, _, kind, what, via, *_ in outside:
            reports.append(Report(file, line, "", kind, what, via))
        for title, items in found.items():
            entries = [e for e in allow if e.file == _name(file) and e.title == title]
            if any(e.only is None for e in entries):
                continue
            items = sorted(set(items), key=lambda r: (not r[1], r[0], r[5], r[2], r[3], r[4]))
            for e in entries:
                left = e.count
                kept = []
                for r in items:
                    if e.only is not None and r[2] in e.only and (left is None or left > 0):
                        left = None if left is None else left - 1
                    else:
                        kept.append(r)
                items = kept
            for line, _, kind, what, via, *_ in items:
                reports.append(Report(file, line, title, kind, what, via))
    # (1) Top-level code of a helper runs for every spec that imports it.
    for file in s.sources:
        if _SPEC_FILE.search(file):
            continue
        for line, _, kind, what, via, *_ in s.top_level(file, []):
            reports.append(Report(file, line, "", kind, what, via))
    # (3) The configuration of Playwright: set-up outside every test.
    config = folder.parent / CONFIG.name
    if config.is_file():
        src = Source(config, CONFIG.name)
        functions, _ = _functions(src)
        _, _, unreadable = _imports(src, folder)
        for i, kind, what in _reaches(src, functions, set()):
            # D-130: Playwright's device table (`devices["Desktop Chrome"]`) is read by name.
            if kind == "computed" and re.match(r"devices\b", src.code[i:]):
                continue
            reports.append(Report(CONFIG.name, src.line(i), "", kind, what))
        # D-130: `env` may hold only the test sign-in's build switch, R32's sign-in (c).
        for index, raw in src.strings.items():
            closing = index + len(raw) + 1
            if raw in _CONFIG_KEYS and re.match(r"\s*:", src.code[closing + 1 :]):
                unreadable.append((index, f'a quoted key "{raw}", which the scan does not read'))
        for m in re.finditer(r"(?<![\w$.])env\b(?!\s*:)", src.code):
            unreadable.append((m.start(), "an `env` not written out as its entries"))
        for m in re.finditer(r"\bprocess\s*\.\s*env\b", src.code):
            read = re.match(
                r"\s*(?:\?\.|\.)\s*\w+(?![\w$])(?!\s*(?:=(?![=>])|[-+*/%&|^]=|\?\?=|\|\|=|&&=))",
                src.code[m.end() :],
            )
            if read is None or re.search(
                r"\bdelete\s*$", src.code[max(0, m.start() - 10) : m.start()]
            ):
                unreadable.append(
                    (m.start(), "a write to `process.env`, or `process.env` handed on")
                )
        for m in re.finditer(r"(?<![\w$.])command\b(?!\s*:)", src.code):
            unreadable.append((m.start(), "a web server command not written out"))
        for n, m in enumerate(re.finditer(r"(?<![\w$.])command\s*:\s*", src.code)):
            if n > 0:
                unreadable.append((m.start(), "a second web server command"))
            elif src.whole_literal(m.end()) != WEB_SERVER_COMMAND:
                unreadable.append((m.start(), "a web server command other than today's"))
        for m in re.finditer(r"(?<![\w$.])env\s*:\s*", src.code):
            if not src.code.startswith("{", m.end()):
                unreadable.append((m.start(), "an `env` not written out as its entries"))
                continue
            for a, b in _arguments(src.code, m.end()):
                entry = re.fullmatch(r'\s*(\w+)\s*:\s*"([^"\\]*)"\s*', src.text[a:b])
                if entry is None or entry.groups() != SIGN_IN_ENV:
                    k = a + len(src.text[a:b]) - len(src.text[a:b].lstrip())
                    unreadable.append((k, "an `env` entry other than the test sign-in's switch"))
        for m in re.finditer(
            r"\b(globalSetup|globalTeardown|dependencies|storageState)\b", src.code
        ):
            unreadable.append((m.start(), f"`{m.group(1)}`, set-up outside the tests"))
        for i, what in unreadable:
            reports.append(
                Report(CONFIG.name, src.line(i), "", "unreadable", f"not readable: {what}")
            )
    for file, items in s.unreadable.items():
        for index, what in items:
            reports.append(
                Report(file, s.sources[file].line(index), "", "unreadable", f"not readable: {what}")
            )
    for e in allow:
        if e.title not in titles.get(e.file, set()):
            reports.append(
                Report(
                    e.file,
                    0,
                    e.title,
                    "allow.unmatched",
                    "an allow-list entry that matches no test",
                )
            )
    return sorted(set(reports), key=lambda r: (r.file, r.line, r.title, r.kind, r.what, r.via))


def scanned(folder: Path = TESTS) -> list[str]:
    """The files the scan reads: every spec file and the helpers they import."""
    s = _Scan(folder)
    for file in _spec_files(folder):
        s.load(file)
    return sorted(s.sources)


# --- The checks of V23 -------------------------------------------------------------------------


def _copy(tmp_path: Path) -> Path:
    """A copy of the tests folder for planting faults in, with the spec files laid out flat as
    before D-131 item 8 grouped them (`walks/`, `tools/`, `screens/`), so each plant goes into the
    file it names, beside the helpers. Their paths are written back one folder up; no line moves."""
    folder = tmp_path / "tests"
    shutil.copytree(TESTS, folder)
    shutil.copy(CONFIG, tmp_path / CONFIG.name)
    for spec in _spec_files(folder):
        if "/" not in spec:
            continue
        text = (folder / spec).read_text(encoding="utf-8")
        text = re.sub(r'(["`])\.\./([\w-]+\.js)', r"\1./\2", text)
        text = text.replace('"../../src/', '"../src/').replace(
            "../../../../tests/", "../../../tests/"
        )
        (folder / spec).unlink()
        (folder / _name(spec)).write_text(text, encoding="utf-8", newline="\n")
    return folder


def _append(folder: Path, file: str, lines: list[str]) -> int:
    """Adds lines at the end of a file (no line before them moves); returns the first's number."""
    path = folder / file
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    if text and not text.endswith("\n"):
        text += "\n"
    path.write_text(text + "".join(f"{line}\n" for line in lines), encoding="utf-8", newline="\n")
    return text.count("\n") + 1


def _new(folder: Path, baseline: list[Report]) -> list[Report]:
    planted = scan(folder)
    assert set(baseline) <= set(planted), "a plant hid a report that was there before"
    return [r for r in planted if r not in set(baseline)]


def test_v23_the_seven_plants_are_reported_by_file_and_line(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    baseline = scan(folder)
    expected = set()
    # 1. `apply(page, …)` of canvas.ts in planning.spec.ts, which no longer imports it: the plant
    # brings its own import, so the reach is found through the helper.
    at = _append(
        folder,
        "planning.spec.ts",
        [
            'import { apply } from "./canvas.js";',
            'test("plant 1", async ({ page }) => {',
            '  await apply(page, { name: "sketch.add", version: 1, args: {} });',
            "});",
        ],
    )
    expected.add(("planning.spec.ts", at + 2))
    # 2. A helper that posts to /dev/agent-command, called from programme.spec.ts.
    _append(
        folder,
        "session.ts",
        [
            "export async function plantAgent(request: APIRequestContext): Promise<void> {",
            '  await request.post("/dev/agent-command", { data: {} });',
            "}",
        ],
    )
    at = _append(
        folder,
        "programme.spec.ts",
        [
            'import { plantAgent } from "./session.js";',
            'test("plant 2", async ({ request }) => {',
            "  await plantAgent(request);",
            "});",
        ],
    )
    expected.add(("programme.spec.ts", at + 2))
    # 3. A page-link member not on the read list, in map.spec.ts.
    at = _append(
        folder,
        "map.spec.ts",
        [
            'test("plant 3", async ({ page }) => {',
            '  await page.evaluate(() => window.arcazar?.select("b1"));',
            "});",
        ],
    )
    expected.add(("map.spec.ts", at + 1))
    # 4. `sessionStorage.setItem` through `addInitScript`, in plot-trace.spec.ts.
    at = _append(
        folder,
        "plot-trace.spec.ts",
        [
            'test("plant 4", async ({ page }) => {',
            "  await page.addInitScript(() => {",
            '    sessionStorage.setItem("arcazar.units", "imperial");',
            "  });",
            "});",
        ],
    )
    expected.add(("plot-trace.spec.ts", at + 2))
    # 5. `page.route` answering the state route with `route.fulfill`, in sketch.spec.ts.
    at = _append(
        folder,
        "sketch.spec.ts",
        [
            'test("plant 5", async ({ page }) => {',
            '  await page.route("**/api/v1/projects/*/state", async (route) => {',
            "    await route.fulfill({ json: {} });",
            "  });",
            "});",
        ],
    )
    expected.add(("sketch.spec.ts", at + 1))
    # 6. An aliased apply, in views.spec.ts.
    at = _append(
        folder,
        "views.spec.ts",
        [
            'test("plant 6", async ({ page }) => {',
            "  await page.evaluate(async () => {",
            "    const link = window.arcazar;",
            '    await link?.apply({ name: "sketch.add", version: 1, args: {} });',
            "  });",
            "});",
        ],
    )
    expected.add(("views.spec.ts", at + 2))
    # 7. A new spec file in neither list, which reaches nothing past the screen.
    _append(
        folder,
        "plant-new.spec.ts",
        [
            'import { test } from "@playwright/test";',
            'test("plant 7", async ({ page }) => {',
            '  await page.goto("/");',
            "});",
        ],
    )
    expected.add(("plant-new.spec.ts", 1))

    new = _new(folder, baseline)
    assert sorted((r.file, r.line) for r in new) == sorted(expected), "\n".join(map(str, new))


def test_v23_a_get_of_the_history_is_allowed_and_a_post_is_not(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    baseline = scan(folder)
    at = _append(
        folder,
        "two-projects.spec.ts",
        [
            'test("plant: read the history", async ({ request }) => {',
            "  await request.get(`/api/v1/projects/${project}/history`);",
            "});",
            'test("plant: post to the history", async ({ request }) => {',
            "  await request.post(`/api/v1/projects/${project}/history`);",
            "});",
        ],
    )
    new = _new(folder, baseline)
    assert [(r.file, r.line, r.kind) for r in new] == [
        ("two-projects.spec.ts", at + 4, "request POST /api/v1/projects/{id}/history")
    ], "\n".join(map(str, new))


# What the scan cannot follow is reported, not passed (fail closed). Each plant: the file it is
# added to, its lines, and the index of the line it must be reported at (None: line 1 of a new
# file that is in neither list).
_CLOSED: tuple[tuple[str, list[str], int | tuple[int, ...] | None], ...] = (
    # 1. Imports the scan does not follow.
    ("units.spec.ts", ['import * as helpers from "./session.js";'], 0),
    ("units.spec.ts", ['import workspace from "./workspace.js";'], 0),
    ("canvas.ts", ['export { signIn as enter } from "./session.js";'], 0),
    ("canvas.ts", ['export * from "./session.js";'], 0),
    ("units.spec.ts", ['import { defineConfig } from "../playwright.config.js";'], 0),
    ("units.spec.ts", ['import "./frames.js";'], 0),
    # 2. Requests through another receiver.
    (
        "units.spec.ts",
        [
            'test("plant: request by another name", async ({ request }) => {',
            "  const api = request;",
            '  await api.post("/dev/agent-command");',
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: fetch of globalThis", async ({ page }) => {',
            '  await page.evaluate(() => globalThis.fetch("/dev/register-off", { method: "POST" }));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: XMLHttpRequest", async ({ page }) => {',
            '  await page.evaluate(() => new XMLHttpRequest().open("POST", "/dev/agent-command"));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: sendBeacon", async ({ page }) => {',
            '  await page.evaluate(() => navigator.sendBeacon("/dev/agent-command"));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: a request context", async ({ playwright }) => {',
            "  const api = await playwright.request.newContext();",
            "});",
        ],
        1,
    ),
    # 3. Routes on another receiver, and an answer given outside the route's own handler.
    (
        "units.spec.ts",
        [
            'test("plant: route of the context", async ({ page }) => {',
            '  await page.context().route("**/api/v1/**", (r) => r.continue({ url: "/dev/x" }));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            "async function answerState(r: Route): Promise<void> {",
            "  await r.fulfill({ json: {} });",
            "}",
            'test("plant: an answer in a named handler", async ({ page }) => {',
            '  await page.route("**/api/v1/projects/*/state", (r) => answerState(r));',
            "});",
        ],
        4,
    ),
    # 4. A path that is not one whole literal.
    (
        "units.spec.ts",
        [
            'test("plant: a joined path", async ({ request }) => {',
            '  await request.post("/api/v1/projects" + "/1/commands");',
            "});",
        ],
        1,
    ),
    # 5. A class in a helper.
    (
        "session.ts",
        [
            "export class Agent {",
            "  async go(request: APIRequestContext): Promise<void> {",
            '    await request.post("/dev/agent-command");',
            "  }",
            "}",
        ],
        (0, 2),  # the class, and its request, outside every function of the helper
    ),
    # 6. Spec files Playwright runs that `*.spec.ts` alone would miss.
    ("plants/deep.spec.ts", ['import { test } from "@playwright/test";'], None),
    ("plant-other.test.ts", ['import { test } from "@playwright/test";'], None),
    ("plant-script.spec.js", ['import { test } from "@playwright/test";'], None),
    # 7. Saved state and page scripts.
    ("units.spec.ts", ['test.use({ storageState: "signed-in.json" });'], 0),
    (
        "units.spec.ts",
        [
            'test("plant: a script tag", async ({ page }) => {',
            '  await page.addScriptTag({ path: "plant.js" });',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'const plantScript = "window.arcazar.undo()";',
            'test("plant: a script in a value", async ({ page }) => {',
            "  await page.evaluate(plantScript);",
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: $eval of a value", async ({ page }) => {',
            '  await page.$eval("body", plantScript);',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: eval", async ({ page }) => {',
            '  await page.evaluate(() => eval("window.arcazar.undo()"));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: new Function", async ({ page }) => {',
            '  await page.evaluate(() => new Function("return window.arcazar.undo()")());',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: a storage alias", async ({ page }) => {',
            "  await page.evaluate(() => {",
            "    const s = localStorage;",
            '    s.setItem("arcazar.units", "imperial");',
            "  });",
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: Object.assign of storage", async ({ page }) => {',
            '  await page.evaluate(() => Object.assign(localStorage, { "arcazar.units": "x" }));',
            "});",
        ],
        1,
    ),
)


def test_r32_what_the_scan_cannot_follow_is_reported_by_file_and_line(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    baseline = scan(folder)
    expected = set()
    for file, lines, index in _CLOSED:
        (folder / file).parent.mkdir(parents=True, exist_ok=True)
        at = _append(folder, file, lines)
        for k in (0,) if index is None else (index,) if isinstance(index, int) else index:
            expected.add((file, 1 if index is None else at + k))
    new = _new(folder, baseline)
    assert {(r.file, r.line) for r in new} == expected, "\n".join(map(str, new))


@pytest.mark.parametrize(
    "title",
    [
        "V20: a failed check, a thrown view and the switch each leave the rest working",
        "C6: a room dragged near a grid line snaps onto the wall face; far off, or snap off, it "
        "lands as dropped",
    ],
    ids=["V20", "C6"],
)
def test_r32_an_exempt_fault_test_is_exempt_only_for_its_own_calls(
    tmp_path: Path, title: str
) -> None:
    # A link `apply` added to a planted-fault test is reported: the entry exempts only its
    # `arcazar.plant` (and `arcazar.off`) settings. The apply goes on the test's last line, so no
    # line moves.
    folder = _copy(tmp_path)
    baseline = scan(folder)
    s = _Scan(folder)
    s.load("planning.spec.ts")
    test = next(t for t in s.tests("planning.spec.ts")[0] if t.title == title)
    last = s.sources["planning.spec.ts"].line(test.end)
    path = folder / "planning.spec.ts"
    rows = path.read_text(encoding="utf-8").split("\n")
    rows[last - 1] = (
        '  await page.evaluate(() => window.arcazar?.apply({ name: "sketch.add", version: 1, '
        "args: {} })); " + rows[last - 1].lstrip()
    )
    path.write_text("\n".join(rows), encoding="utf-8", newline="\n")
    new = _new(folder, baseline)
    assert [(r.file, r.line, r.kind) for r in new] == [("planning.spec.ts", last, "link.apply")], (
        "\n".join(map(str, new))
    )


# The second review: set-up outside the tests, sources, and more page scripts. Each plant: the
# file it is added to (a path from the tests folder; `../` is the folder above it), its lines,
# and the index of the line it must be reported at.
_CLOSED_2: tuple[tuple[str, list[str], int | tuple[int, ...]], ...] = (
    # 1. Top-level code of a helper runs for every spec that imports it.
    (
        "workspace.ts",
        [
            "test.beforeEach(async ({ request }) => {",
            '  await request.post("/dev/agent-command");',
            "});",
        ],
        1,
    ),
    ("workspace.ts", ['test.use({ storageState: "signed-in.json" });'], 0),
    # 2. Values from the application's source, other than the named controls list.
    ("units.spec.ts", ['import { ServerClient } from "../src/state/serverClient.js";'], 0),
    ("units.spec.ts", ['import { controls, saveAll } from "../src/shell/commands.js";'], 0),
    ("units.spec.ts", ['import * as core from "../src/state/generated/core-api.js";'], 0),
    (
        "units.spec.ts",
        [
            'test("plant: fetch handed over", async ({ page }) => {',
            '  await page.evaluate(() => { const send = fetch; void send("/dev/agent-command"); });',
            "});",
        ],
        1,
    ),
    # 3. Set-up in the Playwright configuration, outside every test.
    (
        "../playwright.config.ts",
        [
            "export const plantConfig = {",
            '  globalSetup: "./global-setup.ts",',
            '  globalTeardown: "./global-teardown.ts",',
            '  use: { storageState: "signed-in.json" },',
            '  projects: [{ name: "after", dependencies: ["setup"] }],',
            "};",
        ],
        (1, 2, 3, 4),
    ),
    ("../playwright.config.ts", ['void request.post("/dev/agent-command");'], 0),
    # The configuration's two allowances (D-130): the device table, and the test sign-in's build
    # switch. Anything else of those kinds is reported.
    ("../playwright.config.ts", ['export const plantDevice = other["Desktop Chrome"];'], 0),
    (
        "../playwright.config.ts",
        [
            "export const plantEnv = {",
            "  env: {",
            '    VITE_SIGN_IN: "development",',
            '    VITE_FAKE: "1",',
            "  },",
            "};",
        ],
        3,
    ),
    ("../playwright.config.ts", ['export const plantSignIn = { env: { VITE_SIGN_IN: "1" } };'], 0),
    ("../playwright.config.ts", ["export const plantTeardown = { globalTeardown: 'x' };"], 0),
    ("../playwright.config.ts", ['export const plantState = { storageState: "x" };'], 0),
    ("../playwright.config.ts", ['export const plantAfter = { dependencies: ["x"] };'], 0),
    # 4. Page scripts from text.
    (
        "units.spec.ts",
        [
            'test("plant: setContent", async ({ page }) => {',
            '  await page.setContent("<script>window.arcazar.undo()</script>");',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: Function", async ({ page }) => {',
            '  await page.evaluate(() => Function("return window.arcazar.undo()")());',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: indirect eval", async ({ page }) => {',
            '  await page.evaluate(() => (0, eval)("window.arcazar.undo()"));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: setTimeout of text", async ({ page }) => {',
            '  await page.evaluate(() => setTimeout("window.arcazar.undo()", 0));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: insertAdjacentHTML", async ({ page }) => {',
            '  await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", "<b>"));',
            "});",
        ],
        1,
    ),
    # 5. Members named by a string, on any receiver.
    (
        "units.spec.ts",
        [
            'test("plant: globalThis by string", async ({ page }) => {',
            '  await page.evaluate(() => globalThis["arcazar"].undo());',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: self by string", async ({ page }) => {',
            '  await page.evaluate(() => self["arcazar"]?.undo());',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: request by string", async ({ request }) => {',
            '  await request["post"]("/dev/agent-command");',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: evaluate by string", async ({ page }) => {',
            '  await page["evaluate"]("window.arcazar.undo()");',
            "});",
        ],
        1,
    ),
    # Third review. Calls through a computed key.
    (
        "units.spec.ts",
        [
            'test("plant: request by a computed key", async ({ request }) => {',
            '  const method = "post";',
            '  await request[method]("/dev/agent-command");',
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: page by a computed key", async ({ page }) => {',
            '  const name = "evaluate";',
            '  await page[name]("window.arcazar.undo()");',
            "});",
        ],
        2,
    ),
    # `env` by shorthand, and writes to `process.env`, in the configuration.
    (
        "../playwright.config.ts",
        ['const env = { VITE_FAKE: "1" };', "export const plantShort = { webServer: { env } };"],
        (0, 1),
    ),
    ("../playwright.config.ts", ['process.env.VITE_FAKE = "1";'], 0),
    ("../playwright.config.ts", ['Object.assign(process.env, { VITE_FAKE: "1" });'], 0),
    # `eval`, `Function` and a timer given text, as members.
    (
        "units.spec.ts",
        [
            'test("plant: eval of globalThis", async ({ page }) => {',
            '  await page.evaluate(() => globalThis.eval("window.arcazar.undo()"));',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: Function of window", async ({ page }) => {',
            '  await page.evaluate(() => window.Function("return window.arcazar.undo()")());',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: setTimeout of window", async ({ page }) => {',
            '  await page.evaluate(() => window.setTimeout("window.arcazar.undo()", 0));',
            "});",
        ],
        1,
    ),
    # A timer given anything but a function written out or its `new Promise` executor's first
    # parameter (D-130).
    (
        "units.spec.ts",
        [
            'test("plant: a timer given a text variable", async ({ page }) => {',
            '  await page.evaluate(() => { const code = "window.arcazar.undo()"; setTimeout(code, 0); });',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            "async function plantLater(run: () => void): Promise<void> {",
            "  setTimeout(run, 0);",
            "}",
            'test("plant: a timer given a parameter", async () => {',
            "  await plantLater(() => undefined);",
            "});",
        ],
        4,
    ),
    # A timer's allowances held exactly: a number has a leading digit; the executor's first
    # parameter is not assigned, declared again or taken by a nested function there.
    (
        "units.spec.ts",
        [
            'test("plant: a timer given an underscore", async ({ page }) => {',
            '  await page.evaluate(() => { const _ = "window.arcazar.undo()"; setTimeout(_, 0); });',
            "});",
        ],
        1,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: a resolve reassigned", async ({ page }) => {',
            "  await page.evaluate(",
            '    () => new Promise((r) => { r = "window.arcazar.undo()"; setTimeout(r, 0); }),',
            "  );",
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: a resolve declared again", async ({ page }) => {',
            "  await page.evaluate(",
            '    () => new Promise((r) => { { const r = "window.arcazar.undo()"; setTimeout(r, 0); } }),',
            "  );",
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            'test("plant: a resolve taken by a nested function", async ({ page }) => {',
            "  await page.evaluate(",
            '    () => new Promise((r) => ["window.arcazar.undo()"].forEach((r) => setTimeout(r, 0))),',
            "  );",
            "});",
        ],
        2,
    ),
    # A read to a `/dev/` path written after something else.
    (
        "units.spec.ts",
        [
            'test("plant: a get to a joined dev path", async ({ request }) => {',
            '  const base = "";',
            "  const api = request;",
            "  await api.get(`${base}/dev/register-off`);",
            "});",
        ],
        3,
    ),
    # Quoted keys in the configuration.
    (
        "../playwright.config.ts",
        [
            "export const plantQuoted = {",
            '  "command": "pnpm run build-dev --local",',
            '  "env": { VITE_FAKE: "1" },',
            '  "storageState": "signed-in.json",',
            '  "globalSetup": "./setup.ts",',
            "};",
        ],
        (1, 2, 3, 4),
    ),
    # A table's name caught, or taken by an object's or a class's method.
    (
        "units.spec.ts",
        [
            "const C1 = { post: 1 };",
            'test("plant: a table name caught", async ({ request }) => {',
            '  try { throw request; } catch (C1) { await C1["post"]("/dev/agent-command"); }',
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            "const C2 = { post: 1 };",
            "const plantHolder = {",
            '  async go(C2: APIRequestContext) { await C2["post"]("/dev/agent-command"); },',
            "};",
            'test("plant: a table name as a method parameter", async ({ request }) => {',
            "  await plantHolder.go(request);",
            "});",
        ],
        5,
    ),
    (
        "units.spec.ts",
        [
            "const C3 = { post: 1 };",
            "class PlantAgent {",
            '  async go(C3: APIRequestContext) { await C3["post"]("/dev/agent-command"); }',
            "}",
        ],
        (1, 2),
    ),
    # A top-level value whose code runs on import: its calls are scanned.
    (
        "workspace.ts",
        [
            "export const ready = test.beforeEach(async ({ request }) => {",
            '  await request.post("/dev/agent-command");',
            "});",
        ],
        1,
    ),
    (
        "session.ts",
        [
            "async function seedByLink(page: Page): Promise<void> {",
            "  await page.evaluate(() => window.arcazar?.undo());",
            "}",
            "export const seeded = seedByLink(sharedPage);",
        ],
        3,
    ),
    # A table's function called through a member at load time.
    (
        "workspace.ts",
        [
            "const SEED = {",
            "  zone: async (page: Page) => {",
            "    await page.evaluate(() => window.arcazar?.undo());",
            "  },",
            "};",
            "export const seed = test.beforeEach(async ({ page }) => {",
            "  await SEED.zone(page);",
            "});",
        ],
        6,
    ),
    # The web server's command by shorthand, and a second command.
    (
        "../playwright.config.ts",
        [
            'const command = "pnpm run build-dev --local";',
            "export const plantCommand = { webServer: { command } };",
        ],
        (0, 1),
    ),
    (
        "../playwright.config.ts",
        [
            "export const plantSecond = {",
            "  command: `pnpm run build-dev && uv run --no-sync python ../../tests/web/server/harness.py"
            " --port ${port} --web dist-dev`,",
            "};",
        ],
        1,
    ),
    # A table's name declared again, or taken as a parameter, is not the table.
    (
        "units.spec.ts",
        [
            "const R = { post: 1 };",
            'test("plant: a table name declared again", async ({ request }) => {',
            "  const R = request;",
            '  await R["post"]("/dev/agent-command");',
            "});",
        ],
        3,
    ),
    (
        "units.spec.ts",
        [
            "const Q = { post: 1 };",
            'test("plant: a table name as a parameter", async ({ request }) => {',
            '  await ((Q: APIRequestContext) => Q["post"]("/dev/agent-command"))(request);',
            "});",
        ],
        2,
    ),
    # A read on another receiver, to a path that is not an allowed read.
    (
        "units.spec.ts",
        [
            'test("plant: a get by another name", async ({ request }) => {',
            "  const api = request;",
            '  await api.get("/dev/register-off");',
            '  await api.head("/api/v1/projects/1/commands");',
            "});",
        ],
        (2, 3),
    ),
    # A string key is read only from a `const` object literal of the same file (a data table).
    (
        "units.spec.ts",
        [
            'import { SCREENS } from "./workspace.js";',
            'test("plant: a string key on an imported table", async () => {',
            '  void SCREENS["plan"];',
            "});",
        ],
        2,
    ),
    (
        "units.spec.ts",
        [
            "const plantMade = Object.freeze({ a: 1 });",
            'test("plant: a string key on a table made by a call", async () => {',
            '  void plantMade["a"];',
            "});",
        ],
        2,
    ),
    # A function named in a table is not called on import; it is followed where a test calls
    # it through the table, in a loop.
    (
        "units.spec.ts",
        [
            "async function plantUndo(page: Page): Promise<void> {",
            "  await page.evaluate(() => window.arcazar?.undo());",
            "}",
            "const PLANT_TABLE: Record<string, (page: Page) => Promise<void>> = {",
            '  "plant.undo": plantUndo,',
            "  plantMade: () => plantUndo(sharedPage),",
            "};",
            'for (const key of ["plant.undo"]) {',
            "  test(`plant: through the table ${key}`, async ({ page }) => {",
            "    const run = PLANT_TABLE[key];",
            "    await run?.(page);",
            "  });",
            "}",
        ],
        9,
    ),
)


def test_r32_set_up_outside_the_tests_is_reported_by_file_and_line(tmp_path: Path) -> None:
    folder = _copy(tmp_path)
    baseline = scan(folder)
    expected = set()
    for file, lines, index in _CLOSED_2:
        at = _append(folder, file, lines)
        name = file.removeprefix("../")
        expected |= {(name, at + k) for k in ((index,) if isinstance(index, int) else index)}
    new = _new(folder, baseline)
    assert {(r.file, r.line) for r in new} == expected, "\n".join(map(str, new))


def test_r32_the_web_server_command_is_pinned(tmp_path: Path) -> None:
    # A flag added to the web server's command (here `--local`, the permanent database) is
    # reported at its line; the plant edits the line in place.
    folder = _copy(tmp_path)
    baseline = scan(folder)
    config = tmp_path / CONFIG.name
    rows = config.read_text(encoding="utf-8").split("\n")
    line = next(k for k, row in enumerate(rows, 1) if "--web dist-dev" in row)
    rows[line - 1] = rows[line - 1].replace("--web dist-dev", "--web dist-dev --local")
    config.write_text("\n".join(rows), encoding="utf-8", newline="\n")
    new = _new(folder, baseline)
    assert [(r.file, r.line) for r in new] == [(CONFIG.name, line)], "\n".join(map(str, new))


def test_r32_every_call_site_is_counted(tmp_path: Path) -> None:
    # A call made twice on one line, directly or through a helper, is two call sites: an entry
    # that exempts one leaves the other reported.
    folder = _copy(tmp_path)
    baseline = scan(folder)
    _append(
        folder,
        "session.ts",
        [
            "export async function undoOnce(page: Page): Promise<void> {",
            "  await page.evaluate(() => window.arcazar?.undo());",
            "}",
            "export async function undoTwice(page: Page): Promise<void> {",
            "  await undoOnce(page);",
            "  await undoOnce(page);",
            "}",
            "export async function undoTwiceOnOneLine(page: Page): Promise<void> {",
            "  await Promise.all([undoOnce(page), undoOnce(page)]);",
            "}",
        ],
    )
    at = _append(
        folder,
        "units.spec.ts",
        [
            'import { undoOnce, undoTwice, undoTwiceOnOneLine } from "./session.js";',
            'test("plant: twice by a helper", async ({ page }) => {',
            "  await undoOnce(page); await undoOnce(page);",
            "});",
            'test("plant: twice directly", async ({ page }) => {',
            "  await page.evaluate(() => { window.arcazar?.undo(); window.arcazar?.undo(); });",
            "});",
            'test("plant: twice inside a helper", async ({ page }) => {',
            "  await undoTwice(page);",
            "});",
            'test("plant: twice on one line of a helper", async ({ page }) => {',
            "  await undoTwiceOnOneLine(page);",
            "});",
        ],
    )
    once = tuple(
        Exempt("units.spec.ts", title, "A plant: one undo is exempt.", ("link.undo",), 1)
        for title in (
            "plant: twice by a helper",
            "plant: twice directly",
            "plant: twice inside a helper",
            "plant: twice on one line of a helper",
        )
    )
    planted = scan(folder, ALLOW + once)
    assert set(baseline) <= set(planted)
    new = [r for r in planted if r not in set(baseline)]
    assert sorted((r.file, r.line, r.kind) for r in new) == [
        ("units.spec.ts", at + 2, "link.undo"),
        ("units.spec.ts", at + 5, "link.undo"),
        ("units.spec.ts", at + 8, "link.undo"),
        ("units.spec.ts", at + 11, "link.undo"),
    ], "\n".join(map(str, new))


def test_r32_helpers_that_call_each_other_are_followed_both_ways(tmp_path: Path) -> None:
    # cycleA reaches the link and calls cycleB; cycleB calls cycleA. A test that calls cycleB
    # after one that calls cycleA must still be reported.
    folder = _copy(tmp_path)
    baseline = scan(folder)
    _append(
        folder,
        "session.ts",
        [
            "export async function cycleA(page: Page, n: number): Promise<void> {",
            "  await page.evaluate(() => window.arcazar?.undo());",
            "  if (n > 0) await cycleB(page, n - 1);",
            "}",
            "export async function cycleB(page: Page, n: number): Promise<void> {",
            "  await cycleA(page, n);",
            "}",
        ],
    )
    at = _append(
        folder,
        "units.spec.ts",
        [
            'import { cycleA, cycleB } from "./session.js";',
            'test("plant: cycle a", async ({ page }) => {',
            "  await cycleA(page, 1);",
            "});",
            'test("plant: cycle b", async ({ page }) => {',
            "  await cycleB(page, 1);",
            "});",
        ],
    )
    new = _new(folder, baseline)
    assert {(r.file, r.line) for r in new} == {
        ("units.spec.ts", at + 2),
        ("units.spec.ts", at + 5),
    }, "\n".join(map(str, new))


def test_r32_the_call_pattern_takes_linear_time() -> None:
    # CodeQL: a name followed by many ` []` could make `_CALLED` backtrack exponentially. The
    # text has no call, so the pattern must fail, and fail fast.
    text = "$" + " []" * 5000
    started = time.perf_counter()
    assert _CALLED.match(text) is None
    took = time.perf_counter() - started
    assert took < 1.0, f"{took:.2f} s"


def _r32() -> tuple[str, str]:
    rows = SPEC.read_text(encoding="utf-8").splitlines()
    return (
        next(r for r in rows if r.startswith("| R32 |")),
        next(r for r in rows if r.startswith("| R33 |")),
    )


def _between(text: str, start: str, end: str) -> list[str]:
    return re.findall(r"`([^`]+)`", text.split(start, 1)[1].split(end, 1)[0])


def test_v23_the_lists_are_those_of_r32_and_every_entry_is_exact() -> None:
    r32, r33 = _r32()
    assert list(READS) == _between(r32, "`apps/web/src/state/pageLink.ts`):", "each written")
    assert set(ALLOWED_REQUESTS) == {
        q for q in _between(r32, "(b)", "(e)") if q.split(" ")[0] in ("GET", "POST")
    }
    walks = sorted(set(re.findall(r"tryout-[a-z]\.spec\.ts", r33)))
    named = _between(r32, "The files that walk try-out paths are", "(each")
    assert walks == ["tryout-a.spec.ts", "tryout-b.spec.ts", "tryout-c.spec.ts"]
    assert list(TRYOUT) == walks + [f"{n}.spec.ts" for n in named]
    named = _between(r32, "The files that are not try-out paths are", "(measurements")
    assert list(NOT_TRYOUT) == [f"{n}.spec.ts" for n in named]
    # The scanned list: every file Playwright runs and every helper of the folder, at any depth,
    # followed from the specs.
    helpers = {p.relative_to(TESTS).as_posix() for p in TESTS.rglob("*.ts")}
    assert scanned() == sorted(helpers | set(_spec_files(TESTS)))
    # Playwright runs the folder the scan reads, with its default `testMatch`: a project only
    # narrows it, to spec files named in full.
    config = CONFIG.read_text(encoding="utf-8")
    assert re.findall(r"\btestDir\s*:\s*\"([^\"]*)\"", config) == [TESTS.name]
    assert TESTS.parent == CONFIG.parent
    named = re.findall(r"\b(?:testMatch|testIgnore)\s*:\s*([^,}\n]+)", config)
    timing = re.search(r"\bconst\s+TIMING\s*=\s*\[([^\]]*)\]", config)
    assert timing is not None
    files = re.findall(r'"([^"]*)"', timing.group(1))
    # B0.23 V16: the pictures have a run of their own too, and it is in the pipeline.
    pictures = re.search(r'\bconst PICTURES = "([^"]*)";', config)
    assert pictures is not None
    files.append(pictures.group(1))
    assert "const APART = [...TIMING, PICTURES];" in config
    assert "run: just pictures" in (ROOT / ".github/workflows/checks.yml").read_text("utf-8")
    for value in named:
        value = value.strip()
        assert value in ("TIMING", "PICTURES", "APART") or re.fullmatch(r'"[^"*?/\\]+"', value), (
            value
        )
        files += re.findall(r'"([^"]*)"', value)
    assert files and set(files) <= {_name(f) for f in _spec_files(TESTS)}, files

    typing = {
        (
            "sketch.spec.ts",
            "V8: what is typed in Properties is kept when another change lands before Enter",
            "link.undo",
        ),
        (
            "sketch.spec.ts",
            "a selection in a Properties field survives a value that lands before typing",
            "link.undo",
        ),
        (
            "element-questions.spec.ts",
            "a change never blanks the panel's values while the core answers",
            "link.apply",
        ),
    }
    # Approved by the owner (D-130): states no screen can make yet, one call each.
    not_yet = {
        (
            "elements-table.spec.ts",
            "D-100: a value outside its usual range is kept and noted, in the table and in "
            "Properties",
            "link.apply",
        ),
        (
            "elements-table.spec.ts",
            "a long Elements list scrolls inside the panel; the panel stays within the window",
            "link.apply",
        ),
        (
            "elements-table.spec.ts",
            "a long Elements list scrolls inside the panel; the panel stays within the window",
            "link.select",
        ),
    }
    # The calls of planted-fault and switch-off tests: their settings and the register's switch.
    faults = {
        "storage.write arcazar.plant",
        "storage.write arcazar.off",
        "request POST /dev/register-off",
    }
    s = _Scan(TESTS)
    where = {_name(f): f for f in _spec_files(TESTS)}
    for e in ALLOW:
        assert e.file in TRYOUT + NOT_TRYOUT and e.file in where, e
        s.load(where[e.file])
        assert e.title in {t.title for t in s.tests(where[e.file])[0]}, e
        assert len(e.reason.strip()) > 20, e
        if e.file in TRYOUT:
            assert (
                (
                    e.only is not None
                    and set(e.only) <= faults
                    and e.count is None
                    and re.match(r"Planted fault|Switch-off", e.reason)
                )
                or (e.only == ("request POST /dev/agent-command",) and e.count is None)
                or (
                    e.only is not None
                    and len(e.only) == 1
                    and e.count == 1
                    and (e.file, e.title, e.only[0]) in typing
                )
                or (
                    e.only is not None
                    and len(e.only) == 1
                    and e.count == 1
                    and (e.file, e.title, e.only[0]) in not_yet
                    and e.reason.startswith("Not yet on screen")
                    and re.search(r"\(D-\d{3}\)", e.reason) is not None
                )
            ), e
    assert len({(e.file, e.title, e.only) for e in ALLOW}) == len(ALLOW)


def test_v23_the_real_folder_reports_nothing() -> None:
    reports = scan()
    assert reports == [], f"{len(reports)} reports:\n" + "\n".join(map(str, reports))


def test_d131_the_walks_never_open_a_prepared_model() -> None:
    # D-131 item 5: the try-out walks build through the screen; their files never name the
    # prepared-model helper or its route.
    walks = sorted(TESTS.rglob("tryout-*.spec.ts"))
    assert len(walks) >= 3
    for walk in walks:
        text = walk.read_text(encoding="utf-8")
        assert "openPrepared" not in text and "/dev/fixture" not in text, walk.name


def test_d131_the_browser_tests_are_grouped_by_kind() -> None:
    # D-131 item 8: the walks of R33 in `walks/`, the other try-out files of R32 in `tools/`, the
    # files that are not try-out paths in `screens/`; each name once; the helpers stay beside them
    # and the prepared models in `fixtures/`.
    files = _spec_files(TESTS)
    assert len({_name(f) for f in files}) == len(files), "a spec file's name is used twice"
    for f in files:
        name = _name(f)
        folder = (
            "walks"
            if name.startswith("tryout-")
            else "tools"
            if name in TRYOUT
            else "screens"
            if name in NOT_TRYOUT
            else None
        )
        assert f == f"{folder}/{name}", f
    assert all("/" not in p.relative_to(TESTS).as_posix() for p in TESTS.glob("*.ts"))
    assert sorted(p.suffix for p in (TESTS / "fixtures").iterdir()) == [".json"] * len(
        list((TESTS / "fixtures").iterdir())
    )
