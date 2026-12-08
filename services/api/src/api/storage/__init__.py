"""File storage behind our own interface (D6): local files for tests and development, S3 for
the deployment. Paths are built only here: `accounts/<account>/projects/<project>/…`
(specification section 5, item 5). No path from a caller is ever used."""

import re
from typing import Protocol

_IDENTITY = re.compile(r"^[0-9a-f]{32}$")
_PART = re.compile(r"^[0-9a-f]{1,32}(\.(json|zip))?$")
KINDS = ("snapshots", "uploads", "exports")


class StorageError(Exception):
    """The storage could not be read or written. The message holds no file content."""


def project_prefix(account: str, project: str) -> str:
    """The folder of one project. Both parts must be identities made by the server."""
    if not (_IDENTITY.match(account) and _IDENTITY.match(project)):
        raise StorageError("a storage path was asked for with a malformed identity")
    return f"accounts/{account}/projects/{project}/"


def project_path(account: str, project: str, kind: str, *parts: str) -> str:
    """A file of one project. `kind` is one of KINDS; each part is an identity or a number
    made by the server, optionally with the extension `.json` or `.zip`."""
    if kind not in KINDS:
        raise StorageError(f"unknown storage kind {kind}")
    for part in parts:
        if not _PART.match(part):
            raise StorageError("a storage path was asked for with a malformed part")
    return project_prefix(account, project) + "/".join((kind, *parts))


class Storage(Protocol):
    """What the server needs from a file store."""

    async def put(self, path: str, data: bytes) -> None: ...

    async def get(self, path: str) -> bytes: ...

    async def delete_prefix(self, prefix: str) -> None: ...

    async def check(self) -> None:
        """Raises StorageError when the store cannot be reached."""


def make_storage(spec: str, s3_region: str = "") -> Storage:
    """`local:<folder>` or `s3:<bucket>` (setting `ARCAZAR_STORAGE`)."""
    if spec.startswith("local:"):
        from api.storage.local import LocalStorage

        return LocalStorage(spec.removeprefix("local:"))
    if spec.startswith("s3:"):
        from api.storage.s3 import S3Storage

        return S3Storage(spec.removeprefix("s3:"), s3_region)
    raise StorageError("the storage setting must start with local: or s3:")
