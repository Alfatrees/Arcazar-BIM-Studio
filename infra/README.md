---
id: INFRA-README
title: "Infrastructure: migrations, deployment and operations"
type: readme
status: living
owner: Prakash
updated: 2026-12-09
summary: "The database migrations, the test deployment on Google Cloud in Mumbai, and the one-page operations note: deploy, roll back, restore a backup, rotate a key (B0.4, D10, D11, D-037)."
read_when: "Deploying the server, changing the database schema, or restoring after a fault."
---
# Infrastructure

| Folder or file | Holds |
| --- | --- |
| `roles.sql` | The three database roles, created once per database server by its administrator |
| `migrations/` | Numbered, forward-only SQL files. Applied by `python -m api.migrate` as `arcazar_owner`. Never edit an applied file: add a new one. |
| `deploy/Dockerfile`, `deploy/start.sh` | The server's container image: the server, the job worker and the migration step |
| `deploy/cloudbuild.yaml` | Builds the image in Google Cloud Build |

## The test deployment (decision D-037)

Everything in Google Cloud's Mumbai region (asia-south1), project `arcazar-test`, so project data stays in India.

| Part | Name | Service | Notes |
| --- | --- | --- | --- |
| Server | `arcazar-api` | Cloud Run service, command `server`, port 8000 | HTTPS address included. Sleeps when unused. Identity `arcazar-server`. |
| Job worker | `arcazar-worker` | Cloud Run job, command `worker-once`, task time limit 15 minutes, no automatic retry | Woken by the server after a job is queued, and by the Cloud Scheduler job `arcazar-worker-sweep` every 10 minutes. Identity `arcazar-worker`. One job attempt may run 10 minutes (`job_seconds`); a longer one is stopped and retried. |
| Migrations | `arcazar-migrate` | Cloud Run job, command `migrate` | Run by hand for a release that adds a migration. Identity `arcazar-migrator`. |
| Database | `arcazar-db`, database `arcazar` | Cloud SQL for PostgreSQL 18, Enterprise edition, smallest machine | Daily automatic backups kept 7 days, point-in-time restore on. Reached through Cloud Run's database socket; no public address is used. |
| Files | `arcazar-test-files` | Cloud Storage bucket, private, object versioning on, soft delete off (`--soft-delete-duration=0`), a lifecycle rule that deletes non-current versions after 30 days | Reached with the services' own identities; no key exists |
| Sign-in | | Identity Platform, email and password | |
| Secrets | `app-database-url`, `worker-database-url`, `owner-database-url` | Secret Manager | Each identity can read only its own secret |
| Images | `arcazar` | Artifact Registry, Docker | Built by `deploy/cloudbuild.yaml` |

Settings of the server and the worker job (environment). Values marked "secret" come from Secret Manager, never from plain settings:

| Setting | Value |
| --- | --- |
| `ARCAZAR_DATABASE_URL` | secret. Server: `postgresql://arcazar_app:<password>@/arcazar?host=/cloudsql/arcazar-test:asia-south1:arcazar-db`. Worker: the same with `arcazar_worker`. Only the worker's role may claim jobs (D-036). |
| `ARCAZAR_SIGN_IN` | `identity-platform` |
| `ARCAZAR_ISSUER` | `https://securetoken.google.com/arcazar-test` |
| `ARCAZAR_AUDIENCE` | `arcazar-test` |
| `ARCAZAR_JWKS_URL` | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` |
| `ARCAZAR_STORAGE` | `gcs:arcazar-test-files` |
| `ARCAZAR_JOB_WAKER` | server only: `cloudrun:projects/arcazar-test/locations/asia-south1/jobs/arcazar-worker` |
| `ARCAZAR_OWNER_DATABASE_URL` | secret, `arcazar-migrate` job only: the same address with `arcazar_owner` |

Rights of each identity: `arcazar-server` and `arcazar-worker`: Cloud SQL Client, object rights on the bucket only, and their own secret. `arcazar-server` may also start the `arcazar-worker` job (Cloud Run Jobs Executor on that job only). `arcazar-migrator`: Cloud SQL Client and the owner's secret. `arcazar-scheduler`, the identity the sweep runs as: Cloud Run Jobs Executor on `arcazar-worker` only.

## First setup

1. The owner opens the project and links billing (B0.4 log, section 10, "For the owner"). Claude works through the service account `claude-deployer`, whose key stays outside the repository.
2. Claude switches on the services, then creates the database, the bucket, the secrets, the four identities, the image, the jobs, the sweep and the server. As the database's administrator, Claude runs `roles.sql` and sets the three roles' passwords from the secrets.
3. Claude runs `arcazar-migrate` once, deploys the server, and checks the health answer.

## Deploy

1. Build the image: `gcloud builds submit . --config=infra/deploy/cloudbuild.yaml --substitutions=_TAG=<label>`.
2. If the release adds a migration: `gcloud run jobs update arcazar-migrate --image <image>`, then `gcloud run jobs execute arcazar-migrate --region asia-south1 --wait`. Its log shows `migrations applied: <n>`. The server never holds the owner's password.
3. Update the worker job and the server to the new image: `gcloud run jobs update arcazar-worker --image <image>` and `gcloud run deploy arcazar-api --image <image> --region asia-south1`.
4. Check: `GET https://<service address>/api/v1/health` answers `{"status": "ok", …}`.

## Roll back

Cloud Run keeps every revision of the server. In the console, Cloud Run, `arcazar-api`, Revisions, send all traffic to the previous one; or `gcloud run services update-traffic arcazar-api --to-revisions=<revision>=100 --region asia-south1`. Point the worker job back at the matching image. Migrations only move forward: a rollback runs older code on the newer schema, which each migration must allow (add columns and tables; never drop or rename in the same release that stops using them).

## Restore a backup

1. Console, SQL, `arcazar-db`, Backups: restore a daily backup to a **new** instance. Or restore to a point in time: `gcloud sql instances clone arcazar-db arcazar-db-restored --point-in-time=<time in UTC>`. The old instance is kept.
2. Point the three database secrets at the new instance (a new secret version each). Then redeploy the server and update both jobs.
3. Check the health answer and open a project. Delete the old instance only after a week.

Files are protected by object versioning for 30 days. A file overwritten or lost by a fault can be restored from its earlier version in the console (Cloud Storage, the bucket, "Show deleted data"). Deleting a project on purpose removes every version of its files. Soft delete is off on the bucket, so nothing is kept after that, and a deletion request is honoured completely.

## Rotate a key

| Key | How |
| --- | --- |
| Database passwords (`arcazar_app`, `arcazar_worker`, `arcazar_owner`) | Connect as the administrator and run `ALTER ROLE <role> PASSWORD '<new>'`. Add a new version of that role's secret, then redeploy the server or update the job that uses it. Requests fail for the minute between the two steps. |
| Claude's service-account key | Console, IAM & Admin, Service Accounts, `claude-deployer`, Keys: add a new key and put it in the same folder, then delete the old key. Deleting the key stops Claude's access at once. |
| Sign-in signing keys | Managed by Google. The server reads Google's published keys every hour, so nothing is needed. |
| Storage | No key exists: the services use their own identities. |

## AWS

The S3 module (`api/storage/s3.py`) and the Cognito token check stay in the code, so the AWS deployment of D-033 and D-035 remains possible by settings alone. It is not deployed.
