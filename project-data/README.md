# The real database of the project

The owner's own projects, kept here so that every session works on them (D-220, B1.31): `arcazar.dump` is the database, `files.zip` its files, `backup.json` the migrations it holds. Made on 2 January 2027 and searched for keys, passwords and tokens before it was added; none was found.

To open it on a new machine: `just db-init`, then `uv run python tools/localdb/localdb.py restore project-data`, then `just run`. Package B1.31 makes this one command.
