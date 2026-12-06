#!/usr/bin/env python3
"""Reports the compressed size of the core's WebAssembly file.

    size.py <file.wasm> [--budget-mb <number>]

The budget of 5 MB in the engineering rules applies from work package B0.5. Until then
this only reports. With `--budget-mb` it fails when the compressed file is larger.
"""

import argparse
import gzip
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("file", type=Path)
    parser.add_argument("--budget-mb", type=float)
    args = parser.parse_args()
    raw = args.file.read_bytes()
    packed = len(gzip.compress(raw, compresslevel=9, mtime=0))
    print(f"{args.file.as_posix()}: {len(raw)} bytes, {packed} bytes compressed with gzip")
    if args.budget_mb is not None and packed > args.budget_mb * 1_000_000:
        print(f"  ERROR   over the budget of {args.budget_mb} MB")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
