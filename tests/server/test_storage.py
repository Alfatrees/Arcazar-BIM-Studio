"""D6: the file storage interface, the same checks on every version: local files, S3 through
moto's in-memory stand-in, and Google Cloud Storage through `gcs_fake` (D-037); no network, no
account. Paths are built by the server only.
"""

import asyncio
import os

import pytest


@pytest.fixture(params=["local", "s3", "gcs"])
def storage(request, tmp_path):
    if request.param == "local":
        from api.storage.local import LocalStorage

        yield LocalStorage(str(tmp_path))
        return
    if request.param == "gcs":
        from api.storage.gcs import GcsStorage
        from gcs_fake import FakeClient

        client = FakeClient()
        client.create_bucket("arcazar-test", versioning=True)
        yield GcsStorage("arcazar-test", client=client)
        return
    import boto3
    from moto import mock_aws

    with mock_aws():
        client = boto3.client("s3", region_name="ap-south-1")
        client.create_bucket(
            Bucket="arcazar-test",
            CreateBucketConfiguration={"LocationConstraint": "ap-south-1"},
        )
        from api.storage.s3 import S3Storage

        yield S3Storage("arcazar-test", client=client)


A = "a" * 32
P1, P2 = "1" * 32, "2" * 32


def test_storage_put_get_and_delete_one_project(storage):
    from api.storage import project_path, project_prefix

    one = project_path(A, P1, "uploads", "f" * 32)
    two = project_path(A, P2, "uploads", "f" * 32)
    data = bytes(range(256)) * 10

    async def go():
        await storage.check()
        await storage.put(one, data)
        await storage.put(two, b"other project")
        assert await storage.get(one) == data
        await storage.delete_prefix(project_prefix(A, P1))
        assert await storage.get(two) == b"other project"
        from api.storage import StorageError

        with pytest.raises(StorageError):
            await storage.get(one)

    asyncio.run(go())


def test_storage_paths_refuse_anything_but_identities():
    from api.storage import StorageError, project_path, project_prefix

    assert project_path(A, P1, "snapshots", "b" * 32, "c8.json") == (
        f"accounts/{A}/projects/{P1}/snapshots/{'b' * 32}/c8.json"
    )
    # A saved state is named by its sequence and the sha256 of its bytes (R19, D-122 item 1).
    named = f"200-{'e' * 64}.json"
    assert project_path(A, P1, "snapshots", "b" * 32, named) == (
        f"accounts/{A}/projects/{P1}/snapshots/{'b' * 32}/{named}"
    )
    for bad in ("../" + A, A.upper(), "", A + "/x"):
        with pytest.raises(StorageError):
            project_prefix(bad, P1)
    for part in ("..", "../../etc", "x.sh", "a/b", "name.txt", f"1-{'e' * 63}.json", "1-.json"):
        with pytest.raises(StorageError):
            project_path(A, P1, "uploads", part)
    with pytest.raises(StorageError):
        project_path(A, P1, "secrets", "a")


def test_v17_a_stored_path_is_written_once(storage):
    """V17 (R18): a second write of different bytes to a stored path is refused with
    `server.files.already_stored` and a read gives the first bytes; a second write of the same
    bytes succeeds and changes nothing. On each of the three stores."""
    from api.storage import AlreadyStored, project_path

    path = project_path(A, P1, "uploads", "c" * 32)

    async def go():
        await storage.put(path, b"first bytes")
        with pytest.raises(AlreadyStored) as refused:
            await storage.put(path, b"other bytes")
        assert refused.value.code == "server.files.already_stored"
        assert await storage.get(path) == b"first bytes"
        await storage.put(path, b"first bytes")
        assert await storage.get(path) == b"first bytes"

    asyncio.run(go())


def test_s3_deleting_a_project_removes_every_version_on_a_versioned_bucket():
    """Review finding 2: the deployment's bucket keeps versions (infra/README.md). Deleting a
    project must remove every version of its files, not only hide them behind delete markers;
    the other project's files and versions stay."""
    import boto3
    from api.storage import project_path, project_prefix
    from api.storage.s3 import S3Storage
    from moto import mock_aws

    with mock_aws():
        client = boto3.client("s3", region_name="ap-south-1")
        client.create_bucket(
            Bucket="arcazar-test",
            CreateBucketConfiguration={"LocationConstraint": "ap-south-1"},
        )
        client.put_bucket_versioning(
            Bucket="arcazar-test", VersioningConfiguration={"Status": "Enabled"}
        )
        storage = S3Storage("arcazar-test", client=client)
        one = project_path(A, P1, "uploads", "f" * 32)
        two = project_path(A, P2, "uploads", "f" * 32)

        async def go():
            # Later versions are written by the bucket's own client: the store writes a path
            # only once (R18), but a versioned bucket may still hold several versions of it.
            await storage.put(one, b"version 0")
            for n in range(1, 3):
                client.put_object(Bucket="arcazar-test", Key=one, Body=f"version {n}".encode())
            await storage.put(two, b"other project")
            await storage.delete_prefix(project_prefix(A, P1))

        asyncio.run(go())
        listed = client.list_object_versions(Bucket="arcazar-test")
        left = [v["Key"] for v in listed.get("Versions", []) + listed.get("DeleteMarkers", [])]
        assert left == [two]


def test_gcs_deleting_a_project_removes_every_version_on_a_versioned_bucket():
    """The same as the S3 check above, for Google Cloud Storage (D-037): every generation of
    the deleted project's files is removed; the other project's file stays."""
    from api.storage import project_path, project_prefix
    from api.storage.gcs import GcsStorage
    from gcs_fake import FakeClient

    client = FakeClient()
    bucket = client.create_bucket("arcazar-test", versioning=True)
    storage = GcsStorage("arcazar-test", client=client)
    one = project_path(A, P1, "uploads", "f" * 32)
    two = project_path(A, P2, "uploads", "f" * 32)

    async def go():
        # Later versions are written by the bucket itself: the store writes a path only once
        # (R18), but a versioned bucket may still hold several versions of it.
        await storage.put(one, b"version 0")
        for n in range(1, 3):
            bucket.blob(one).upload_from_string(f"version {n}".encode())
        await storage.put(two, b"other project")
        await storage.delete_prefix(project_prefix(A, P1))

    asyncio.run(go())
    assert [v[0] for v in bucket.versions] == [two]


def test_gcs_a_missing_bucket_or_object_is_a_storage_error_without_content():
    from api.storage import StorageError, project_path
    from api.storage.gcs import GcsStorage
    from gcs_fake import FakeClient

    client = FakeClient()
    client.create_bucket("arcazar-test")

    async def go():
        with pytest.raises(StorageError) as missing_bucket:
            await GcsStorage("no-such-bucket", client=client).check()
        assert "404" in str(missing_bucket.value)
        with pytest.raises(StorageError):
            await GcsStorage("arcazar-test", client=client).get(
                project_path(A, P1, "uploads", "e" * 32)
            )

    asyncio.run(go())


def test_gcs_writing_to_a_missing_bucket_or_reading_a_corrupt_file_is_a_storage_error():
    """Review finding 7 (D-037): the stand-in refuses a write to a missing bucket, as the real
    service does (404), and a checksum mismatch on download is a StorageError like any other."""
    from api.storage import StorageError, project_path
    from api.storage.gcs import GcsStorage
    from gcs_fake import FakeClient

    client = FakeClient()
    bucket = client.create_bucket("arcazar-test")
    path = project_path(A, P1, "uploads", "d" * 32)

    async def go():
        with pytest.raises(StorageError):
            await GcsStorage("no-such-bucket", client=client).put(path, b"x")
        storage = GcsStorage("arcazar-test", client=client)
        await storage.put(path, b"x")
        bucket.corrupt.add(path)
        with pytest.raises(StorageError):
            await storage.get(path)

    asyncio.run(go())


# Review of T8: a save must never jam (D-122), and a failure must say why.


def _content_name(data: bytes) -> str:
    import hashlib

    return f"accounts/a/projects/p/snapshots/o/7-{hashlib.sha256(data).hexdigest()}.json"


def test_local_a_file_is_on_disk_before_it_takes_its_name(tmp_path, monkeypatch):
    """A power cut must not leave a named file with missing bytes: the bytes are forced to disk
    before the file is linked to its name."""
    import os

    from api.storage.local import LocalStorage

    order: list[str] = []
    real_fsync, real_link = os.fsync, os.link
    monkeypatch.setattr(os, "fsync", lambda fd: (order.append("fsync"), real_fsync(fd))[1])
    monkeypatch.setattr(os, "link", lambda a, b: (order.append("link"), real_link(a, b))[1])
    asyncio.run(LocalStorage(str(tmp_path)).put("accounts/a/projects/p/x.json", b"{}"))
    assert order == ["fsync", "link"], order


def test_local_a_damaged_content_named_file_is_reported_as_damaged(tmp_path):
    """A content-named file whose bytes no longer match its name (cut short by a power cut) is
    reported plainly as damaged, not as an ordinary second write; it is not repaired by itself
    (D-079)."""
    from api.storage import AlreadyStored, StorageError
    from api.storage.local import LocalStorage

    store = LocalStorage(str(tmp_path))
    data = b'{"state": 1}'
    name = _content_name(data)
    damaged = tmp_path / name
    damaged.parent.mkdir(parents=True)
    damaged.write_bytes(b'{"sta')
    with pytest.raises(StorageError, match="damaged") as caught:
        asyncio.run(store.put(name, data))
    assert not isinstance(caught.value, AlreadyStored)
    assert getattr(caught.value, "code", "") == "server.files.damaged"


def test_local_a_disk_without_links_gives_a_plain_reason(tmp_path, monkeypatch):
    """On a disk that cannot link files (FAT32, exFAT, some shares) every save would fail; it
    fails as a storage error that names the reason, and leaves no partial file."""
    import errno
    import os

    from api.storage import StorageError
    from api.storage.local import LocalStorage

    def no_links(a, b):
        raise OSError(errno.EPERM, "links are not supported")

    monkeypatch.setattr(os, "link", no_links)
    with pytest.raises(StorageError, match="hard links"):
        asyncio.run(LocalStorage(str(tmp_path)).put("accounts/a/projects/p/x.json", b"{}"))
    assert [p.name for p in tmp_path.rglob("*") if p.is_file()] == []


def test_local_a_failed_write_leaves_no_partial_file(tmp_path, monkeypatch):
    import os

    from api.storage.local import LocalStorage

    def full_disk(fd):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(os, "fsync", full_disk)
    with pytest.raises(OSError):
        asyncio.run(LocalStorage(str(tmp_path)).put("accounts/a/projects/p/x.json", b"{}"))
    monkeypatch.undo()
    assert [p.name for p in tmp_path.rglob("*") if p.is_file()] == []


def test_local_long_path_form_of_a_share_and_of_a_prefixed_path():
    """The long-path form of `\\\\server\\share\\...` is `\\\\?\\UNC\\server\\share\\...`, and a path
    already in that form is kept as it is."""
    from api.storage.local import long_form

    assert long_form("\\\\server\\share\\f") == "\\\\?\\UNC\\server\\share\\f"
    assert long_form("\\\\?\\C:\\x\\f") == "\\\\?\\C:\\x\\f"
    assert long_form("C:\\x\\f") == "\\\\?\\C:\\x\\f"


def test_local_a_path_leaving_the_storage_folder_is_refused(tmp_path):
    """The folder check guards the path that is used, long form included (code scan of T8)."""
    from api.storage import StorageError
    from api.storage.local import LocalStorage

    store = LocalStorage(str(tmp_path / "store"))
    (tmp_path / "store").mkdir()
    # A backslash separates folders on Windows only; elsewhere `..\\x` is a plain file name.
    escapes = ["../x", "a/../../x", str(tmp_path / "outside"), ""]
    if os.name == "nt":
        escapes.append("..\\x")
    for bad in escapes:
        with pytest.raises(StorageError):
            asyncio.run(store.put(bad, b"x"))
    assert [p.name for p in tmp_path.rglob("*") if p.is_file()] == []
    asyncio.run(store.put("a/b.json", b"x"))
    assert asyncio.run(store.get("a/b.json")) == b"x"


def test_b09_a_damaged_file_is_put_back_only_with_the_very_content_its_name_states(storage):
    """B0.9 (`server.files`, R3, V21): `restore` replaces a file named by its content when the
    present bytes do not match the name and the new ones do, and nothing else, in every store."""
    from api.storage import NotRestorable, project_path

    good, other = b'{"sequence":3}', b'{"sequence":4}'
    path = _content_name(good)
    missing = _content_name(other)
    plain = project_path(A, P1, "uploads", "f" * 32)

    async def go():
        # Damaged from the start: a store's own `put` takes any bytes for a free name.
        await storage.put(path, b"damaged")
        await storage.put(plain, b"an upload")
        # Bytes that are not what the name states; then a file whose name states nothing.
        for where, data in ((path, other), (path, b"damaged"), (plain, b"new")):
            with pytest.raises(NotRestorable):
                await storage.restore(where, data)
        assert await storage.get(path) == b"damaged"
        assert await storage.get(plain) == b"an upload"
        await storage.restore(path, good)
        assert await storage.get(path) == good
        # Whole now, so there is nothing to put back.
        with pytest.raises(NotRestorable):
            await storage.restore(path, good)
        # A file that is gone comes back the same way.
        await storage.restore(missing, other)
        assert await storage.get(missing) == other

    asyncio.run(go())


def test_a_file_that_is_not_there_is_told_apart_from_a_store_that_fails(storage):
    """B0.9 R34: a project whose saved state is gone is said to be damaged; a store that does not
    answer is a fault that passes. On each of the three stores."""
    from api.storage import Missing, project_path

    async def go():
        with pytest.raises(Missing):
            await storage.get(project_path(A, P1, "uploads", "d" * 32))

    asyncio.run(go())
