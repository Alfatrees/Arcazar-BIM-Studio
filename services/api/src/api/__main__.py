"""Starts the server: `python -m api`. Reads the ARCAZAR_* settings; listens on the address in
ARCAZAR_HOST (default 127.0.0.1) and ARCAZAR_PORT (default 8000)."""

import logging
import os
import sys

import uvicorn

from api.config import ConfigError, Settings
from api.web import create_app


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    try:
        settings = Settings.from_env()
    except ConfigError as error:
        print(f"the server cannot start: {error}", file=sys.stderr)
        return 2
    uvicorn.run(
        create_app(settings),
        host=os.environ.get("ARCAZAR_HOST", "127.0.0.1"),
        port=int(os.environ.get("ARCAZAR_PORT", "8000")),
        access_log=False,  # our own request log carries identifiers only
        log_config=None,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
