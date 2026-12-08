"""Files in a local folder: tests and development."""

import os
import shutil
from pathlib import Path

from api.storage import StorageError


class LocalStorage:
    def __init__(self, root: str) -> None:
        self._root = Path(root).resolve()

    def _file(self, path: str) -> Path:
        target = (self._root / path).resolve()
        if not target.is_relative_to(self._root) or target == self._root:
            raise StorageError("a storage path leaves the storage folder")
        return target

    async def put(self, path: str, data: bytes) -> None:
        target = self._file(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(target.name + ".partial")
        partial.write_bytes(data)
        os.replace(partial, target)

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
