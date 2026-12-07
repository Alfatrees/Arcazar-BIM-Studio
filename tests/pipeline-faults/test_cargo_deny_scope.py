"""Found in the re-check of B0.1: `deny.toml` sets rules on unknown registries and git sources,
but the recipe ran only the licence part of cargo-deny, so those rules were never applied."""

import re


def test_licences_recipe_runs_bans_licences_and_sources(root):
    recipe = re.search(r"^licences:\n((?:    .*\n)+)", (root / "justfile").read_text(), re.M)
    assert recipe, "the justfile has no licences recipe"
    deny = [line for line in recipe.group(1).splitlines() if "cargo deny" in line]
    assert deny, "the licences recipe does not run cargo deny"
    assert re.search(r"check\s+bans\s+licenses\s+sources\b", deny[0]), deny[0]
