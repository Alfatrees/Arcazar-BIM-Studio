"""Files in an S3 bucket: the deployment (D-033). The only module that imports boto3.

boto3 blocks, so each call runs in a worker thread and the server keeps answering meanwhile.
"""

import asyncio
from typing import Any

import boto3
import botocore.exceptions

from api.storage import AlreadyStored, Missing, StorageError, check_restorable


class S3Storage:
    def __init__(self, bucket: str, region: str = "", client: Any = None) -> None:
        self._bucket = bucket
        self._s3 = client or boto3.client("s3", region_name=region or None)

    async def put(self, path: str, data: bytes) -> None:
        # Written only if the key holds nothing yet (R18). A key already holding the same bytes
        # is a success, so a repeated write changes nothing.
        def write() -> bool:
            try:
                self._s3.put_object(Bucket=self._bucket, Key=path, Body=data, IfNoneMatch="*")
            except botocore.exceptions.ClientError as error:
                if error.response.get("Error", {}).get("Code") != "PreconditionFailed":
                    raise
                return False
            return True

        if not await self._run(write) and await self.get(path) != data:
            raise AlreadyStored()

    async def restore(self, path: str, data: bytes) -> None:
        await check_restorable(self, path, data)
        await self._run(self._s3.put_object, Bucket=self._bucket, Key=path, Body=data)

    async def get(self, path: str) -> bytes:
        def read() -> bytes:
            try:
                body: bytes = self._s3.get_object(Bucket=self._bucket, Key=path)["Body"].read()
            except self._s3.exceptions.NoSuchKey:
                raise Missing() from None
            return body

        result: bytes = await self._run(read)
        return result

    async def delete_prefix(self, prefix: str) -> None:
        # Every version and delete marker, so a deleted project leaves nothing behind on a
        # versioned bucket (R3). On a bucket without versions each key has one version.
        def delete() -> None:
            pages = self._s3.get_paginator("list_object_versions").paginate(
                Bucket=self._bucket, Prefix=prefix
            )
            for page in pages:
                keys = [
                    {"Key": item["Key"], "VersionId": item["VersionId"]}
                    for item in page.get("Versions", []) + page.get("DeleteMarkers", [])
                ]
                if keys:
                    self._s3.delete_objects(Bucket=self._bucket, Delete={"Objects": keys})

        await self._run(delete)

    async def check(self) -> None:
        await self._run(self._s3.head_bucket, Bucket=self._bucket)

    async def _run(self, call: Any, **kw: Any) -> Any:
        try:
            return await asyncio.to_thread(call, **kw)
        except botocore.exceptions.ClientError as error:
            code = error.response.get("Error", {}).get("Code", "unknown")
            raise StorageError(f"the file store refused the request ({code})") from None
        except botocore.exceptions.BotoCoreError as error:
            name = type(error).__name__
            raise StorageError(f"the file store could not be reached ({name})") from None
