"""The program that reads one PDF for `sources.pdf_apart`: the file comes in, its text or the reason
goes out as JSON. It opens no file and no connection."""

import json
import sys

from api.research.sources import Unreadable, pdf_text


def main() -> None:
    try:
        answer = {"text": pdf_text(sys.stdin.buffer.read())}
    except Unreadable as error:
        answer = {"why": str(error)}
    sys.stdout.buffer.write(json.dumps(answer).encode())


if __name__ == "__main__":
    main()
