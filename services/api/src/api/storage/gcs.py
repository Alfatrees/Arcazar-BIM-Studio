"""Files in a Google Cloud Storage bucket: the deployment (D-037). The only module that imports
the Google Cloud Storage client.

On Cloud Run the client signs in as the service's own identity, so no key is kept anywhere. The
client blocks, so each call runs in a worker thread and the server keeps answering meanwhile.
"""

import asyncio
from collections.abc import Callable
from typing import Any

from google.api_core.exceptions import GoogleAPICallError, GoogleAPIError
from google.auth.exceptions import GoogleAuthError
from google.cloud import storage
from google.resumable_media.common import DataCorruption

from api.storage import StorageError


class GcsStorage:
    def __init__(self, bucket: str, client: Any = None) -> None:
        self._client = client or storage.Client()
        self._bucket = self._client.bucket(bucket)

    async def put(self, path: str, data: bytes) -> None:
        await self._run(
            lambda: self._bucket.blob(path).upload_from_string(
                data, content_type="application/octet-stream"
            )
        )

    async def get(self, path: str) -> bytes:
        result: bytes = await self._run(lambda: self._bucket.blob(path).download_as_bytes())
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
