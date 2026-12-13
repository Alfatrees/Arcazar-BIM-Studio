"""An in-memory stand-in for the parts of the Google Cloud Storage client that
`api.storage.gcs` uses (D-037), so the storage tests need no account and no network.

It keeps object versions as Cloud Storage does on a bucket with versioning on: writing an
object makes the earlier generation non-current, deleting without a generation makes the live
one non-current, and deleting with a generation removes that generation for good. Written for
these tests from Google's published behaviour of object versioning; the real bucket is checked
at deployment (infra/README.md).
"""

import itertools

from google.api_core.exceptions import NotFound, PreconditionFailed
from google.resumable_media.common import DataCorruption

_generations = itertools.count(1)


class FakeBlob:
    def __init__(self, bucket, name, generation=None):
        self.bucket = bucket
        self.name = name
        self.generation = generation

    def upload_from_string(self, data, content_type=None, if_generation_match=None):
        # `if_generation_match=0`: written only if no live object has the name, as the real
        # service does; otherwise 412 Precondition Failed (B0.13 R18).
        if if_generation_match == 0 and any(
            v[0] == self.name and v[3] for v in self.bucket.versions
        ):
            raise PreconditionFailed(f"{self.name} already exists")
        self.bucket.write(self.name, bytes(data))

    def download_as_bytes(self):
        return self.bucket.read(self.name)


class FakeBucket:
    def __init__(self, name, versioning, exists=True):
        self.name = name
        self.versioning = versioning
        self.exists = exists
        self.versions = []  # [name, generation, data, live]
        self.corrupt = set()  # names whose download fails its checksum

    def blob(self, name):
        return FakeBlob(self, name)

    def write(self, name, data):
        if not self.exists:
            raise NotFound(f"no bucket {self.name}")
        for v in self.versions:
            if v[0] == name and v[3]:
                v[3] = False
        if not self.versioning:
            self.versions = [v for v in self.versions if v[0] != name]
        self.versions.append([name, next(_generations), data, True])

    def read(self, name):
        if name in self.corrupt:
            raise DataCorruption(None, "checksum mismatch")
        for v in self.versions:
            if v[0] == name and v[3]:
                return v[2]
        raise NotFound(f"no live object {name}")

    def delete_blob(self, name, generation=None):
        before = len(self.versions)
        if generation is None:
            for v in self.versions:
                if v[0] == name and v[3]:
                    v[3] = False
            if not self.versioning:
                self.versions = [v for v in self.versions if v[0] != name]
            return
        self.versions = [v for v in self.versions if not (v[0] == name and v[1] == generation)]
        if len(self.versions) == before:
            raise NotFound(f"no generation {generation} of {name}")


class FakeClient:
    def __init__(self):
        self.buckets = {}

    def create_bucket(self, name, versioning=False):
        self.buckets[name] = FakeBucket(name, versioning)
        return self.buckets[name]

    def bucket(self, name):
        return self.buckets.get(name) or FakeBucket(name, False, exists=False)

    def list_blobs(self, bucket, prefix="", versions=False, max_results=None):
        if bucket.name not in self.buckets:
            raise NotFound(f"no bucket {bucket.name}")
        found = [
            FakeBlob(bucket, v[0], v[1])
            for v in bucket.versions
            if v[0].startswith(prefix) and (versions or v[3])
        ]
        return iter(found if max_results is None else found[:max_results])
