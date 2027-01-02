# Technology

Technology decisions and guardrails for the architecture. The foundation (F-00) is implemented.

## Conventions from the foundation (F-00)

| Topic | Convention |
|---|---|
| Versions | Quarkus 3.40 (Maven), Angular 22, Playwright 1.65 |
| Backend packages | One package per module directly below `ch.stvbero.platform`: `core` (clock, person, season, team, line, sign-in, tile, errors), `notification`, `attendance`, `swissunihockey`, `driver`, `statistics`, `achievement`, `testsupport`. [modules.json](../modules.json) says what may depend on what, `ModulesTest` enforces it ([architecture.md](architecture.md), E-106) |
| Registering a tile | Backend: CDI bean that implements `TileDefinition` (metadata, `visibleFor`). Frontend: route `loadChildren` in `app.routes.ts`, or in `frontends/<project>.ts` for a frontend of its own, icon in `core/icon.ts` |
| «Now» | Inject `java.time.Clock`. In the dev/test profile controllable via `PUT /api/test/clock` |
| Test helpers | Build property `stv.test-support` (`true` only in `%dev`/`%test`). Resources with `@IfBuildProperty`, not present in the prod profile |
| Outside world | swiss unihockey and routing sit behind an interface with a real client and a simulator. A switch (`SuSource`, `RoutingSwitch`) picks at runtime: the simulator while `Simulation` is on (test data set), the real client otherwise; for swiss unihockey the test environments use a mock with the club data set unless `STV_SU_LIVE=true` (E-275). Production has neither simulators nor mock. `POST /api/test/reset?dataset=` switches (E-85) |
| Login | A code by e-mail (LGN, E-263): `POST /api/login/code`, `POST /api/login`. Cookie `stv_session` (HttpOnly, SameSite=Lax), sessions in the database as SHA-256 of the token, expiring after 90 days without use and one year at the latest. Login e-mails over the SMTP of the notifications; in dev, test and preview only recorded (`GET /api/test/login-mails`). Resources without `@Public` require a session (401) |
| Errors | `DomainError` → Problem Details (`application/problem+json`), validation → 400 with `fields` |
| Domain rules | One class `…Rules` per area without database access (e.g. `TeamRules`, `SeasonRules`), with unit tests. Services load, rules decide, resources stay thin (F-01). `ConventionsTest` enforces it (E-106) |
| Season parameter | Endpoints related to a season take `?season=<id>`; without it the current season applies. Seasons before the current one are read-only (409, SAI-02) |
| Contract | `OpenApiContractTest` compares `/q/openapi` with `docs/api/openapi.yaml` (paths, methods, operationId, status codes, schemas) |
| Frontend types | `npm run api-types` generates `src/app/api/schema.d.ts` from the contract (runs before `start` and `build`; the file is committed, because the container is built with `npx ng build`) |
| Texts | `frontend/src/app/core/texts.ts` |
| Frontend folders | One Angular workspace. The app: one folder per module under `frontend/src/app` (`attendance`, `statistics`, `notifications`), shared code in `core`, `api`, `shared`, `shell`; `pages` composes the modules. Frontends of their own, composed at build time (E-259): `frontend/projects/achievements`, `drivers`, `swissunihockey`. ESLint enforces the imports from [modules.json](../modules.json) ([architecture.md](architecture.md)) |
| Frontend unit tests | Vitest through `ng test` (`npm test` for all, `npm run test:<project>` for one, `npm run test:watch` for the app), spec files next to the code (`*.spec.ts`) |
| Font | Plus Jakarta Sans served locally via `@fontsource` (no requests to Google Fonts) |
| PWA | `public/manifest.webmanifest`, own lean service worker `public/sw.js` (offline page, no data caches) |

## Decided

| Area | Decision |
|---|---|
| Frontend | Angular in the current version, standalone components, signals. |
| Frontend structure | Each tile is a lazy-loaded feature with its own route and its own folder. The dashboard shows the tiles depending on the role. |
| Backend | Quarkus with REST API, Java 21 (LTS). |
| Backend structure | One package structure per tile with clear boundaries. Since E-106 the boundaries are the modules of [architecture.md](architecture.md), enforced by tests. |
| Database | PostgreSQL. Schema migrations versioned with Flyway. |
| Roles | At least player, coach, helper/parent, admin. Tiles and actions are visible based on role. |
| Tile concept | A tile provides metadata (title, icon, route, required role) and registers itself centrally. The dashboard renders the overview from it. |
| Delivery | Responsive web app, installable as a PWA. |
| Hosting | Hosted test environments on Fly.io: one container (Dockerfile) built with profile `preview`, with a throwaway PostgreSQL inside the container. See [deployment.md](deployment.md) (E-91). |
| Notifications outside the app | E-mail over SMTP with `quarkus-mailer`; push with Web Push (VAPID) through the service worker of the PWA, encryption (RFC 8291) and signature (RFC 8292) with the JDK, without a library. In `dev`/`test` a simulator replaces both (F-19). |
| Design | Tokens as CSS custom properties, see [design-principles.md](design-principles.md). |

## Still open

| Area | Question |
|---|---|
| Hosting | Where production with real data runs (test environment and previews: E-91). E-mails: Resend for now (E-266). |
| Notifications | E-mail, push via the PWA, or both. |
| Multi-tenancy | Are several clubs needed in one installation? |

All open points collected: [open-points.md](open-points.md).

## Guardrails from the requirements

These points follow from the domain requirements and should shape the architecture from the start.

1. **Core as a shared foundation.** People, teams, team roles, seasons and roles are needed by all tiles. They belong in a shared core module, not in the attendance tile. The core never depends on a tile: where it needs one, it declares an interface the tile implements ([architecture.md](architecture.md), extension points).
2. **Separate account and person.** The login account is not the person ([PTF-09](requirements/01-people-teams-roles.md)).
3. **Permissions per team.** Permission depends on the team role in the respective team, not on a global role. It is checked in the backend ([07](requirements/07-roles-permissions.md)).
4. **Rules instead of structure.** «At most one line per team» is a checkable rule that can be relaxed later ([LIN-04](requirements/02-lines.md)).
5. **Event to team is n:m.** An event can belong to several teams. The response belongs to the person and the event, not to the team ([ANM-02](requirements/04-responses.md)).
6. **Display is derived.** The grouping by team and line is derived from the event, team memberships and lines. It is not stored per event.
7. **swiss unihockey behind its own layer.** The interface delivers generic tables. A translation layer turns them into match days and matches. If the interface fails, the app keeps running ([06](requirements/06-swiss-unihockey.md)).
8. **Own data stays own data.** Imported fields and self-maintained fields (meeting point, notes, call-up) are kept separate, so the sync overwrites nothing.
9. **Notifications with an exchangeable channel.** Trigger and delivery channel are separate ([08](requirements/08-notifications.md)).
