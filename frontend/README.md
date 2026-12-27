# Frontend

Angular (standalone components, signals). One workspace with the app and frontends of their own, composed at build time (micro frontends, E-259; explained in `docs/architecture.md`).

```bash
npm ci
npm start          # the whole app: http://localhost:4200, /api is proxied to the backend on :8080
npm run lint       # ESLint of everything: style, module boundaries, size limits
npm test           # all unit tests (Vitest via ng test), single run, for CI
npm run test:watch # unit tests of the app in watch mode
npm run build      # the whole deployable, into dist/frontend/browser
npm run api-types  # generate TypeScript types from docs/api/openapi.yaml (runs before start/build)
```

One frontend alone, for `achievements`, `drivers` and `swissunihockey`:

```bash
npm run start:achievements   # http://localhost:4201 (swissunihockey 4202, drivers 4203)
npm run lint:achievements
npm run test:achievements
npm run build:achievements   # into dist/achievements, never deployed
npx ng test achievements     # its unit tests in watch mode
```

The `start:…` commands do not generate the API types: after a change of the contract run `npm run api-types`.

## Folders by module

The modules are defined in `../modules.json`.

| Module | Folders / files | May import |
| --- | --- | --- |
| core | `src/app/core`, `api`, `shared`, `shell` | nothing |
| notification | `src/app/notifications` | core |
| attendance | `src/app/attendance` | core |
| statistics | `src/app/statistics` | core, attendance |
| app (composition) | `src/app/pages`, `frontends`, `frame.ts`, `app.ts`, `app.config.ts`, `app.routes.ts` | everything of the app; loads the frontends below |
| achievement | `projects/achievements` | core, as `@stv/…` |
| swissunihockey | `projects/swissunihockey` | core, as `@stv/…` |
| driver | `projects/drivers` | core, as `@stv/…` |

`src/app/shared` holds what several frontends need but is no foundation: the slots (`slot.ts`, `slots.ts`), the port to the achievements, the picture of a person.

## Import rule

ESLint enforces the boundaries (`no-restricted-imports`, generated from `modules.json` in `eslint.config.js`). In the app imports are relative: feature folders never import from `pages` or `shell`; `core`/`api`/`shared`/`shell` never import from a feature or from `pages`. Pages that combine several modules belong in `pages`.

A frontend in `projects/` uses its own files (relative) and `@stv/core/…`, `@stv/api/…`, `@stv/shared/…`. Nobody imports it: `src/app/frontends/<project>.ts` loads its `public-api.ts` with `import()`, everything else shows it through a slot.

ESLint also limits files to 500 lines (not `core/texts.ts`, not specs) and a complexity of 20. Files that were above the limits at the time are in the commented «frozen» list in `eslint.config.js`; entries may only be lowered or removed.

## Unit tests

Colocated `*.spec.ts` next to the code (Vitest, jsdom). Test builders that are not specs are named `*.testing.ts` and are excluded from the app build. New components, services and pure helpers get a spec file.

## Other

- Design tokens and themes: `src/styles.css` (docs/design-principles.md); selection in `src/app/core/theme.service.ts`
- UI texts: `src/app/core/texts.ts` (`TEXTS`; English keys, German values)
- Icons (Lucide style): `src/app/core/icon.ts`
- Test mode (`/dev-login`): only in the development build (`src/environments/environment.ts`, `environment.testMode`)

Start the whole app: `scripts/start.sh` in the repository root.
