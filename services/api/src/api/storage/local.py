"""Files in a local folder: tests and development."""

import hashlib
import os
import secrets
import shutil
from pathlib import Path

from api.storage import (
    CONTENT_NAMED,
    AlreadyStored,
    Damaged,
    Missing,
    StorageError,
    check_restorable,
)


def long_form(path: str) -> str:
    """Windows' long-path form of an absolute path: a saved state's path, named by its content
    (R19), runs past the usual limit of 260 characters. A share `\\\\server\\share` becomes
    `\\\\?\\UNC\\server\\share`; a path already in the long form is kept."""
    if path.startswith("\\\\?\\"):
        return path
    if path.startswith("\\\\"):
        return "\\\\?\\UNC\\" + path[2:]
    return "\\\\?\\" + path


class LocalStorage:
    def __init__(self, root: str) -> None:
        self._root = Path(root).resolve()
        # The folder as every stored path starts, in Windows' long-path form there.
        self._prefix = (long_form(str(self._root)) if os.name == "nt" else str(self._root)) + os.sep

    def _file(self, path: str) -> Path:
        # The check guards the very path that is used, long form included (code scan of T8).
        target = os.path.realpath(os.path.join(self._prefix, path))
        if not target.startswith(self._prefix):
            raise StorageError("a storage path leaves the storage folder")
        return Path(target)

    async def put(self, path: str, data: bytes) -> None:
        # Written whole to a file of its own, then linked to its name: the link is refused when
        # the name exists, so a stored file is never overwritten and never seen half written
        # (R18).
        target = self._file(path)
        partial = self._partial(target)
        try:
            self._write(partial, data)
            try:
                os.link(partial, target)
            except FileExistsError:
                existing = target.read_bytes()
                if existing != data:
                    named = CONTENT_NAMED.search(target.name)
                    if named and hashlib.sha256(existing).hexdigest() != named.group(1):
                        raise Damaged() from None
                    raise AlreadyStored() from None
            except OSError:
                raise StorageError(
                    "the storage folder must be on a disk that supports hard links (NTFS, or a"
                    " Linux or Mac disk); this one refused to link a file"
                ) from None
        finally:
            partial.unlink(missing_ok=True)

    async def restore(self, path: str, data: bytes) -> None:
        await check_restorable(self, path, data)
        target = self._file(path)
        partial = self._partial(target)
        try:
            self._write(partial, data)
            os.replace(partial, target)
        finally:
            partial.unlink(missing_ok=True)

    @staticmethod
    def _partial(target: Path) -> Path:
        target.parent.mkdir(parents=True, exist_ok=True)
        return target.with_name(f"{target.name}.{secrets.token_hex(8)}.partial")

    @staticmethod
    def _write(partial: Path, data: bytes) -> None:
        # The bytes are forced to disk before the file takes its name, so a power cut cannot
        # leave a named file with missing bytes (review of T8).
        with open(partial, "wb") as out:
            out.write(data)
            out.flush()
            os.fsync(out.fileno())

    async def get(self, path: str) -> bytes:
        try:
            return self._file(path).read_bytes()
        except FileNotFoundError:
            raise Missing() from None

    async def delete_prefix(self, prefix: str) -> None:
        folder = self._file(prefix.rstrip("/"))
        if folder.exists():
            shutil.rmtree(folder)

    async def check(self) -> None:
        if not self._root.is_dir():
            raise StorageError("the storage folder does not exist")
