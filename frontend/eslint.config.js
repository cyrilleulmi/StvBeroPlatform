// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const manifest = require('../modules.json');

// --- Module boundaries ------------------------------------------------------
// Source of truth: ../modules.json (also used by the backend ArchUnit test and
// scripts/affected.mjs). Explained in docs/architecture.md, «Micro frontends».
//   src/app/<path>          code of the app, with relative imports
//   projects/<project>/src  a frontend of its own; it reaches the shared code as @stv/<path>/…
// Modules without a frontend (e.g. the test support of the backend) have nothing here.
const modules = Object.entries(manifest.modules).filter(([, module]) => module.frontend);
const pathsOf = (module) => module.frontend.paths ?? [];
const projects = modules.filter(([, module]) => module.frontend.project).map(([, module]) => module.frontend.project);

/** Import patterns (gitignore style, imports are relative) that point into a module's folders/files. */
const patternsOf = (module) =>
  pathsOf(module).flatMap((path) => {
    const base = path.replace(/\.ts$/, '');
    return path.endsWith('.ts') ? [`**/${base}`] : [`**/${base}/**`];
  });

const inTheApp = 'the app composes the frontends: it reaches one only in frontends/<project>.ts, with import(\'@stv/<project>\')';

// The app: a module imports only from the modules it may use, and nobody imports a frontend of its own.
// Folders first: a file that is named itself belongs to its module, also inside the folder of another one.
const boundaryBlocks = modules
  .flatMap(([name, module]) => pathsOf(module).map((path) => ({ name, module, path })))
  .sort((a, b) => Number(a.path.endsWith('.ts')) - Number(b.path.endsWith('.ts')))
  .map(({ name, module, path }) => ({
    files: [path.endsWith('.ts') ? `src/app/${path}` : `src/app/${path}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...modules
              .filter(([other, otherModule]) => {
                const allowed = [...module.frontend.dependsOn, ...(module.frontend.composes ?? [])];
                return other !== name && pathsOf(otherModule).length > 0 && !allowed.includes(other);
              })
              .map(([other, otherModule]) => ({
                group: patternsOf(otherModule),
                message:
                  `Module boundary: «${name}» (${pathsOf(module).join(', ')}) must not import from ` +
                  `«${other}» (${pathsOf(otherModule).join(', ')}). Allowed: ` +
                  `${module.frontend.dependsOn.join(', ') || 'nothing'}. See docs/architecture.md.`,
              })),
            { regex: '^@stv/|(^|/)projects/', message: `Frontend boundary: ${inTheApp}. See docs/architecture.md.` },
          ],
        },
      ],
    },
  }));

// A frontend of its own: only its own files and the shared code of the modules it may use.
const projectBlocks = modules
  .filter(([, module]) => module.frontend.project)
  .flatMap(([name, module]) => {
    // `shell` is the frame of the app, not something to build with
    const shared = module.frontend.dependsOn
      .flatMap((other) => pathsOf(manifest.modules[other]))
      .filter((path) => path !== 'shell');
    const block = (files, allowed) => ({
      files,
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                // Also a way back out behind an allowed alias: @stv/core/../pages/…
                regex: `^@stv/(?!(${allowed.join('|')})/)|^@stv/.*/\\.\\.(/|$)`,
                message: `Frontend boundary: «${name}» may use ${allowed.map((path) => `@stv/${path}/…`).join(', ')} and its own files. See docs/architecture.md.`,
              },
              {
                regex: '^\\..*/src/',
                message: 'Frontend boundary: a relative import stays inside the frontend; shared code is reached as @stv/…. See docs/architecture.md.',
              },
            ],
          },
        ],
      },
    });
    const root = `projects/${module.frontend.project}/src`;
    return [block([`${root}/**/*.ts`], shared), block([`${root}/main.ts`], ['frontends'])];
  });

const dialogs = {
  selector: "CallExpression[callee.property.name='showModal']",
  message:
    'Open dialogs with showModal(dialog, changes) from core/dialog.ts: it renders the content first, ' +
    'so that no field is still empty when the dialog shows.',
};
/** `import()` of a frontend; the rule above sees only `import … from`. */
const loadsFrontend = (which) => ({
  selector: `ImportExpression[source.value=/${which}/]`,
  message: `Frontend boundary: ${inTheApp}. See docs/architecture.md.`,
});
const ANY_FRONTEND = '^@stv\\u002F|projects\\u002F';
/** A relative `import()` that leaves the frontend it stands in: the rule for `import … from` does not see it. */
const leavesFrontend = {
  selector: 'ImportExpression[source.value=/^\\..*\\u002Fsrc\\u002F/]',
  message: 'Frontend boundary: a relative import() stays inside the frontend; shared code is reached as @stv/…. See docs/architecture.md.',
};

// --- Size limits --------------------------------------------------------------
const MAX_LINES = 500;
const MAX_COMPLEXITY = 20;
const maxLines = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

// FROZEN LIST: files that were already above the limits when the limits were introduced.
// Value = current size (max-lines rounded up to the next 10, complexity as is), so these files
// cannot grow. Entries may only be lowered or removed (never raised, never added);
// new files must respect the general limits above.
const FROZEN_MAX_LINES = {
  'src/app/attendance/event-form.ts': 650,
  'src/app/attendance/event-variants.ts': 630,
  'projects/drivers/src/app/driver-list.ts': 570,
  'projects/drivers/src/app/driver-plan.ts': 930,
  'src/app/pages/administration/membership-table.ts': 890,
  'src/app/pages/administration/team-wizard.ts': 530,
};
const FROZEN_COMPLEXITY = {
  'src/app/attendance/event-form.ts': 34,
  'src/app/attendance/event-variants.ts': 23,
};

/** The code of the app and of every frontend of its own. */
const CODE = ['src/app/**/*.ts', 'projects/*/src/**/*.ts'];

module.exports = defineConfig([
  // Generated from docs/api/openapi.yaml (npm run api-types)
  { ignores: ['src/app/api/schema.d.ts'] },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
    },
  },
  ...boundaryBlocks,
  ...projectBlocks,
  {
    files: CODE,
    rules: {
      'max-lines': maxLines(MAX_LINES),
      complexity: ['error', { max: MAX_COMPLEXITY }],
    },
  },
  // Dialogs open through core/dialog.ts, which renders their content first (see there); a frontend of its own is
  // loaded only by the file in frontends/ that wires it.
  {
    files: CODE,
    ignores: ['src/app/core/dialog.ts', '**/*.spec.ts'],
    rules: { 'no-restricted-syntax': ['error', dialogs, loadsFrontend(ANY_FRONTEND), leavesFrontend] },
  },
  ...projects.map((project) => ({
    files: [`src/app/frontends/${project}.ts`],
    rules: { 'no-restricted-syntax': ['error', dialogs, loadsFrontend(`^@stv\\u002F(?!${project}$)|projects\\u002F`)] },
  })),
  // Exempt from max-lines: the central UI texts and spec files.
  {
    files: ['src/app/core/texts.ts', '**/*.spec.ts'],
    rules: { 'max-lines': 'off' },
  },
  ...Object.entries(FROZEN_MAX_LINES).map(([file, max]) => ({
    files: [file],
    rules: { 'max-lines': maxLines(max) },
  })),
  ...Object.entries(FROZEN_COMPLEXITY).map(([file, max]) => ({
    files: [file],
    rules: { complexity: ['error', { max }] },
  })),
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
]);
