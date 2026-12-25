"""A server that is killed in the middle of its saves (B0.26 R5). Not a test itself.

    python hard_use_script.py <settings-json> <project>

Four people's changes are sent at once, without end. Each change the server says is stored is
printed at once, with its sequence and its client id; the test kills the process between two of them.
"""

import json
import sys
import threading
import uuid


def main() -> None:
    from api.auth.local_issuer import LocalIssuer
    from api.config import Settings
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer
    from server_kit import AUDIENCE, ISSUER, Caller, set_info

    settings, project = Settings(**json.loads(sys.argv[1])), sys.argv[2]
    issuer = LocalIssuer(ISSUER, AUDIENCE)
    said = threading.Lock()

    def send(client, label):
        caller = Caller(client, issuer.token("subject-a", email="subject-a@example.org"))
        n = 0
        while True:
            client_id = uuid.uuid4().hex
            answer = caller(
                "POST",
                f"/projects/{project}/commands",
                json={"command": set_info(f"{label}{n}"), "client": client_id},
            )
            if answer.status_code == 200:
                with said:
                    print(json.dumps([answer.json()["sequence"], client_id]), flush=True)
            n += 1

    with TestClient(create_app(settings, key_source=issuer.key_source())) as client:
        threads = [threading.Thread(target=send, args=(client, w), daemon=True) for w in "abcd"]
        for t in threads:
            t.start()
        for t in threads:
            t.join()


main()
