# The real database of the project

The owner's own projects, kept here so that every session works on them (D-220, B1.31): `arcazar.dump` is the database, `files.zip` its files, `backup.json` the migrations it holds and the fingerprints of both. `figures.json` holds what the core gives for every project and option; every pull request is compared with it.

| Command | Does |
| --- | --- |
| `just data-open` | Opens it on this machine; never overwrites newer work |
| `just data-check` | Restores it in a folder of its own and compares every project and option with `figures.json` |
| `just data-figures` | Writes `figures.json` anew after a change that rightly alters a figure; the reason goes into the log |
| `just data-publish` | Puts a backup of this machine's database here, searched for keys, without the hashes of ended tokens; commits nothing |

Only one session publishes, after a group is merged.

`source.json` holds the rows and a fingerprint of every table and file of the owner's original database on 2 January 2027, and the state of every option. The first copy was equal to it, on his computer and again when restored in a cloud machine.

Seven of the projects were saved before B0.14 and are refused by the application (D-115). They are kept as they are; `figures.json` holds their refusal and a fingerprint of what is stored.
