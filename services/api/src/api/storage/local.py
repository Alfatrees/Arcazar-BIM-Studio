"""Files in a local folder: tests and development."""

import os
import secrets
import shutil
from pathlib import Path

from api.storage import AlreadyStored, StorageError


class LocalStorage:
    def __init__(self, root: str) -> None:
        self._root = Path(root).resolve()

    def _file(self, path: str) -> Path:
        target = (self._root / path).resolve()
        if not target.is_relative_to(self._root) or target == self._root:
            raise StorageError("a storage path leaves the storage folder")
        if os.name == "nt":
            # Windows' long-path form: a saved state's path, named by its content (R19), runs
            # past the usual limit of 260 characters.
            return Path("\\\\?\\" + str(target))
        return target

    async def put(self, path: str, data: bytes) -> None:
        # Written whole to a file of its own, then linked to its name: the link is refused when
        # the name exists, so a stored file is never overwritten and never seen half written
        # (R18).
        target = self._file(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(f"{target.name}.{secrets.token_hex(8)}.partial")
        partial.write_bytes(data)
        try:
            os.link(partial, target)
        except FileExistsError:
            if target.read_bytes() != data:
                raise AlreadyStored() from None
        finally:
            partial.unlink()

    async def get(self, path: str) -> bytes:
        try:
            return self._file(path).read_bytes()
        except FileNotFoundError:
            raise StorageError("a stored file is missing") from None

    async def delete_prefix(self, prefix: str) -> None:
        folder = self._file(prefix.rstrip("/"))
        if folder.exists():
            shutil.rmtree(folder)

    async def check(self) -> None:
        if not self._root.is_dir():
            raise StorageError("the storage folder does not exist")
