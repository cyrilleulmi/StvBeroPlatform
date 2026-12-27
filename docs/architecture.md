# Architecture

How the platform is cut into modules, which tests exist at which level, and which checks keep it that way. Binding for every feature (E-106 to E-108, E-259, E-260). The reasons and the measurements behind it: [reviews/2026-11-modularization.md](reviews/2026-11-modularization.md).

## Modules

A module is a part of the platform with a name, an owner in the code (one backend package, one or more frontend folders) and a list of the modules it may use. The list is [`modules.json`](../modules.json) in the root of the repository. It is the single source for three checks: the backend test `ModulesTest`, the import rules of ESLint in the frontend, and `scripts/test-affected.sh`.

| Module | Purpose | Backend package `ch.stvbero.platform.…` | Frontend: folder in `frontend/src/app/…`, or a frontend of its own |
|---|---|---|---|
| `core` | Shared foundation: sign-in and rights, people, teams, seasons, lines, tiles, errors, clock | `core` | `core`, `api`, `shared`, `shell` |
| `notification` | Notifications in the app, by e-mail and by push | `notification` | `notifications` |
| `attendance` | Tile «Anwesenheit»: events, series, responses, call-up, attendance check, warnings, event variants, absences, calendar, special line-ups | `attendance` | `attendance` |
| `swissunihockey` | Match days, matches and league tables from swiss unihockey | `swissunihockey` | `frontend/projects/swissunihockey` |
| `driver` | Tile «Fahrerliste»: driver list, driver plan, routes, timeline | `driver` | `frontend/projects/drivers` |
| `statistics` | Attendance statistics | `statistics` | `statistics` |
| `achievement` | Achievements: the series of answering on time, awards and points, settings per team and club, the vote after a match day, the mascot with its gadgets, the shelf of trophies and the shop | `achievement` | `frontend/projects/achievements` |
| `testsupport` | Seed and test endpoints, only in dev, test and preview | `testsupport` | – |
| `app` | Composition in the frontend: pages that combine several modules (start, profile, teams, administration, assistants), routes, and the wiring of the frontends of their own | – | `pages`, `frontends`, `frame.ts`, `app.*.ts` |

### Who may use whom

Backend. An arrow means «may use». Everything may use `core`; `testsupport` may use everything and nothing may use `testsupport`.

```mermaid
flowchart BT
  core[core]
  notification[notification] --> core
  attendance[attendance] --> notification
  attendance --> core
  swissunihockey[swissunihockey] --> attendance
  swissunihockey --> notification
  driver[driver] --> attendance
  driver --> notification
  statistics[statistics] --> attendance
  testsupport[testsupport] -.-> driver
  achievement[achievement] --> attendance
  achievement --> swissunihockey
  testsupport -.-> achievement
  testsupport -.-> swissunihockey
  testsupport -.-> statistics
```

Frontend. The pages of `app` compose the modules; the modules never import pages. A solid arrow means «may import», a dotted one «composes»: the app loads that frontend, and nobody imports it (next section). In the backend `achievement` reads the tables of the driver list (cars, routes) for the kilometres without using the module `driver`.

```mermaid
flowchart BT
  core[core · api · shared · shell]
  notification[notifications] --> core
  attendance[attendance] --> core
  statistics[statistics] --> attendance
  app[pages · routes · frontends] --> attendance
  app --> statistics
  app --> notification
  driver[[projects/drivers]] --> core
  swissunihockey[[projects/swissunihockey]] --> core
  achievement[[projects/achievements]] --> core
  app -. composes .-> driver
  app -. composes .-> swissunihockey
  app -. composes .-> achievement
```

### Micro frontends

The achievements, the driver list and «swiss unihockey» are frontends of their own (E-259): Angular projects in the workspace `frontend/`, each with its own start file, dev server, lint and unit tests. They are composed **at build time**: `npx ng build` builds the app with all of them into one deployable, and a frontend is loaded in the browser when one of its pages or slots shows.

| Frontend | Folder | Alone on | Its pages | What it puts into other pages (slots) |
|---|---|---|---|---|
| App (shell) | `frontend/src` | :4200 | everything else | – |
| Achievements | `frontend/projects/achievements` | :4201 | `/errungenschaften/…`, `/profil/errungenschaften` | the mascot beside a name, the vote after a match day, the banner that something was earned |
| swiss unihockey | `frontend/projects/swissunihockey` | :4202 | `/swissunihockey`, `/teams/:teamId/liga`, `/teams/:teamId/analyse`, `/teamanalyse` | the links of a team to swiss unihockey |
| Driver list | `frontend/projects/drivers` | :4203 | `/fahrerliste`, `/teams/:teamId/fahrerliste`, `/fahrten` | driver list and timeline of a match day, «Fahren» in the profile |

How the parts meet:

- **One entry.** The app reaches a frontend only through its `src/public-api.ts`, with `import('@stv/<project>')`, in one file: `src/app/frontends/<project>.ts`. It names the routes of the frontend, the slots it fills and the ports it stands behind. What the entry exports is small; pages and drawings stay behind an `import()` of their own.
- **Slots.** A page that shows something of another frontend leaves a place for it: `<ng-container [appSlot]="…" [appSlotInputs]="{ … }" />` (`shared/slot.ts`). `shared/slots.ts` lists the slots with what goes in and comes out; the build fails if a page does not pass every input of the slot with the right type, or if the component lacks an input or output the slot names (an input the component requires beyond the slot is not seen by the build: who adds one adds it to the slot). The component loads when the place first shows. If it cannot be loaded, the place stays empty or shows its fallback, and the page works; if it is missing because a new version was deployed (the start page of the server no longer names the scripts that run), the page is loaded afresh once, as for a navigation (E-171). A part that could not be fetched for another reason, such as a weak connection, never replaces the page: somebody may be typing.
- **A port** where the app needs an answer at once: `shared/achievements-port.ts`. It takes every call from the start and passes it on when the achievements have loaded.
- **Shared code** is `core`, `api` and `shared` in `frontend/src/app`. The frontends reach it as `@stv/core/…`, `@stv/api/…` and `@stv/shared/…`. A change there concerns every frontend and runs everything: put into `shared` only what several frontends need.
- **Alone.** `npm run start:achievements` starts a frontend by itself with the same frame, sign-in and wiring as in the app (`frontends/alone.ts`). Pages of others are not found there, slots of others stay empty. It is for developing and testing, never deployed.

Before an area becomes a frontend of its own, its edges are cut: nobody imports it any more. `attendance` and the administration are not there yet (O-116).

A new frontend of its own needs: the folder `projects/<project>/src` with `main.ts`, `public-api.ts` and `app/`, its two `tsconfig` files, its entry in `angular.json` and its path in `tsconfig.json`, `src/app/frontends/<project>.ts` wired in `app.routes.ts` and `app.config.ts`, the commands in `package.json`, and `frontend.project` and `composes` in `modules.json`. `scripts/affected.mjs --check` names a missing target in `angular.json`, a missing `main.ts`, `public-api.ts` or `frontends/<project>.ts`, a frontend that `app.routes.ts` or `app.config.ts` does not take in, and a missing `composes`; a missing path in `tsconfig.json` fails the build. A frontend built alone (`npm run build:<project>`) is built by no check: the app that contains it is.

### Rules

1. **A dependency between modules is a decision.** If code needs a module that `modules.json` does not allow, the build fails. Allowing it means changing `modules.json` in the same pull request, where the review sees it. The graph has no cycles.
2. **The lower module never knows the upper one.** If the lower module needs something from above, it declares an interface (an extension point) and the upper module implements it. The lower module injects `Instance<TheInterface>` and works without an implementation.
3. **Inside a module** the convention of [technology.md](technology.md) applies: resources stay thin, services load and store, `…Rules` classes decide without database and framework, the outside world sits behind `…Api` or `…Transport` classes with a simulator.
4. **A new tile is a new module**: a package of its own, a frontend of its own (or a folder in the app while it is small), an entry in `modules.json` with its dependencies and its E2E specs.

Extension points that exist:

| Interface (declared in) | Implemented by | For |
|---|---|---|
| `core.auth.RequestGrant` | `attendance.event.EventRequestGrant` | Special permissions per event widen the rights of a request (RR-09) |
| `core.team.TeamListener` | `attendance.variant.StandardVariants`, `attendance.absence.AbsenceService` | New team gets its standard event variants (VAR-01); absences apply to the practices of a new team (ABS-04) |
| `core.season.SeasonCarryOver` | `attendance.lineup.SpecialLineupCarryOver` | Special line-ups move into the new season (LIN-11) |
| `core.season.SeasonListener` | `attendance.event.SeriesHorizon` | Series that still run move into the new current season (TER-22, E-161) |
| `notification.EventLookup` | `attendance.event.NotifiedEvents` | Title and start of an event for the subject of e-mails and pushes (BEN-10) |
| `attendance.event.Standings.Source` | `swissunihockey.league.LeagueStandings` | Ranks of the league table on a match day (AUF-34) and the opponents the team analysis can open (SUH-17) |
| `attendance.event.MatchDayTravel` | `driver.DriverTravel` | «Ich reise individuell an» with a response (ANM-13), automatic departure (TML-09) |
| `attendance.event.ResponseListener` | `achievement.AnswerMoments` | The secrets of the moment a person answers herself (ERR-31) |

Not separate, on purpose: there is one Maven module, one Angular workspace and one repository, and everything ships as one container. Contract, backend, frontend and tests of a feature change in one pull request; separate repositories or deployments would add versioning between them and no speed. The frontends are separate where it saves time, in lint, tests and development, and are built together, so the build shows that they fit. Loading them at run time from deployments of their own (module federation) stays possible: it needs the same cut, entries and slots (E-259). When a module must be deployed on its own, or the backend build passes five minutes, this is decided again. It passed them in December 2026 with 1081 tests; the answer was to run the tests side by side and to make the reset cheaper (E-257, [below](#how-the-backend-tests-run)), not to split the build.

### Extending the achievements

The module `achievement` is made to grow (ERR-72): what is added in one place shows everywhere else by itself.

- **A new achievement.** Backend: a constant of `Achievement` (who switches it, how often it is earned, its rarity, its stars) and the rule that earns it in the `…Rules` class it belongs to, with a unit test; `Evaluation` gives what the rules return. Without a rule it is in the catalogue as «Wird noch nicht vergeben» and a coach can give it by hand (ERR-23, ERR-73). Contract: the enum `AchievementId` in `openapi.yaml`, then `npm run api-types`. Frontend (`frontend/projects/achievements/src/app`): its texts in `catalogue-list.ts` and what it is evaluated from in `catalogue-evaluation.ts` (the build fails without). What only coaches or only players can earn says so with a flag of `Achievement` (`earnedBy` in the contract). Requirements: the catalogue in [19-achievements.md](requirements/19-achievements.md).
- **A new gadget.** Backend: a constant of `MascotItem` with its place and what gives it (a level, an achievement, a price). Contract: the enum `MascotItemId`. Frontend: its drawing in the file of its place (`mascot-skins.ts`, `mascot-wear.ts`, `mascot-hands.ts`, `mascot-stick.ts`, `mascot-friends.ts`, `mascot-moves.ts`, `mascot-shelf.ts`). `wardrobe.spec.ts` fails while a gadget of the contract has no drawing; the wardrobe, the shop and the overview of all gadgets list it by themselves.
- **A new challenge trophy.** An achievement of the kind `HOLDER` and its leaders in `FieldRules.leaders`. It stands on the shelf from that day as a plain cup; a drawing of its own goes into `TROPHIES` in `mascot-shelf.ts`.
- **A new way to move.** A name in `Fx` (`mascot-art.ts`) and its rule in `mascot-fx.css`, which the octopus and the shelf share; the list in `wardrobe.spec.ts` knows it.
- **A new place on the octopus** is the one change that goes through everything: `MascotSlot`, a column of `mascot` (migration), `MascotDto.Outfit`, `MascotRules.worn`, `PLACES` in `mascot-items.ts` and the template of the mascot.

## Tests

Every behaviour is tested at the lowest level that can show it. Lower levels answer in milliseconds and say exactly what broke; the E2E tests are for what only a browser can show.

| Level | What belongs here | Where | Speed |
|---|---|---|---|
| Unit, backend | Every domain rule, with its edge cases (`…RulesTest`) | `backend/src/test`, plain JUnit | milliseconds |
| REST, backend | Every endpoint: permissions with the forbidden case (403), validation, status codes, what is stored, the API contract | `backend/src/test`, `@QuarkusTest` | 0.6 s per test in one JVM, about 1 s each with four at once; 25–70 ms of it are the reset |
| Architecture, backend | Module boundaries, conventions, class size, groups of tests | `backend/src/test/…/architecture` | seconds |
| Unit, frontend | Logic in the browser: formatting, dates, stores, pure functions of components | next to the code in `frontend/src` and `frontend/projects/*/src`, `*.spec.ts`, Vitest | milliseconds |
| E2E | What only the browser shows: a journey over several screens or roles, the wiring of a page to the API, semantics and accessibility (axe), layout, behaviour of the browser (double click, themes, PWA) | `e2e/tests`, Playwright | 2–3 s per test |

Rules for E2E tests, in addition to [testability.md](testability.md):

- One E2E test per acceptance criterion **that needs the browser**. A rule, a permission or a validation is tested in the backend; the E2E test shows once that the page reports the result, not every case again.
- Tests run in any order and side by side (`fullyParallel`, E-258): every test resets the database itself and relies on nothing another test did.
- One accessibility check per page state in a test; checking the same state again finds nothing new.
- **Viewports.** Every test runs on `mobile`. A test also runs on `desktop` when it is tagged: `test('…', { tag: '@desktop' }, async …)`. Tag a test when it checks something the desktop layout does differently (navigation, tables and grids, drag and drop, elements that exist only at a breakpoint), when it asks for the viewport or is skipped on mobile, and one test per page that opens it with the accessibility check. The **full run** (every test on both viewports) happens in the CI after every merge to `develop` and `main`.
- Every spec belongs to a module: its name is in `e2e` of that module in `modules.json` (in several, if it crosses modules). For a frontend of its own the list has two parts: `own` are its specs, `integration` the specs of others that meet it inside the app through a slot. The own specs of a frontend lie in a folder of its name, `e2e/tests/<project>/`, all others in `e2e/tests/` (E-261). `scripts/affected.mjs --check` fails when a spec belongs to nobody or lies in the wrong folder.

### How the backend tests run

Every REST test starts from the same data, so it resets the database first. Two things keep that quick (E-257):

- **Several test JVMs side by side.** The test classes are cut into four groups (`…TestGroup` in the package `architecture` of the tests), and Surefire hands each group to a JVM of its own, four at the same time (`-Dtest.forks=2` or `1` for a small or busy machine). Quarkus starts once per group. `TestGroupsTest` fails when a test class belongs to no group or to two. Each JVM has a database of its own, `<database>_fork1`, `_fork2`, … next to the one of `STV_DB_URL`; `ForkDatabase` creates it before Quarkus starts and builds it again when the migrations changed. A test may therefore change anything in «its» database and in the app, but nothing outside: no fixed port, no file outside a `@TempDir`. With `-Dtest=…` the chosen classes run in one JVM.
- **A reset restores a copy.** The seed runs once per start of the app. After that `POST /api/test/reset` refills only the tables that were written since the last reset, from a copy in the schema `seed_snapshot` (`SeedSnapshot`). The E2E tests use the same endpoint. `SeedSnapshotTest` compares every table with a database seeded anew. A new table needs nothing; tables that refer to each other in a circle would (the reset says so).

The longest group decides how long the run takes. When one takes much longer than the others, move a package to another group.

## Commands

```bash
scripts/test-affected.sh           # while developing: only what the change can break
scripts/test-affected.sh --no-e2e  # backend and frontend only
scripts/test.sh                    # before handing over: everything, E2E fast run
scripts/test.sh --full             # everything, E2E on both viewports
scripts/e2e.sh tests/f04-responses.spec.ts   # E2E tests in parallel, on stacks of their own
scripts/e2e.sh --frontend achievements       # the E2E tests of one frontend: its own and its integration specs
cd backend && mvn test -Dtest=AbsencesTest,TeamsTest   # some backend test classes
cd backend && mvn quarkus:test     # reruns the backend tests a saved class touches
cd frontend && npm run test:watch  # reruns the unit tests of the app on save

cd frontend                        # one frontend: achievements, drivers or swissunihockey
npm run start:achievements         # alone on http://localhost:4201, /api from the backend on :8080
npm run lint:achievements
npm run test:achievements
npm run build:achievements         # alone, into dist/achievements
```

`scripts/test-affected.sh` asks git what changed, maps the files to modules and follows the dependencies: a change in the backend of `driver` runs the backend tests of `driver` and its E2E specs; a change in `core`, in the seed, in a migration or in a build file runs everything.

In the frontend it selects by Angular project (E-260):

| Changed | Lint and unit tests of | Build | E2E specs |
|---|---|---|---|
| A frontend of its own (`projects/<project>`) | that frontend | the app, which contains it | its `own` and `integration` |
| The app (`src/app/attendance`, `pages`, …) | the app | the app | the module and every module that imports it, and the specs of a frontend whose parts show on its pages (`integration` of `app` and `attendance`) |
| Shared code (`src/app/core`, `api`, `shared`, `shell`), the API contract, `angular.json`, styles | everything | the app | everything (the contract: none by itself) |

`scripts/e2e.sh` builds the app once and starts one backend with its own database per worker, so the tests run in parallel although each resets «its» database, and an app you are trying out by hand is left alone. It starts no more backends than the run has tests, warms each one up, and builds the frontend or the backend again only when their inputs changed (`--rebuild` forces it, `--no-build` reuses the last build unchecked).

Several runs of `scripts/e2e.sh` can go at the same time, e.g. one per frontend or one per worktree (E-261): every run claims a port range of its own for the whole machine (8180, 8190, …) and with it its databases (`stv_e2e_<port − 8180>`); runs of the same checkout share one build, the second waits for the first. On one machine a single run with several frontends (`--frontend drivers,swissunihockey`) is quicker than two runs side by side, because both share the same processor cores; runs side by side pay off on machines of their own, as in the CI.

## Fitness functions

Checks that fail the build when the architecture erodes. All of them run in `scripts/test.sh` and in the CI.

| Check | Fails when | Where |
|---|---|---|
| Module boundaries, backend | a class uses a module that `modules.json` does not allow; a package belongs to no module; the graph has a cycle | `ModulesTest` (ArchUnit, on the bytecode) |
| Module boundaries, frontend | a file imports from a module its module may not use; a frontend of its own is imported, loaded outside `frontends/<project>.ts`, or reaches into the app by another way than `@stv/…` | `frontend/eslint.config.js` (`no-restricted-imports`, `no-restricted-syntax`, generated from `modules.json`) |
| Conventions, backend | a `…Rules` class touches database, CDI or HTTP; a REST endpoint is not a `…Resource`; a resource uses the `EntityManager`; a service uses JAX-RS; HTTP clients outside `…Api`/`…Transport`; «now» not from the `BackendClock` | `ConventionsTest` (ArchUnit) |
| Class size, backend | a class has more than 400 lines, or a frozen class grew | `CodeSizeTest` |
| File size and complexity, frontend | a file has more than 500 lines of code or a function a complexity above 20, or a frozen file grew | `frontend/eslint.config.js` (`max-lines`, `complexity`) |
| Test groups, backend | a test class belongs to no group of `mvn test`, or its name does not end with `Test` | `TestGroupsTest` |
| Coverage, backend | less than 94 % of the lines or 83 % of the branches are covered (without test support) | `mvn verify -Pcoverage` (JaCoCo), `coverage.*.minimum` in `backend/pom.xml` |
| API contract | the backend differs from `docs/api/openapi.yaml` | `OpenApiContractTest`, `redocly lint` |
| Bundle size, frontend | the first load exceeds 1 MB | budgets in `frontend/angular.json` |
| Slots fit | a page does not pass what the slot names, or a component lacks an input or output of the slot; a frontend on its own no longer starts from what the app offers | `npx ng build` |
| Frontends complete | `modules.json` and `angular.json` name different frontends, or one lacks a target, `main.ts`, `public-api.ts`, `frontends/<project>.ts`, its place in `app.routes.ts` and `app.config.ts` or its `composes`; a spec lies in the wrong folder | `scripts/affected.mjs --check` |
| Specs assigned | an E2E spec belongs to no module | `scripts/affected.mjs --check` |
| Dialogs, frontend | a dialog is opened with `.showModal()` instead of `showModal(dialog, changes)` from `core/dialog.ts`, which renders the content first | `frontend/eslint.config.js` (`no-restricted-syntax`) |
| Types of the E2E tests | a test has a type error (Playwright itself only strips the types) | `scripts/e2e.sh` (`tsc --noEmit`, before the build) |

**Frozen lists.** The classes and files that were above a limit when it came are listed with their size at that time (`CodeSizeTest.FROZEN`, `FROZEN_MAX_LINES` and `FROZEN_COMPLEXITY` in the ESLint configuration). They may shrink, never grow, and no entry is added. Whoever has to add much to a frozen class first moves a responsibility out of it. The coverage minimum works the same way: raise it when the coverage rises, never lower it to get a change through.

## CI

`ci.yml` runs four jobs in parallel and one check that sums them up:

| Job | Runs | When |
|---|---|---|
| Changes | `scripts/affected.mjs`: which sides a pull request touches | always |
| Backend | API contract, `mvn verify -Pcoverage` | the pull request touches the backend or the contract; every push to `develop`, `main` |
| Frontend | lint and unit tests of every frontend, build of the app | the pull request touches the frontend or the contract; every push |
| E2E | `scripts/e2e.sh`. Pull request: fast run of the specs the change can break (`scripts/affected.mjs`: for a frontend of its own its `own` and `integration` specs), on one runner up to 12 specs, otherwise in three shards. Push: full run of every spec in three shards, a runner each | the pull request touches code; every push |
| Build und Tests | green if none of the above failed | always |

A pull request that changes only documents, skills or scripts of the pipeline runs no tests. The pipeline's merge check (`scripts/pipeline.sh mergebar`) accepts skipped jobs.
