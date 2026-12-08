#!/usr/bin/env python3
"""Imports a project export archive as a new project of one account (B0.4, D8).

    project_import.py --account <account> --archive <file.zip>

Reads the server's ARCAZAR_* settings from the environment and works as the server's own role,
inside the named account only. Prints `{"project": "<new identity>"}` on success. Refuses the
whole archive, and creates nothing, when any checksum does not match or the core refuses the
history. An operator tool: it is run by a person with the server's settings, not by a caller.
"""

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--account", required=True)
    parser.add_argument("--archive", required=True, type=Path)
    args = parser.parse_args()
    account = args.account.replace("-", "").lower()
    if not re.fullmatch(r"[0-9a-f]{32}", account):
        print("import refused: the account must be an identity of 32 hex digits", file=sys.stderr)
        return 2
    from api.config import ConfigError, Settings
    from api.export.importer import ImportRefused, import_archive

    try:
        settings = Settings.from_env()
        project = asyncio.run(import_archive(settings, account, args.archive.read_bytes()))
    except (ConfigError, ImportRefused, OSError) as error:
        print(f"import refused: {error}", file=sys.stderr)
        return 1
    print(json.dumps({"project": project}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
