"""Calls the core's entry point through its Python binding, `core_py`.

This package proves the route from Python into the Rust core. It holds no product logic.
The server arrives with work package B0.4.
"""

from hello.core import empty_state_hash, run_script

__all__ = ["empty_state_hash", "run_script"]
