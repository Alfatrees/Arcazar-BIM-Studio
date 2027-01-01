# Desktop first: research report

2 January 2027. Read-only study of `C:\Users\arpra\claude-api-apps\apps\Arcazar_BIM_App` (main, 37c9f3d2). Paths below are relative to it.
Labels: **[code]** read in the repository; **[measured]** run on this computer today, on a throw-away copy; **[web]** read at the URL; **[judgement]** my view; **[unverified]** must be checked in the proof of concept.

## 0. Recommendation

Build **(a): a Tauri 2 shell that starts the present Python server and a private PostgreSQL 18 as hidden side processes**, installed per user by an NSIS installer. Ship Python as an ordinary folder (python-build-standalone plus wheels), not frozen with PyInstaller or Nuitka. Keep the database, SQL, server and screens as they are. The hosted version then uses the same server and the same migrations.

Why: most of the needed parts exist (`just run` is already a local single-person installation), the database code is heavily PostgreSQL-specific, and the measured payload is moderate (about 81 MB compressed, about 306 MB on disk).

Three findings change the plan most:

1. **The present start path is a test harness, not a product.** `just run` launches `tests/web/server/harness.py`, with a sign-in that accepts any name, a scripted AI model and `/dev/*` routes. A real desktop entry point must be written.
2. **The bundled PostgreSQL contains LGPL files** (`libintl-9.dll`, `libiconv-2.dll`). Our rule permits LGPL "on the server only". On a desktop the server is given to the customer, so the rule needs an owner decision (section 2.3).
3. **Signing in India has no cheap direct route.** Microsoft's US$9.99/month service is closed to Indian individuals and organisations. The free route without warnings is the Microsoft Store as an MSIX package.

## 1. What runs today

### 1.1 Start sequence [code]

| Step | `just try` | `just run` | Evidence |
| --- | --- | --- | --- |
| Build | WebAssembly core, then the development web build | Same | `justfile:257-266` |
| Launcher | `harness.py --port 4173 --open` | Same, plus `--local` | `justfile:259,266` |
| PostgreSQL | New throw-away cluster, free port, `fsync=off` | Permanent cluster; port 5433 if free, else any free port | `harness.py:423-470`; `tools/localdb/localdb.py:45,106-115` |
| Migrations | Applied to the new database | Applied at each start | `harness.py:576-585` |
| Web server | uvicorn on 127.0.0.1:4173 serves `/api/`, `/dev/` and the screens | Same | `harness.py:90,660-678` |
| Jobs | A thread inside the same Python process, one round each second | Same | `harness.py:540-556` |
| Browser | The default browser | Same | `harness.py:668-675` |
| Stop | Database stopped and deleted | **PostgreSQL keeps running** until `just db-stop` | `harness.py:679-683` |

So there are two long-lived programs: Python, and PostgreSQL (one parent and several children). Short-lived extra programs: a second Python that reads each PDF (`services/api/src/api/research/sources.py:107-121`) and, by choice, Claude Code (`gateway/claude_code.py:248`).

### 1.2 Parts

| Part | Today | Evidence |
| --- | --- | --- |
| Extensions | **None. PostGIS is not used**: no `CREATE EXTENSION` in the 23 migrations, and no PostGIS file in the bundle | `infra/migrations/`; `data/postgresql/share/extension` |
| Sign-in | Development: any name gets a token. Production: needs a cloud sign-in service's issuer and key address. **No local production sign-in exists** | `harness.py:145-158`; `services/api/src/api/config.py:161-165`; `apps/web/src/auth/signIn.ts:59-75` |
| Token key | New RSA key in memory at every start, so sessions end on restart | `auth/local_issuer.py` (`__init__`) |
| Secrets | Database passwords in clear in `settings.json`. The key that seals AI keys is in the operating system's secret store, through `keyring` | `localdb.py:332-334,602-617` |
| AI keys | AES-256-GCM in the database, sealing key outside it | `auth/seal.py:1-46` |
| Job queue | Our own table, leases, `SKIP LOCKED`; the worker polls. No LISTEN/NOTIFY | `infra/migrations/0005_forced.sql:310`; `jobs/worker.py:214-225` |
| Files | `local:<folder>`, content-named, written whole then hard-linked; **refuses disks without hard links (exFAT, FAT32)** | `storage/local.py:43-64` |
| Drawing | Three.js on WebGL (2D plan and 3D). WebGPU is not used | `viewport3d/View3D.tsx:181`; `concept-canvas/planScene.ts:76` |
| Browser needs | WebAssembly (8.5 MB), module worker, IndexedDB, Web Locks, BroadcastChannel. No SharedArrayBuffer, service worker, WebSocket or EventSource found | `state/worker/client.ts:84`; `state/idbQueue.ts:21`; `state/link.ts:58-61`; `app/App.tsx:34` |
| Internet | Map tiles (OpenFreeMap), address search (Photon), AI, rule research | `apps/web/src/map/` |

### 1.3 PostgreSQL-only features [code]

Counts are of matching lines in the 23 migrations (2,530 lines) unless noted.

| Feature | Extent | Move to SQLite |
| --- | --- | --- |
| Row-level security | 27 `FORCE` lines, 85 policies, 45 `CREATE TABLE` | No equivalent; isolation would become application code |
| Transaction settings (`set_config`, `current_setting`) | Every transaction (`db.py:55-71`) | No equivalent |
| Triggers and functions | 24 triggers, 37 functions, 9 lines naming SECURITY DEFINER | Rewrite; SQLite has no stored functions |
| Roles | Owner, application, worker (`infra/roles.sql`) | None |
| `jsonb` | 69 lines, and 58 lines in the Python server | Mostly possible, different syntax |
| Advisory locks | 20 lines in the server | Rewrite |
| `FOR UPDATE`, `SKIP LOCKED` | Job claims and option locks | One writer at a time makes them unnecessary |
| LISTEN/NOTIFY, GIN/GiST, extensions | None | Not applicable |

asyncpg is imported only in `db.py` (`db.py:1`), which helps, but about 400 database calls carry PostgreSQL SQL.

### 1.4 What breaks when installed [code]

- Paths are counted from the source file: `agents/profiles.py:26`, `governing.py:24`, `reports/__init__.py:30`, `questions.py:25`, `migrate.py:26`. Settings exist for the migrations, skills and report template, but not for rule sheets and orders.
- `localdb.py` keeps data inside the application folder (D-068). An update or uninstall replaces that folder, so **D-068 must be superseded for the installed product**.
- `pdf_apart` starts `sys.executable -I -m ...` (`sources.py:111-113`). In a frozen program `sys.executable` is the program itself, so this fails.
- `keyring` is a root development dependency (`pyproject.toml:20`), not one of the server's.
- Hosted-only packages are installed always: `boto3` and `google-cloud-storage` (`services/api/pyproject.toml`). They load only when chosen (`storage/__init__.py:127-135`), so they can become an optional extra. botocore alone is about 28 MB unpacked [measured].

### 1.5 Measurements [measured]

One run each, on this development computer; treat as indications.

| Item | Result |
| --- | --- |
| `initdb`, first time only | 8.5 s |
| PostgreSQL start, clean | 0.3 s |
| Start after an immediate stop (recovery) | 1.0 s, on an empty database |
| PostgreSQL clean stop | 0.14 s |
| Import of the server code | 3.2 s first, 2.1 s second |
| Empty database folder | 42 MB |

| Payload | On disk | xz |
| --- | --- | --- |
| PostgreSQL 18.1 (without `.lib`) | 128 MB | 27.5 MB |
| Python 3.14.10 (without tests and Tcl) | 51 MB | 14.4 MB |
| Python packages (main developer tools removed) | 113 MB | 36.5 MB |
| Screens and packs | 14 MB | 2.2 MB |
| **Total** | **306 MB** | **80.7 MB** |

Estimates from these figures [judgement]: installer 85-100 MB with Tauri; 60-75 MB after removing cloud packages and unused PostgreSQL programs. Normal start 4-6 s and first start 15-20 s; the largest part is Python imports, so measure and defer those first.

## 2. Options

### 2.1 Comparison

| | (a) Tauri 2 + side processes | (b) Electron + side processes | (c) Launcher + Edge or browser window | (d) SQLite | (e) Server in Rust |
| --- | --- | --- | --- | --- | --- |
| Change to present code | Small to medium: shell, desktop entry, local sign-in, paths | Same, plus a Node shell | Smallest | Very large: section 1.3, and every isolation test | Largest: about 25,000 hand-written lines of Python, plus AI, PDF and spreadsheet libraries |
| Installer | About 85-100 MB | About 80-100 MB more than (a) | About 82 MB | About 28 MB less than (a) | Smallest |
| Browser engine | WebView2, kept current by Microsoft | Own Chromium; we must ship its security updates | Whatever is installed | As the shell | As the shell |
| Windows, menu, file dialogs, updates | Good; signed updater included | Good; mature | Poor: no control of closing, second start or files | As the shell | As the shell |
| Licence | MIT/Apache-2.0; expect some MPL-2.0 crates | MIT, with Chromium's many notices | None new | Public domain | Depends |
| Hosted version from same code | Yes | Yes | Yes | **Two databases, or hosting loses its isolation** | Yes, after a rewrite |
| macOS later | WKWebView, so Safari differences must be tested | Same engine everywhere | Weak | Easier | Easier |
| Verdict | **Recommended** | Fallback if WebView2 fails the graphics proof | Use as proof step 1 only | No | No; move single parts only for a measured reason |

Sources: Electron sizes are from third-party comparisons, for example 106 MB against 1 MB for one small application (https://tech-insider.org/tauri-vs-electron-2026/ and similar pages in the same search). The earlier Electron attempt in D-039 had a 430 MB installer and never shipped. Tauri licence and platforms: https://raw.githubusercontent.com/tauri-apps/tauri/dev/README.md. The MPL-2.0 remark is [unverified]; run `cargo deny` on the real dependency tree.

### 2.2 Packing Python

| Way | Licence | Finding |
| --- | --- | --- |
| **python-build-standalone folder** (uv already uses it) | Project MPL-2.0; Python PSF-2.0; libedit replaces GPL readline and gdbm is disabled | **Use.** `sys.executable` stays a real Python, so the PDF reader works. Record PSF-2.0 and each licence in the build's JSON file |
| PyInstaller | GPL-2.0 with an exception permitting any licence for the bundle | Permitted by its terms, but conflicts with our "never GPL" wording, breaks `pdf_apart`, and its one-file mode leaves orphan processes |
| Nuitka | **Now AGPL-3.0**, with a runtime exception for compiled output | Avoid under our rule |

Sources: https://github.com/astral-sh/python-build-standalone, https://gregoryszorc.com/docs/python-build-standalone/main/running.html, https://pyinstaller.org/en/stable/license.html, https://raw.githubusercontent.com/Nuitka/Nuitka/main/LICENSE.txt, https://raw.githubusercontent.com/Nuitka/Nuitka/main/LICENSE-RUNTIME.txt, https://timetobuildbob.github.io/blog/the-launcher-is-not-the-process/

### 2.3 Licences and the policy decisions

| Component | Licence | Position |
| --- | --- | --- |
| PostgreSQL | PostgreSQL License, similar to BSD/MIT; notice must travel with it (https://www.postgresql.org/about/licence/) | Fine; already in `docs/libraries.md:161` |
| PostGIS | **GPL-2.0 or later** (https://raw.githubusercontent.com/postgis/postgis/master/LICENSE.TXT) | Never bundle. Not used today |
| Files in our PostgreSQL `bin`: OpenSSL 3, ICU, libxml2, libxslt, lz4, zstd, libcurl, winpthread | Believed permissive [unverified] | Write an inventory with each licence text |
| `libintl-9.dll`, `libiconv-2.dll` | libintl is LGPL-2.1+ (https://sources.debian.org/src/gettext/0.23.2-1/debian/copyright); libiconv LGPL from my knowledge [unverified] | **Decision 1** |
| WebView2 runtime | Microsoft proprietary; part of Windows 11 and on most Windows 10 computers; Microsoft documents shipping its installer with an application (https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) | **Decision 2**; the WebView2 SDK licence needs reading [unverified] |
| IfcOpenShell (planned, B3) | LGPL-3.0, "server only" (`docs/libraries.md:77`) | Same question as decision 1 |

**Decision 1, LGPL on the customer's computer.** Options: (i) allow unmodified LGPL as separate, replaceable files, with notices and the source offer; or (ii) build PostgreSQL ourselves without NLS, which should remove libintl and libiconv [unverified]. Recommend (ii) for PostgreSQL if the build is simple, otherwise (i). IfcOpenShell needs (i), or must stay out of the desktop product. A lawyer should confirm the duties.

**Decision 2.** Accept WebView2 as part of the operating system, as a browser is accepted today.

### 2.4 Signing and warnings

- Our side programs are unsigned today: `postgres.exe`, `libintl-9.dll`, `python.exe` and a Python extension all report `NotSigned` [measured]. **Sign every `.exe`, `.dll` and `.pyd`, not only the installer.**
- Unsigned or newly signed downloads show a SmartScreen warning until reputation builds. Microsoft speaks of several weeks and hundreds of clean installs. EV certificates no longer avoid this. Unsigned files start from zero at every version (https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation).
- **Smart App Control** on Windows 11 can block unsigned files outright unless they have a good reputation (same page). It is off on this computer, so **tests here would not show the problem**.
- Store MSIX packages are signed by Microsoft without charge and show no warning. MSI/EXE installers in the Store must be signed by us (https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options).

### 2.5 Updates

Tauri's updater always requires a signature from our own free key, and can read a static file on GitHub Releases. On Windows it closes the application before installing (https://v2.tauri.app/plugin/updater/). Losing that private key ends updates for existing users, so it needs an offline copy.

Update order: stop jobs, stop PostgreSQL, install, back up, migrate, start. Notes:
- NSIS may not replace side programs that are still running (https://github.com/tauri-apps/tauri/issues/15134). Stop them first.
- Migrations only go forward. Returning to an older version means restoring the backup made before the update.
- PostgreSQL 18.x updates keep the data folder. A move to 19 needs dump and restore: **ship both program sets for that one release**.
- Store copies are updated by the Store; switch our updater off there.

### 2.6 Data folder, crash safety, backup

- **Place.** Default `%USERPROFILE%\Arcazar`, shown to the person and changeable. Not Documents, which OneDrive often synchronises; copying a live database that way can damage it. Not AppData if the Store is used: new AppData files of a virtualised package are private to it and removed on uninstall (https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-behind-the-scenes).
- **Checks at selection:** local NTFS disk, not a network or synchronised folder, free space, and access for this person only. `os.chmod` in `localdb.py:299` does not set Windows access rights; a folder outside the profile needs an explicit access list, since `settings.json` holds passwords.
- **Crash safety.** PostgreSQL's log protects committed work if the disk honours flushes. Its manual says Windows' default method relies on the drive's write cache being off, and that `fdatasync` (NTFS) or `fsync` prevents write caching (https://www.postgresql.org/docs/18/wal-reliability.html). Set one explicitly and measure its cost. Never carry over the harness's `fsync=off`.
- **Process control.** Tauri does not stop side programs by itself. Put them in a Windows Job Object so none is orphaned if the shell dies; on normal exit ask PostgreSQL for a fast stop first.
- **Backup exists:** `localdb.py:432-548` writes `pg_dump` plus `files.zip`, and restores beside the live copy before swapping. Missing: automatic daily and pre-update backups, retention, a second location, and a screen.
- **Gap to design:** the database and files are swapped in two steps, so a power cut between them needs a recovery marker.

### 2.7 Moving work between computers

- **Everything:** restore a backup. AI keys do not open there, because the sealing key is deliberately not in the backup (`localdb.py:603-605`). The screen should say "enter your AI key again".
- **One project:** export and a checksum-verified import exist (`export/archive.py:1-11`, `export/importer.py:32-52`), but import is only a command-line tool (`tools/project-import/project_import.py`). It needs a button. The archive lists options, history, saved states, texts and uploads; it does not list issues, reports or agent runs. Decide whether those must travel.
- Use one file type, for example `.arcazar`, opened by double click.

### 2.8 Screen behaviour in WebView2

- **The address must never change between starts.** Unsent changes live in IndexedDB (`state/idbQueue.ts:21`), which belongs to one exact address, port included. A random port would hide unsent work. Either keep one saved port per data folder, or serve the screens from Tauri's own fixed address and pass `/api` through. The second is safer if the port is taken; prove it first.
- **Several windows:** Web Locks, BroadcastChannel and the two-tab rules should work if all windows share one WebView2 profile [unverified]. Ctrl+T and Ctrl+N are off in WebView2, so we need "New window". Session storage is per window.
- **Graphics:** WebGL should match Edge, as the runtime follows Edge Stable. WebGPU in the stable runtime could not be confirmed; nothing needs it today.
- Push notifications do not exist in WebView2 (https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/browser-features). The "run finished" notice (`agents/useFinished.ts:20`), downloads and external links must be tested.
- Google blocks its sign-in inside embedded windows (same page). A later cloud sign-in must open the normal browser.

### 2.9 Security for one person

The risk is another program, or a web page, on the same computer calling our local server. Today `/dev/sign-in` gives a token to any local caller.

1. Bind to 127.0.0.1 only (already done for both programs).
2. The shell makes a random secret at each start and gives it to the server through its environment or a pipe, never the command line.
3. The server exchanges that secret for the local person's session, and the desktop build contains no `/dev/*` routes.
4. Check `Host` and `Origin` on every request. Today only the outside-assistant route has such a check (`agents/tool_server.py:114-121`).
5. Add a content security policy; none was found in `web.py` or `index.html`.
6. Give the page no Tauri commands except a short list.
7. Keep scram passwords for PostgreSQL, and make a stable local person and account identity on first start.

This does not protect against malware running as the same person; say so plainly.

**AI keys.** Keep the present design: the sealing key in Windows Credential Manager, sealed keys in the database. A credential is limited to 2,560 bytes (https://learn.microsoft.com/en-us/windows/win32/api/wincred/ns-wincred-credentialw); ours is far smaller.

**Claude subscriptions.** Anthropic does not permit third-party developers to route requests through users' Free, Pro or Max plans. Running the unmodified Claude Code, signed in by the user, is allowed under its Commercial Terms with conditions (https://code.claude.com/docs/en/legal-and-compliance). `docs/libraries.md:82` limits it to the owner's computer. **Ship with the person's own API key; treat the own-plan mode as a separate legal question.** Note that `Settings.own_computer` (`config.py:133-140`) would be true on every customer's desktop, so the present guard would no longer stop it.

### 2.10 Antivirus and macOS

- Risk signs: unsigned programs, self-extracting one-file bundles, and programs starting from temporary folders. Our answer: a plain signed folder, no packers, a fixed install location, and a scan before each release.
- macOS later needs WKWebView testing, separate PostgreSQL and Python builds, and paid Apple membership for notarisation. Nothing recommended here blocks it.

## 3. What to keep, what to switch off

**Keep, so hosting stays possible:** one PostgreSQL and one set of migrations; account and project on every record, and forced row-level security (it still prevents mistakes between projects, and costs nothing new); the storage, sign-in and waker interfaces; the separate worker entry point; the content-named files; the production start through `Settings.from_env`; the pipeline's server tests and two-account leak suite.

**Add one explicit setting,** for example `ARCAZAR_EDITION=desktop|hosted`. It replaces guesses such as `own_computer` and selects sign-in, allowed routes, AI modes and backup.

**Not needed on a desktop (leave in the code, exclude from the package):** Google and Amazon storage, the Cloud Run waker, the container, cloud sign-in, `/dev/*`, and the scripted model.

**Simplify for a desktop:**
- B1.18 offline work: the server is on the same computer, so the eight-hour queue and reconnect design is no longer needed there. Keep the small existing queue for server restarts. Instead, maps, AI and research must fail politely without internet.
- The platform money valve is not needed when the person uses their own key. Per-run caps remain useful.
- Job lanes, connection pool and PostgreSQL memory should be set for a small computer.

**New duties:** support without access to the person's computer (a "save diagnostic file" button without project content or keys), old versions in use for a long time, and licence or payment checking if the product is sold. That last one has no design yet.

## 4. The twelve go-live gates

Source: `docs/core-build-plan/12-phases-and-packages.md`, section 12.13.

| # | Gate | Desktop release | Hosted only |
| --- | --- | --- | --- |
| 1 | Repository | **Yes**, plus protection of signing and update keys | |
| 2 | Development | **Yes** | |
| 3 | Approval | **Part:** three weights, content policy, frame protection | Separate address; passkey needs redesign for a local application |
| 4 | Rules | **Yes, in full** | |
| 5 | Files | **Yes:** a harmful PDF now runs on the customer's own computer | |
| 6 | Agents | **Yes** | |
| 7 | Money | **Part:** caps on the person's own key | Platform valve, phone kill switch |
| 8 | Data | **Part:** real restore, project isolation | Two-account leak suite as a release gate (keep running it); eight-hour offline test |
| 9 | Legal | **Yes:** terms, privacy notice, Issue declaration, third-party notices, lawyer's view of the desktop data role | Data-processing terms and server breach runbook, mostly |
| 10 | Independent test | **Part:** local server, updater, file opening, approval | Account isolation on the internet |
| 11 | People | **Part:** a named person for support and urgent updates | Service operation |
| 12 | Support and leaving | **Yes:** whole-project export, diagnostic file | Support access with consent |

**Propose four desktop gates:** D1 signed installer and updates; D2 install, update and uninstall never lose data; D3 backup and restore by the person, from the screen; D4 clean-computer matrix passed.

The changes to gates are the owner's decision; no gate should be dropped silently.

## 5. Proof of concept and acceptance checks

### 5.1 Steps, to be run early

| # | Step | Stops the approach if |
| --- | --- | --- |
| P1 | A relocatable folder (Python, packages, PostgreSQL, screens, packs) runs from a path with spaces and non-English letters, with no developer tools installed | A component cannot be relocated |
| P2 | Real desktop entry point outside `tests/`: local sign-in, no `/dev/*`, secret from the launcher | - |
| P3 | Tauri window on WebView2: plan, 3D, a large model, two windows, download, notification, stable address | Frame rate or storage fails; then test Electron |
| P4 | Process control: normal close, forced kill, power-cut simulation, second start, port taken, sleep and wake | Data loss or orphans |
| P5 | NSIS installer per user; update from version N to N+1 with a migration; uninstall keeps data | Updates cannot be made safe |
| P6 | Clean Windows 10 and 11 virtual machines, including Smart App Control on, and a standard (non-administrator) account | Blocked even when signed |
| P7 | The same content as MSIX, installed locally; then a private Store submission if the owner agrees | PostgreSQL or the data folder fails inside MSIX |
| P8 | Licence inventory of every shipped file | A GPL or AGPL file is found |

Recommendation: do P1 to P4 and P8 at the start of B1, before more features depend on the harness. Afterwards build the installer in the pipeline on every merge and run a short smoke test, so packaging faults appear the same day.

### 5.2 Acceptance checks

Targets are proposals [judgement], to be confirmed after P1-P3 on a stated reference computer (suggest 8 GB memory, SSD, integrated graphics).

| # | Check | Pass when |
| --- | --- | --- |
| A1 | Installer size | At most 120 MB |
| A2 | Disk use before projects | At most 450 MB |
| A3 | First start, including database creation | Usable in at most 30 s, progress shown |
| A4 | Later starts, median of 10 | At most 8 s |
| A5 | Idle memory, all processes | Measured and recorded; target at most 900 MB |
| A6 | Clean-computer installs (Windows 10, 11; standard account) | All succeed, no administrator prompt |
| A7 | Close, 50 times | 0 processes left after 10 s |
| A8 | Forced kill during saving, 100 times | Every confirmed change present; state hash matches; next start at most 15 s |
| A9 | Start twice | One server; the first window comes forward |
| A10 | Saved port taken by another program | Starts, or explains in plain words; unsent changes still present |
| A11 | Update N to N+1 with a migration, and an update interrupted half-way | State hashes identical before and after; interrupted case recovers |
| A12 | Uninstall and reinstall | Data folder untouched; projects open |
| A13 | Backup on computer 1, restore on computer 2 | State hashes identical; AI key asked for again |
| A14 | One project exported and imported | State hash identical; every upload checksum matches |
| A15 | No internet | Open, edit, check rules and make a report; maps and AI explain themselves |
| A16 | Local call without the session, with a wrong `Host`, or a foreign `Origin` | 100% refused; `/dev/*` answers 404; nothing listens beyond 127.0.0.1 |
| A17 | Search of the data folder, logs and backup for the AI key and the sealing key | 0 matches |
| A18 | Signatures on a release | 100% of `.exe`, `.dll`, `.pyd` valid |
| A19 | Licence inventory | Every shipped file listed; 0 GPL or AGPL; each exception has a decision record |
| A20 | Frame time, existing large-model test | No more than 10% slower than Edge on the same computer |
| A21 | Hosted build from the same commit | The present server and leak tests stay green |

## 6. Costs

Nothing was bought or registered. Prices read on 2 January 2027; taxes excluded.

| Item | Price | Notes |
| --- | --- | --- |
| Microsoft Store account, individual | Free (https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/) | ID and selfie check |
| Microsoft Store account, company | Free since May 2026 (https://blogs.windows.com/windowsdeveloper/2026/05/07/publish-to-microsoft-store-as-a-company-now-with-free-registration-and-faster-onboarding/) | An older Microsoft page still says US$99 |
| Store MSIX signing and hosting | Free | No SmartScreen warning |
| Azure Artifact Signing | About US$9.99/month | **Not available:** organisations in USA, Canada, EU, UK; individuals in USA, Canada |
| OV certificate | US$150-300/year | Hardware key or cloud signing needed; warnings at first |
| Certum Standard, cloud | From EUR 209 (https://shop.certum.eu/code-signing.html) | Eligibility for India to be confirmed; certificates last at most 460 days |
| Certum Open Source | EUR 49 cloud, EUR 69 set | Our `LICENSE` is proprietary, so it does not fit |
| SignPath Foundation | Free | Open-source licences only (https://signpath.org/terms); does not fit |
| EV certificate | US$400+/year | No SmartScreen advantage since 2024; do not buy |
| Apple Developer Program | US$99/year (https://developer.apple.com/programs/enroll/) | Only for macOS |
| Installer hosting and update file | Free on GitHub Releases | The repository is public already |
| Tauri, NSIS, PostgreSQL, Python | Free | |

**Free path:** development and trusted testers use the NSIS installer without a public certificate, with the warning explained; public release goes through the Microsoft Store as MSIX. Step P7 decides whether that works. If it does not, one OV certificate is the smallest purchase, and the owner decides then.

## 7. Decisions for the owner

1. Supersede the desktop part of D-039, D-061's cloud-first go-live, and D-068's data location.
2. LGPL on the customer's computer (section 2.3), and WebView2 as a system component.
3. First public channel: Microsoft Store (recommended), direct download, or both.
4. Which of gates 3, 7, 8, 10 and 11 split into desktop and hosted parts, and whether D1 to D4 are added.
5. Whether issues, reports and agent runs travel with an exported project.
6. Later: how a desktop copy is paid for, and whether own-plan Claude use is offered at all.

## 8. Limits of this study

- No Tauri, WebView2, MSIX or NSIS build was made. Installer size and start times are estimates from measured parts.
- PostgreSQL was timed on an empty database; the application itself was not started.
- The third-party files inside the PostgreSQL bundle were listed by name; most licences were not read.
- Microsoft Store review of an application that runs a local database server was not researched.
- Legal points are for a lawyer to confirm.
