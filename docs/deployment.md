# Deployment

The platform runs as hosted **test environments** on [Fly.io](https://fly.io) (E-91) and on the club's Coolify server (E-268). Production with real data will run on Coolify too (E-269); it does not exist yet, see [Production on Coolify](#production-on-coolify).

## Environments and their data

| Environment | Profile | Database | At every start | `/dev-login`, `/api/test/*` | `POST /api/test/reset` |
|---|---|---|---|---|---|
| Local, tests, E2E | `dev`, `test` | local PostgreSQL, also through `STV_DB_URL` | emptied, test or club data loaded again | yes | 204 |
| Test environment of `develop`, previews (Fly.io) | `preview` | throwaway PostgreSQL in the container, no `STV_DB_URL` | new and empty, club data loaded again | yes | 204 |
| Lasting test environment `stvbero-dev` (Coolify) | `preview` | external, `STV_DB_URL` | **data stays**; Flyway migrates; club data only into an empty database | yes | 409 |
| Production (Coolify) | `prod` | external, `STV_DB_URL` | **data stays**; Flyway migrates; nothing is ever loaded | do not exist | 404 |

What keeps a wrong setting from costing data (E-270):

- Profile `prod` without `STV_DB_URL`: the container refuses to start. It never falls back to the throwaway PostgreSQL.
- The profile is fixed when the image is built. If `PROFILE` or `QUARKUS_PROFILE` says something else at the start, the container refuses. An app built with test support does not run with profile `prod`, also without the container.
- An external database is emptied only with `STV_RESET_AT_START=true`, and only in profile `preview`. Without the variable the data stays. `dev` and `test` empty their database, unless `STV_RESET_AT_START=false`: never point them at a database that matters.
- `STV_RESET_AT_START=false` without `STV_DB_URL`: the container refuses to start, as the data would be lost at the next stop.
- Flyway's clean is switched off outside profile `preview`.
- The first load of the club data is one transaction: if it stops halfway, the database stays empty and the next start loads it again.

A refused start ends with `start: REFUSED: …` in the log of the container.

## Test environments on Fly.io

| Environment | Address | Deployed |
|---|---|---|
| Test environment | `https://<FLY_APP>.fly.dev` (default `stvbero`) | after every green CI run on a push to `develop` (job «Test environment» in `ci.yml`, which calls `.github/workflows/deploy-test.yml`) |
| Preview of a pull request | `https://<FLY_APP>-pr-<nr>.fly.dev` | on every push to the pull request, link as a comment in the pull request; destroyed when it is closed (`.github/workflows/preview.yml`, nightly safety net `preview-cleanup.yml`) |

Both run the image built with profile `preview` ([Dockerfile](../Dockerfile), [fly.toml](../fly.toml)):

- A throwaway PostgreSQL runs inside the container ([docker/start.sh](../docker/start.sh)). There is no external database.
- The club data set of [test-data.md](test-data.md): the real teams of the club, live data from swiss unihockey (`https://wc.swissunihockey.ch`, club `STV_SU_CLUB_ID`) and real routes, with the running clock. The data loads in the background after the start. Sign in at `/dev-login` without a password, or at `/anmelden` with a code by e-mail: no e-mail is sent, the page shows the code (LGN-11); `POST /api/test/reset?dataset=TEST` switches to the fixed test seed with simulators.
- E-mail and push stay off (no SMTP or VAPID configuration).
- Every start begins with an empty database and loads the club data again. Changes made by testers last until the next stop.
- The machine stops when nobody uses it and starts on the next request (a few seconds, plus the loading of the club data).
- The responses carry `X-Robots-Tag: noindex`.

The pipeline agents keep testing locally in the cloud session (`scripts/start.sh`); the previews are for people.

## Setup (once, by Cyrille)

Until the secret exists, the three workflows do nothing and only leave a notice.

1. **Fly.io:** create an account, add a payment method, then create an org token: `fly tokens create org`. The workflows create and destroy apps, so a deploy token of one app (`fly tokens create deploy`) is not enough.
2. **GitHub** (Settings → Secrets and variables → Actions):

   | Kind | Name | Value |
   |---|---|---|
   | Secret | `FLY_API_TOKEN` | the org token of Fly.io |
   | Variable (optional) | `FLY_APP` | app name if `stvbero` is taken on Fly.io (names are global) |
   | Variable (optional) | `FLY_ORG` | Fly.io organization, default `personal` |

3. **First deploy:** happens with the merge into `develop`. The script creates the Fly app if it does not exist yet.

## Operation

- Deploy the test environment again: re-run the CI run of the last push to `develop`. «Run workflow» on «Test environment» and the nightly «Preview cleanup» only appear in GitHub once the workflows are on the default branch `main` (GitHub runs manual and scheduled workflows from there).
- A preview is missing or broken: push again, or close and reopen the pull request.
- Fly.io limits the number of machines per organization (new organizations have a low limit). The test environment and every open preview take one machine each; the release pull request `develop` → `main` gets no preview. If a deploy fails with «reached its machine limit», close old pull requests or request a higher limit in the Fly.io dashboard (organization settings).
- Logs: `fly logs --app <app>`. Status: `fly status --app <app>`.
- Locally without Docker the app runs as before with `scripts/start.sh`. With Docker: `docker build --build-arg PROFILE=preview -t stvbero . && docker run -p 8080:8080 -e STV_SESSION_COOKIE_SECURE=false stvbero`, then http://localhost:8080/dev-login (the cookie flag only for plain HTTP on localhost).

## Test environment with a lasting database (Coolify)

A second kind of test environment runs on the club's own Coolify server, with a PostgreSQL that keeps its data (E-268). It uses the same image and profile `preview`; only the configuration differs:

| Variable | Value |
|---|---|
| `PROFILE` (also at build time) | `preview` |
| `STV_DB_URL` | JDBC address of the database; with it no PostgreSQL starts in the container |
| `STV_DB_USER`, `STV_DB_PASSWORD` | user and password, only in Coolify |
| `STV_RESET_AT_START` | `false`: the data stays (also the default with `STV_DB_URL`, E-270) |
| `STV_APP_URL` | public address of the app, with `https://` |

- The first start fills the empty database with the club data set. Every later start only runs the Flyway migrations, so a migration that was already deployed must never be changed.
- `POST /api/test/reset` answers 409, because it needs no login and would empty the database.
- `/dev-login` and the other `/api/test/*` endpoints stay open to everybody: **no real personal data here**.
- `STV_RESET_AT_START=true` empties the external database on every start: only to begin again with fresh club data, and removed again afterwards.
- If swiss unihockey does not answer at the first start, the matches of the linked teams come with the daily sync.
- In Coolify the domain is entered with `http://`; the proxy in front of it does HTTPS. Port 8080, health check `/q/health/ready`.

## Costs

Fly.io bills machines per second while they run (shared CPU, 1 GB: about 6.70 USD per month if it ran around the clock); stopped machines cost almost nothing. App and database share the 1 GB (about 370 MB in use after the start).

## Production on Coolify

Decided by Cyrille on 2.1.2027 (E-269). Not set up yet.

### Setup

1. **Database:** a PostgreSQL 16 resource of its own in Coolify, with a new, empty database. Never the one of `stvbero-dev`: it holds invented people, and both apps would write to it. No public port.
2. **App:** from the branch `main`, build pack Dockerfile, port 8080, health check `GET /q/health/ready`.
3. **Variables**, in Coolify only:

   | Variable | Value | |
   |---|---|---|
   | `PROFILE` | `prod`, as a **build** variable | required; a change needs a new build |
   | `STV_DB_URL` | `jdbc:postgresql://<host>:5432/<database>`; Coolify shows `postgres://user:password@…`, which has to be rewritten | required, otherwise the container refuses to start |
   | `STV_DB_USER`, `STV_DB_PASSWORD` | user and password of the database | required |
   | `STV_APP_URL` | public address with `https://` | required for the links in e-mails and calendars |
   | `STV_MAIL_FROM`, `STV_SMTP_HOST`, `STV_SMTP_USER`, `STV_SMTP_PASSWORD`, `STV_MAIL_DAILY_LIMIT` | see [08-notifications.md](requirements/08-notifications.md#configuration-for-production) | required: without e-mail nobody can sign in |
   | `STV_VAPID_PUBLIC_KEY`, `STV_VAPID_PRIVATE_KEY`, `STV_VAPID_SUBJECT` | keys for push; keep them, new keys switch off push on every device | for push |

   `STV_RESET_AT_START` is not set; it has no effect in production.
4. **Preview deployments** of Coolify stay off for this app, so that no build of a pull request gets the production database.
5. **Domain and proxy:** as with `stvbero-dev`, the domain is entered with `http://` where the proxy in front of Coolify does HTTPS. The browser must reach the app over HTTPS: the session cookie is only sent there.
6. **Check after the first deploy and after every change of the variables:** `GET /api/test/dataset` and `GET /api/test/persons` answer 404. Any other answer means a test image is running: stop it.

### Migrations

Every start runs the Flyway migrations that are missing. A migration that was deployed anywhere with lasting data (`stvbero-dev`, production) is **never changed, renamed or deleted**, not even its comments: Flyway compares checksums and the app would no longer start. Corrections are a new migration. During a deploy the old version can run for a moment on the new schema, and going back to an older version does not undo a migration. Make a backup before a deploy with migrations.

### Backup checklist

Backups are said to come with the hosting. **This has not been checked.** To be checked with the operator, before real data goes in:

- [ ] **What:** the whole production database is dumped. It holds everything, also the photos; the container itself keeps nothing. A persistent volume alone is not a backup.
- [ ] **Configuration:** the variables above, above all the VAPID keys, are kept outside the server too.
- [ ] **Schedule:** at least daily, at night. Who is told when a backup fails?
- [ ] **Off the server:** a copy goes to another place. Coolify writes dumps to the server itself unless a storage such as S3 is set up.
- [ ] **Retention:** for example 14 daily and 3 monthly backups (proposal). Settle how long deleted personal data may live on in backups.
- [ ] **Access:** who can read the backups, and are they encrypted? They hold personal data.
- [ ] **Restore test before going live:** restore the copy from outside the server into a new, empty database, start the app with profile `prod` and that `STV_DB_URL`, sign in and compare some people, events and a photo. Write down the date and how long it took. Repeat it once a year.

### Still open before going live

Not part of E-268 to E-270:

- The limit of sign-in codes per network address reads the header of Fly.io (O-118). Behind another proxy everybody shares one limit, and a client can send the header itself.
- Protection against cross-site requests (CSRF) and security headers.
- Swagger UI and the OpenAPI document are open at `/q/swagger-ui` and `/q/openapi`.
- How the first admin gets into the empty production database.
- E-mail: account, domain and sender address at the provider (O-02).

## Changing it

`Dockerfile`, `docker/start.sh`, `fly.toml`, `scripts/deploy.sh` and the workflows are changed only through an issue of their own, never as a side effect of a feature. Secrets never go into the repository.
