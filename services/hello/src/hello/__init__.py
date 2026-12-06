"""Calls `core-hello` through its Python binding.

This package exists to prove the route from Python into the Rust core. It holds no
product logic. The server arrives with work package B0.4.
"""

from hello.core import hello_value

__all__ = ["hello_value"]
