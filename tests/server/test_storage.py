"""D6: the file storage interface, the same checks on every version: local files, S3 through
moto's in-memory stand-in, and Google Cloud Storage through `gcs_fake` (D-037); no network, no
account. Paths are built by the server only.
"""

import asyncio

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
    for bad in ("../" + A, A.upper(), "", A + "/x"):
        with pytest.raises(StorageError):
            project_prefix(bad, P1)
    for part in ("..", "../../etc", "x.sh", "a/b", "name.txt"):
        with pytest.raises(StorageError):
            project_path(A, P1, "uploads", part)
    with pytest.raises(StorageError):
        project_path(A, P1, "secrets", "a")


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
            for n in range(3):
                await storage.put(one, f"version {n}".encode())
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
        for n in range(3):
            await storage.put(one, f"version {n}".encode())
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
