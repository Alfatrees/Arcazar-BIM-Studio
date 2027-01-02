"""Ends a test database whose run was killed (B1.31 R24, backlog 74).

`server_kit.Guard` starts this beside every throwaway database. It waits on a pipe from the run.
The run says "done" when it has cleaned up itself; a run killed by force says nothing, its end of
the pipe closes, and this program shuts the database down and removes its folder.
"""

import signal
import sys
import time
from pathlib import Path

from server_kit import remove_folder, stop_postgres


def main(folder: Path) -> None:
    # Ctrl+C reaches every program of the window: the run cleans up, or dies and is seen here.
    signal.signal(signal.SIGINT, signal.SIG_IGN)
    if sys.stdin.buffer.read() == b"done":
        return
    # More than once: the killed run may have been about to start the database.
    for _ in range(20):
        stop_postgres(folder / "data")
        remove_folder(folder)
        time.sleep(0.5)
        if not folder.exists():
            return


if __name__ == "__main__":
    main(Path(sys.argv[1]))
