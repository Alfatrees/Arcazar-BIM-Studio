"""The built screens, served by the server itself (B1.22): in the desktop edition the page and its
server have one address. An address of the application's own, such as `/projects/<id>`, is answered
with its one page; the page then reads the address."""

import mimetypes
from pathlib import Path

from starlette.responses import FileResponse, PlainTextResponse

from api.guard import Asgi, Receive, Scope, Send

mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("text/javascript", ".js")

# The first part of each address that the page reads itself (`apps/web/src/app/App.tsx`).
OURS = ("", "sign-in", "projects", "settings", "bye-laws")


def with_pages(api: Asgi, folder: Path) -> Asgi:
    """`api` under `/api/`, and the screens of `folder` everywhere else."""
    # Looked up in this list, and never on the disk: on Windows a path of a foreign page could
    # otherwise name another computer, to which Windows would then show who the person is.
    files = {f"/{p.relative_to(folder).as_posix()}": p for p in folder.rglob("*") if p.is_file()}

    async def app(scope: Scope, receive: Receive, send: Send) -> None:
        path = str(scope.get("path", ""))
        if scope["type"] == "lifespan" or path.startswith("/api/"):
            await api(scope, receive, send)
            return
        answer: FileResponse | PlainTextResponse
        wanted = files.get(path)
        if scope["method"] not in ("GET", "HEAD"):
            answer = PlainTextResponse("This address only shows a page.", 405)
        elif wanted is not None:
            # The build names each of these files by its content, so it never changes.
            fixed = wanted.parent.name == "assets"
            age = "public, max-age=31536000, immutable" if fixed else "no-cache"
            answer = FileResponse(wanted, headers={"cache-control": age})
        elif path.split("/")[1] in OURS and "." not in Path(path).name:
            answer = FileResponse(folder / "index.html", headers={"cache-control": "no-cache"})
        else:
            answer = PlainTextResponse("No such address was found.", 404)
        await answer(scope, receive, send)

    return app
