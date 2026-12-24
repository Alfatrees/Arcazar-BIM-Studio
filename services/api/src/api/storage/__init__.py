"""File storage behind our own interface (D6): local files for tests and development, Google
Cloud Storage for the deployment (D-037), S3 kept for an AWS deployment (D-033). Paths are built only here: `accounts/<account>/projects/<project>/…`
(specification section 5, item 5). No path from a caller is ever used."""

import hashlib
import re
from typing import Protocol

_IDENTITY = re.compile(r"^[0-9a-f]{32}$")
# A part is an identity or a number, or a saved state's `<sequence>-<sha256>` (R19), with an
# optional extension.
_PART = re.compile(r"^[0-9a-f]{1,32}(-[0-9a-f]{64})?(\.(json|zip|pdf|xlsx))?$")
# B0.8 adds the reports: each one's PDF, spreadsheet and manifest.
KINDS = ("snapshots", "uploads", "exports", "research", "reports")


class StorageError(Exception):
    """The storage could not be read or written. The message holds no file content."""


class AlreadyStored(StorageError):
    """A write to a path that already holds different bytes: refused, never overwritten (R18)."""

    code = "server.files.already_stored"

    def __init__(self) -> None:
        super().__init__("a file with different content is already stored at this path")


class Damaged(StorageError):
    """A file named by its content whose bytes no longer match its name, as a power cut can
    leave it. Reported, never repaired by itself: a repair waits for a person (D-079)."""

    code = "server.files.damaged"

    def __init__(self) -> None:
        super().__init__("a stored file is damaged: its content does not match its name")


class Missing(StorageError):
    """A stored file that is not there: another thing than a store that does not answer."""

    code = "server.files.missing"

    def __init__(self) -> None:
        super().__init__("a stored file is missing")


class NotRestorable(StorageError):
    """A file that `restore` may not touch (B0.9)."""

    code = "server.files.not_restorable"

    def __init__(self) -> None:
        super().__init__("This file cannot be put back.")


# A saved state named by its content (R19): `<sequence>-<sha256>.json`.
CONTENT_NAMED = re.compile(r"-([0-9a-f]{64})\.json$")


async def check_restorable(storage: Storage, path: str, data: bytes) -> None:
    """Refuses unless the path is named by its content, `data` is that content, and what is
    stored there now is not (a file that is missing is not)."""
    named = CONTENT_NAMED.search(path)
    if named is None or hashlib.sha256(data).hexdigest() != named.group(1):
        raise NotRestorable()
    try:
        present = await storage.get(path)
    except StorageError:
        return
    if hashlib.sha256(present).hexdigest() == named.group(1):
        raise NotRestorable()


def project_prefix(account: str, project: str) -> str:
    """The folder of one project. Both parts must be identities made by the server."""
    if not (_IDENTITY.match(account) and _IDENTITY.match(project)):
        raise StorageError("a storage path was asked for with a malformed identity")
    return f"accounts/{account}/projects/{project}/"


def project_path(account: str, project: str, kind: str, *parts: str) -> str:
    """A file of one project. `kind` is one of KINDS; each part is an identity or a number
    made by the server, optionally with the extension `.json`, `.zip`, `.pdf` or `.xlsx`."""
    if kind not in KINDS:
        raise StorageError(f"unknown storage kind {kind}")
    for part in parts:
        if not _PART.match(part):
            raise StorageError("a storage path was asked for with a malformed part")
    return project_prefix(account, project) + "/".join((kind, *parts))


_FINGERPRINT = re.compile(r"^[0-9a-f]{64}$")


def catalogue_path(fingerprint: str) -> str:
    """A standard catalogue bundle, kept by its fingerprint for every account (B0.14 R40,
    architecture section 6.6): `ref/catalogue/<fingerprint>.json`."""
    if not _FINGERPRINT.match(fingerprint):
        raise StorageError("a catalogue bundle was asked for with a malformed fingerprint")
    return f"ref/catalogue/{fingerprint}.json"


class Storage(Protocol):
    """What the server needs from a file store."""

    async def put(self, path: str, data: bytes) -> None:
        """Writes a path once (R18): a path that holds different bytes raises AlreadyStored and
        keeps them; the same bytes again succeed and change nothing."""

    async def get(self, path: str) -> bytes: ...

    async def restore(self, path: str, data: bytes) -> None:
        """Replaces a file named by its content, only when `data` is that content and the
        present bytes are not; else NotRestorable (B0.9, a kept repair)."""

    async def delete_prefix(self, prefix: str) -> None: ...

    async def check(self) -> None:
        """Raises StorageError when the store cannot be reached."""


def make_storage(spec: str, s3_region: str = "") -> Storage:
    """`local:<folder>`, `gcs:<bucket>` or `s3:<bucket>` (setting `ARCAZAR_STORAGE`)."""
    if spec.startswith("local:"):
        from api.storage.local import LocalStorage

        return LocalStorage(spec.removeprefix("local:"))
    if spec.startswith("gcs:"):
        from api.storage.gcs import GcsStorage

        return GcsStorage(spec.removeprefix("gcs:"))
    if spec.startswith("s3:"):
        from api.storage.s3 import S3Storage

        return S3Storage(spec.removeprefix("s3:"), s3_region)
    raise StorageError("the storage setting must start with local:, gcs: or s3:")
