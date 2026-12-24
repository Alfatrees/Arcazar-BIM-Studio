"""Files in a Google Cloud Storage bucket: the deployment (D-037). The only module that imports
the Google Cloud Storage client.

On Cloud Run the client signs in as the service's own identity, so no key is kept anywhere. The
client blocks, so each call runs in a worker thread and the server keeps answering meanwhile.
"""

import asyncio
from collections.abc import Callable
from typing import Any

from google.api_core.exceptions import (
    GoogleAPICallError,
    GoogleAPIError,
    NotFound,
    PreconditionFailed,
)
from google.auth.exceptions import GoogleAuthError
from google.cloud import storage
from google.resumable_media.common import DataCorruption

from api.storage import AlreadyStored, Missing, StorageError, check_restorable


class GcsStorage:
    def __init__(self, bucket: str, client: Any = None) -> None:
        self._client = client or storage.Client()
        self._bucket = self._client.bucket(bucket)

    async def put(self, path: str, data: bytes) -> None:
        # Written only if the object does not exist yet (generation 0, R18). An object already
        # holding the same bytes is a success, so a repeated write changes nothing.
        def upload() -> bool:
            try:
                self._bucket.blob(path).upload_from_string(
                    data, content_type="application/octet-stream", if_generation_match=0
                )
            except PreconditionFailed:
                return False
            return True

        if not await self._run(upload) and await self.get(path) != data:
            raise AlreadyStored()

    async def restore(self, path: str, data: bytes) -> None:
        await check_restorable(self, path, data)
        blob = self._bucket.blob(path)
        await self._run(
            lambda: blob.upload_from_string(data, content_type="application/octet-stream")
        )

    async def get(self, path: str) -> bytes:
        def read() -> bytes:
            try:
                data: bytes = self._bucket.blob(path).download_as_bytes()
            except NotFound:
                raise Missing() from None
            return data

        result: bytes = await self._run(read)
        return result

    async def delete_prefix(self, prefix: str) -> None:
        # Every generation, so a deleted project leaves nothing behind on a bucket that keeps
        # versions (R3). On a bucket without versions each object has one generation.
        def delete() -> None:
            for blob in self._client.list_blobs(self._bucket, prefix=prefix, versions=True):
                self._bucket.delete_blob(blob.name, generation=blob.generation)

        await self._run(delete)

    async def check(self) -> None:
        # Listing needs only the object rights the server is given, not the bucket's settings.
        await self._run(lambda: list(self._client.list_blobs(self._bucket, max_results=1)))

    async def _run(self, call: Callable[[], Any]) -> Any:
        try:
            return await asyncio.to_thread(call)
        except GoogleAPICallError as error:
            raise StorageError(f"the file store refused the request ({error.code})") from None
        except (GoogleAPIError, GoogleAuthError, DataCorruption, OSError) as error:
            name = type(error).__name__
            raise StorageError(f"the file store could not be reached ({name})") from None
