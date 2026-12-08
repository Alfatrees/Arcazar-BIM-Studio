"""The link to the Rust core. The only module that imports the binding, `core_py`."""

import json

import core_py

EMPTY = json.dumps(
    {"project": "0193d000000070008000000000000001", "option": "0193d000000070008000000000000002"}
)


def empty_state_hash() -> str:
    """The state hash of an empty project: 64 hex digits, from the core."""
    return core_py.Project.open(EMPTY).state_hash()


def run_script(script: str) -> str:
    """Run a command script on an empty model. Returns the core's JSON answer."""
    return core_py.run_script(script)
