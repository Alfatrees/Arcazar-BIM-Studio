---
id: INFRA-README
title: "Infrastructure: migrations, deployment and operations"
type: readme
status: living
owner: Prakash
updated: 2026-12-09
summary: "The database migrations, the test deployment on AWS in Mumbai, and the one-page operations note: deploy, roll back, restore a backup, rotate a key (B0.4, D10, D11)."
read_when: "Deploying the server, changing the database schema, or restoring after a fault."
---
# Infrastructure

| Folder or file | Holds |
| --- | --- |
| `roles.sql` | The two database roles, created once per database server by its administrator |
| `migrations/` | Numbered, forward-only SQL files. Applied by `python -m api.migrate` as `arcazar_owner`. Never edit an applied file: add a new one. |
| `deploy/Dockerfile`, `deploy/start.sh` | The server's container image: the server and the job worker |

## The test deployment (decisions D-033, D-035)

Everything in AWS's Mumbai region (ap-south-1), so data stays in India.

| Part | Service | Notes |
| --- | --- | --- |
| Server and job worker | Lightsail container service, size Nano, two containers from one image | HTTPS address included |
| Database | Lightsail managed PostgreSQL, Standard plan | Daily automatic backups kept 7 days, point-in-time restore; reached privately by the containers |
| Files | S3 bucket, private, versioning on | Reached with an access key limited to this bucket |
| Sign-in | Amazon Cognito user pool | Email and password, with the hosted sign-in page |

Settings of the `server` and `worker` containers (environment):

| Setting | Value |
| --- | --- |
| `ARCAZAR_DATABASE_URL` | `server`: `postgresql://arcazar_app:<app password>@<database private address>:5432/arcazar`; `worker`: the same with `arcazar_worker` and its password. Only the worker's role may claim jobs (D-036). |
| `ARCAZAR_ISSUER` | `https://cognito-idp.ap-south-1.amazonaws.com/<user pool id>` |
| `ARCAZAR_AUDIENCE` | the app client id of the user pool |
| `ARCAZAR_JWKS_URL` | `https://cognito-idp.ap-south-1.amazonaws.com/<user pool id>/.well-known/jwks.json` |
| `ARCAZAR_STORAGE` | `s3:<bucket name>` |
| `ARCAZAR_S3_REGION` | `ap-south-1` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | the bucket-only access key |
| `ARCAZAR_OWNER_DATABASE_URL` | only for a deployment that applies migrations, then removed (see Deploy) |

Known weakness, accepted for the test deployment only (D-035): Lightsail keeps these values in the container service's settings, visible to anyone signed in to the AWS account, rather than in a secret store. Production (B1) moves to ECS with AWS Secrets Manager and roles instead of keys.

## Deploy

1. Build and push the image: `docker build -f infra/deploy/Dockerfile -t arcazar-api .`, then `aws lightsail push-container-image --region ap-south-1 --service-name arcazar --label api --image arcazar-api`.
2. If the release adds a migration: deploy once with `ARCAZAR_OWNER_DATABASE_URL` set on the `server` container; its log shows `migrations applied: <n>`. Then deploy again without it, so the server never keeps the owner's password.
3. Deploy the new image to both containers (`server` with command `server`, `worker` with command `worker`); the public endpoint is `server` on port 8000 with health check path `/api/v1/health`.
4. Check: `GET https://<service address>/api/v1/health` answers `{"status": "ok", …}`.

## Roll back

Lightsail keeps every deployment. In the console, Deployments, choose the previous version and "Modify and redeploy", or with the command line redeploy the previous image label. Migrations only move forward: a rollback runs older code on the newer schema, which each migration must allow (add columns and tables; never drop or rename in the same release that stops using them).

## Restore a backup

1. Lightsail console, Databases, the database, "Data protection": choose a point in time or a daily snapshot, "Create new database". The restore is a **new** database; the old one is kept.
2. Point `ARCAZAR_DATABASE_URL` of both containers at the new database's address and redeploy.
3. Check the health and open a project. Delete the old database only after a week.

Files in S3 are protected by bucket versioning: a file overwritten or lost by a fault can be restored from its earlier version in the S3 console. Deleting a project on purpose removes every version of its files, so a deletion request is honoured completely.

## Rotate a key

| Key | How |
| --- | --- |
| Database passwords (`arcazar_app`, `arcazar_worker`) | Connect as the administrator, `ALTER ROLE <role> PASSWORD '<new>'`, update `ARCAZAR_DATABASE_URL` of the container that uses the role, redeploy. Requests fail for the minute between the two steps. |
| S3 access key | In IAM, make a second key for the bucket user, put it in both containers, redeploy, check the health answer shows storage `ok`, then delete the old key. |
| Sign-in signing keys | Managed by Cognito. The server reads Cognito's published keys every hour, so nothing is needed. |

## First setup

The owner opens the AWS account and gives Claude access; Claude then creates the parts above from this repository. The step-by-step list for the owner is in the B0.4 log, section 10, "For the owner".
