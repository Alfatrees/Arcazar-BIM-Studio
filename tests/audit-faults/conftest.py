"""One server for all the tests of a file here; each test works in a project of its own."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from agent_kit import serving
from audit_bench import Bench
from server_kit import Cluster, ServerEnv, new_database


@pytest.fixture(scope="module")
def bench(pg_cluster: Cluster, issuer: Any, tmp_path_factory: Any) -> Iterator[Bench]:
    folder: Path = tmp_path_factory.mktemp("audit")
    (folder / "storage").mkdir()
    env = ServerEnv(pg_cluster, new_database(pg_cluster), folder / "storage", issuer)
    sources = folder / "sources.json"
    Bench.write_sources(sources)
    with serving(env, folder, fake_sources=str(sources)) as agents:
        yield Bench(agents)
