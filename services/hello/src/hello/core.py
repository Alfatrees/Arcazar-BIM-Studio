"""The link to the Rust core. The only module that imports the binding."""

import core_hello


def hello_value() -> int:
    """Return the fixed value of `core-hello`. It has no unit and cannot fail."""
    return core_hello.hello_value()
