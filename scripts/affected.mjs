#!/usr/bin/env node
// Which tests does a change need? Reads modules.json (docs/architecture.md) and the changed files, and prints
// the plan. scripts/test-affected.sh runs it; the CI uses it to skip jobs a change cannot touch.
//
//   node scripts/affected.mjs                      # compared with origin/develop, plus uncommitted work
//   node scripts/affected.mjs --base HEAD          # uncommitted work only
//   node scripts/affected.mjs --files a.ts b.java  # these files instead of asking git
//   node scripts/affected.mjs --json               # the plan as JSON
//   node scripts/affected.mjs --check              # only checks that modules.json is complete
//   node scripts/affected.mjs --frontend drivers   # the E2E specs of one frontend of its own, one per line
//
// How a change spreads:
//   backend file of module M   → backend tests of M and of every module whose backend depends on M
//   file of the app (frontend/src/app) of module M
//                              → lint and unit tests of the app and of every frontend that depends on M, the build,
//                                E2E specs of M and of every module whose frontend depends on M
//   file of a frontend of its own (frontend/projects/<project>)
//                              → lint and unit tests of that frontend, the build of the app (the check that they fit),
//                                its own E2E specs and the ones that meet it inside the app («integration»)
//   E2E spec                   → that spec (e2e/tests, or e2e/tests/<project> for a frontend of its own, E-261)
//   seed and test endpoints, migrations, build files, modules.json, unknown files → everything
//   documents, skills, deployment → nothing
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = 'backend/src/';
const JAVA = /^backend\/src\/(main|test)\/java\/ch\/stvbero\/platform\/([^/]+)\//;
const FRONTEND_APP = 'frontend/src/app/';
const PROJECT = /^frontend\/projects\/([^/]+)\//;
/** The app in frontend/angular.json: the shell with every area that is no frontend of its own. */
const APP = 'frontend';
/** The spec that checks the test files themselves. */
const SELECTOR_CHECK = 'nb17-css-selectors';
/** Up to this many specs the E2E job of the CI runs on one runner instead of three. */
const FEW_SPECS = 12;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

const manifest = JSON.parse(readFileSync(join(ROOT, 'modules.json'), 'utf8')).modules;
const names = Object.keys(manifest);
/** The specs by name: «seed» is e2e/tests/seed.spec.ts, «drivers/f20-driver-list» lies in the folder of a frontend. */
const SPEC = /^e2e\/tests\/((?:[^/]+\/)?[^/]+)\.spec\.ts$/;
const specsOnDisk = readdirSync(join(ROOT, 'e2e/tests'), { recursive: true, encoding: 'utf8' })
  .map((file) => file.replace(/\\/g, '/'))
  .filter((file) => file.endsWith('.spec.ts'))
  .map((file) => file.replace(/\.spec\.ts$/, ''));

/** The frontends of their own, in the order of modules.json. */
const projects = names.map((name) => manifest[name].frontend?.project).filter(Boolean);
/** The E2E specs of a module: a plain list, or its own ones and those that meet its frontend inside the app. */
const specsOf = (name) => {
  const e2e = manifest[name].e2e ?? [];
  return Array.isArray(e2e) ? e2e : [...e2e.own, ...(e2e.integration ?? [])];
};
const ownSpecsOf = (name) => (Array.isArray(manifest[name].e2e) ? manifest[name].e2e : (manifest[name].e2e?.own ?? []));

// ---------------------------------------------------------------- modules.json is complete
function check() {
  const problems = [];
  const owned = new Set(names.flatMap(ownSpecsOf));
  const listed = new Set(names.flatMap(specsOf));
  for (const spec of specsOnDisk) {
    if (spec.split('/').length > 2) problems.push(`e2e/tests/${spec}.spec.ts lies too deep: a spec lies in e2e/tests/ or in e2e/tests/<project>/`);
    else if (!owned.has(spec)) problems.push(`e2e/tests/${spec}.spec.ts belongs to no module: add it to "e2e" of its module in modules.json`);
  }
  for (const spec of listed) {
    if (!specsOnDisk.includes(spec)) problems.push(`modules.json lists the E2E spec «${spec}», which does not exist`);
  }
  // The folder says whose spec it is: e2e/tests/<project> holds the own specs of that frontend and nothing else
  for (const name of names) {
    const project = manifest[name].frontend?.project;
    for (const spec of ownSpecsOf(name)) {
      const folder = spec.includes('/') ? spec.split('/')[0] : undefined;
      if (folder !== project) {
        problems.push(
          project
            ? `e2e/tests/${spec}.spec.ts is a spec of the frontend «${project}»: it belongs in e2e/tests/${project}/`
            : `e2e/tests/${spec}.spec.ts belongs to «${name}», which is no frontend of its own: it belongs in e2e/tests/`,
        );
      }
    }
  }
  for (const name of names) {
    for (const side of ['backend', 'frontend']) {
      for (const dependency of manifest[name][side]?.dependsOn ?? []) {
        if (!manifest[dependency]) problems.push(`modules.json: ${name}.${side}.dependsOn names the unknown module «${dependency}»`);
      }
    }
    for (const path of manifest[name].frontend?.paths ?? []) {
      if (!existsSync(join(ROOT, FRONTEND_APP, path))) problems.push(`modules.json: ${name}.frontend.paths names «${path}», which does not exist`);
    }
    const pkg = manifest[name].backend?.package;
    if (pkg && !existsSync(join(ROOT, BACKEND, 'main/java/ch/stvbero/platform', pkg))) {
      problems.push(`modules.json: ${name}.backend.package names «${pkg}», which does not exist`);
    }
  }
  return [...problems, ...checkProjects()];
}

/** modules.json and frontend/angular.json name the same frontends, each complete and reached the same way. */
function checkProjects() {
  const problems = [];
  const workspace = JSON.parse(readFileSync(join(ROOT, 'frontend/angular.json'), 'utf8')).projects;
  const composed = names.flatMap((name) => manifest[name].frontend?.composes ?? []);
  for (const project of Object.keys(workspace)) {
    if (project !== APP && !projects.includes(project)) problems.push(`frontend/angular.json: the project «${project}» belongs to no module of modules.json (frontend.project)`);
  }
  for (const name of names) {
    const project = manifest[name].frontend?.project;
    if (!project) continue;
    for (const target of ['build', 'serve', 'lint', 'test']) {
      if (!workspace[project]?.architect?.[target]) problems.push(`frontend/angular.json: the project «${project}» has no target «${target}»`);
    }
    for (const file of [`frontend/projects/${project}/src/public-api.ts`, `frontend/projects/${project}/src/main.ts`, `${FRONTEND_APP}frontends/${project}.ts`]) {
      if (!existsSync(join(ROOT, file))) problems.push(`${file} is missing: every frontend of its own has it`);
    }
    if (!composed.includes(name)) problems.push(`modules.json: no frontend.composes names «${name}», so the app does not show it`);
    // Its pages and its slots reach the app only where its routes and its providers are taken in
    for (const file of [`${FRONTEND_APP}app.routes.ts`, `${FRONTEND_APP}app.config.ts`]) {
      if (!readFileSync(join(ROOT, file), 'utf8').includes(`'./frontends/${project}'`)) {
        problems.push(`${file} does not import ./frontends/${project}: the app does not show the frontend «${project}»`);
      }
    }
    for (const other of names) {
      if ((manifest[other].frontend?.dependsOn ?? []).includes(name)) problems.push(`modules.json: ${other}.frontend.dependsOn names «${name}», a frontend of its own: it can only be composed, through slots`);
    }
  }
  for (const name of composed) {
    if (!manifest[name]?.frontend?.project) problems.push(`modules.json: frontend.composes names «${name}», which is no frontend of its own`);
  }
  return problems;
}

// ---------------------------------------------------------------- changed files
function git(...parameters) {
  // quotePath: a name with an umlaut is printed as it is, not as "\303\274…" in quotes, which no rule below knows
  return execFileSync('git', ['-c', 'core.quotePath=false', ...parameters], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
}

function changedFiles() {
  if (flag('--files')) {
    return args.slice(args.indexOf('--files') + 1).filter((value) => !value.startsWith('--'));
  }
  let base = option('--base');
  if (!base) {
    base = ['origin/develop', 'origin/main'].find((ref) => {
      try {
        git('rev-parse', '--verify', '--quiet', ref);
        return true;
      } catch {
        return false;
      }
    });
    if (!base) throw new Error('Neither origin/develop nor origin/main is known here: pass --base <ref>');
  }
  let from = base;
  try {
    from = git('merge-base', base, 'HEAD')[0];
  } catch {
    // no common ancestor in a shallow clone: compare with the base itself
  }
  const committedAndLocal = git('diff', '--name-only', from);
  const untracked = git('ls-files', '--others', '--exclude-standard');
  return [...new Set([...committedAndLocal, ...untracked])].sort();
}

// ---------------------------------------------------------------- from files to modules
/** Everything whose `side` depends on one of the modules, the modules included. */
function withDependents(modules, side) {
  const result = new Set(modules);
  let grew = true;
  while (grew) {
    grew = false;
    for (const name of names) {
      if (!result.has(name) && (manifest[name][side]?.dependsOn ?? []).some((dependency) => result.has(dependency))) {
        result.add(name);
        grew = true;
      }
    }
  }
  return result;
}

function frontendModuleOf(pathInApp) {
  let best;
  for (const name of names) {
    for (const path of manifest[name].frontend?.paths ?? []) {
      const matches = pathInApp === path || pathInApp.startsWith(`${path}/`);
      if (matches && (!best || path.length > best.path.length)) best = { name, path };
    }
  }
  return best?.name;
}

function plan(files) {
  const backend = new Set(); // modules with a changed backend
  const frontend = new Set(); // modules with a change in the app (frontend/src/app)
  const alone = new Set(); // modules with a change in their own frontend (frontend/projects)
  const specs = new Set(); // changed spec files
  const reasons = []; // why everything runs
  let allBackend = false;
  let allFrontend = false;
  let allE2e = false;
  let contract = false;
  let architecture = false; // a changed architecture test, or a changed group of test classes (E-257)
  const ignored = [];

  for (const file of files) {
    const java = JAVA.exec(file);
    if (java) {
      const pkg = java[2];
      if (pkg === 'architecture') {
        // They run with every backend run; a change of one of them alone is a backend run as well
        architecture = true;
        continue;
      }
      const module = names.find((name) => manifest[name].backend?.package === pkg);
      if (!module) {
        allBackend = allE2e = true;
        reasons.push(`${file}: package «${pkg}» is no module of modules.json`);
      } else if (manifest[module].backend.affectsAll && java[1] === 'main') {
        allBackend = allE2e = true;
        reasons.push(`${file}: seed and test endpoints are used by every test`);
      } else {
        backend.add(module);
      }
    } else if (file.startsWith('backend/')) {
      if (file === 'backend/README.md') ignored.push(file);
      else {
        allBackend = allE2e = true;
        reasons.push(`${file}: build, configuration or migration of the backend`);
      }
    } else if (file.startsWith(FRONTEND_APP)) {
      const module = frontendModuleOf(file.slice(FRONTEND_APP.length));
      if (module) frontend.add(module);
      else {
        allFrontend = allE2e = true;
        reasons.push(`${file}: belongs to no module of modules.json`);
      }
    } else if (projects.includes(PROJECT.exec(file)?.[1])) {
      const project = PROJECT.exec(file)[1];
      alone.add(names.find((name) => manifest[name].frontend?.project === project));
    } else if (file.startsWith('frontend/')) {
      if (file === 'frontend/README.md' || file === 'frontend/.gitattributes') ignored.push(file);
      else {
        allFrontend = allE2e = true;
        reasons.push(`${file}: build, configuration or global styles of the frontend`);
      }
    } else if (SPEC.test(file)) {
      // A deleted or renamed spec is still in the diff: it has nothing left to run
      if (specsOnDisk.includes(SPEC.exec(file)[1])) {
        specs.add(SPEC.exec(file)[1]);
        specs.add(SELECTOR_CHECK); // it reads every spec file (docs/testability.md)
      }
    } else if (file.startsWith('e2e/plans/')) {
      ignored.push(file);
    } else if (file.startsWith('e2e/')) {
      allE2e = true;
      reasons.push(`${file}: shared by all E2E tests`);
    } else if (file === 'docs/api/openapi.yaml') {
      contract = true;
    } else if (file === 'modules.json' || file === 'scripts/affected.mjs') {
      allBackend = allFrontend = allE2e = true;
      reasons.push(`${file}: decides what is tested`);
    } else if (file === 'scripts/e2e.sh') {
      allE2e = true;
      reasons.push(`${file}: starts the E2E tests`);
    } else {
      // documents, skills, status page, deployment (checked by the job «Container image»), other scripts
      ignored.push(file);
    }
  }

  const affectedBackend = allBackend ? new Set(names.filter((name) => manifest[name].backend)) : withDependents(backend, 'backend');
  const affectedFrontend = allFrontend ? new Set(names.filter((name) => manifest[name].frontend)) : withDependents(frontend, 'frontend');
  // The contract concerns every module: its test runs with the backend, the types are built with the frontend
  const runBackend = allBackend || backend.size > 0 || contract || architecture;
  const everyFrontend = allFrontend || contract;
  const runFrontend = everyFrontend || frontend.size > 0 || alone.size > 0;
  // Which Angular projects are linted and tested. The build is always the one of the app: it contains all of them.
  const affectedProjects = [APP, ...projects].filter((project) => {
    if (everyFrontend) return true;
    if (project === APP) return frontend.size > 0;
    const module = names.find((name) => manifest[name].frontend?.project === project);
    return alone.has(module) || affectedFrontend.has(module);
  });
  // The specs of a module show its pages, and those sit on the backend of the modules its frontend depends on:
  // a change in the backend of `attendance` also runs the specs of `app`, whose pages show events
  const affectedModules = new Set([...withDependents(affectedBackend, 'frontend'), ...affectedFrontend, ...alone]);

  const e2e = new Set(specs);
  if (allE2e) {
    specsOnDisk.forEach((spec) => e2e.add(spec));
  } else {
    for (const name of affectedModules) {
      specsOf(name).forEach((spec) => e2e.add(spec));
    }
  }
  const everySpec = specsOnDisk.every((spec) => e2e.has(spec));
  const everyBackend = allBackend || names.filter((name) => manifest[name].backend).every((name) => affectedBackend.has(name));

  return {
    files: files.length,
    ignored: ignored.length,
    everything: reasons,
    changed: { backend: [...backend].sort(), frontend: [...new Set([...frontend, ...alone])].sort(), contract },
    backend: {
      run: runBackend,
      all: runBackend && everyBackend,
      modules: [...affectedBackend].sort(),
      // -Dtest= for Maven: the tests of the affected modules, the architecture tests and the API contract
      tests: runBackend && !everyBackend
        ? [
            ...[...affectedBackend].sort().map((name) => `ch/stvbero/platform/${manifest[name].backend.package}/**/*Test`),
            'ch/stvbero/platform/architecture/*Test',
            'OpenApiContractTest',
          ].join(',')
        : '',
    },
    frontend: {
      run: runFrontend,
      all: affectedProjects.length === projects.length + 1,
      projects: affectedProjects,
      modules: [...new Set([...affectedFrontend, ...alone])].sort(),
    },
    e2e: {
      run: e2e.size > 0,
      all: everySpec,
      specs: everySpec ? [] : [...e2e].sort().map((spec) => `tests/${spec}.spec.ts`),
      count: e2e.size,
      of: specsOnDisk.length,
    },
  };
}

// ---------------------------------------------------------------- output
const problems = check();
if (problems.length) {
  problems.forEach((problem) => console.error(problem));
  process.exit(2);
}
if (flag('--check')) {
  console.log(`modules.json: ${names.length} modules, ${projects.length} frontends of their own, ${specsOnDisk.length} E2E specs, all assigned.`);
  process.exit(0);
}
if (flag('--frontend')) {
  // scripts/e2e.sh --frontend <project>: its own specs and the ones of others that meet it inside the app
  const wanted = (option('--frontend') ?? '').split(',').filter(Boolean);
  const unknown = wanted.filter((project) => !projects.includes(project));
  if (!wanted.length || unknown.length) {
    console.error(`Unknown frontend «${unknown.join(', ')}». Frontends of their own: ${projects.join(', ')}`);
    process.exit(2);
  }
  const modules = names.filter((name) => wanted.includes(manifest[name].frontend?.project));
  const specs = flag('--own') ? modules.flatMap(ownSpecsOf) : modules.flatMap(specsOf);
  [...new Set(specs)].sort().forEach((spec) => console.log(`tests/${spec}.spec.ts`));
  process.exit(0);
}

const result = plan(changedFiles());

if (process.env.GITHUB_OUTPUT && flag('--github-output')) {
  // The E2E job of a pull request runs the affected specs only (E-261). Few specs: one runner, because every
  // runner builds the app for itself, which takes longer than a handful of specs.
  const few = !result.e2e.all && result.e2e.count <= FEW_SPECS;
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `backend=${result.backend.run}\nfrontend=${result.frontend.run}\ne2e=${result.e2e.run}\n` +
      `e2e_specs=${result.e2e.specs.join(' ')}\ne2e_shards=${JSON.stringify(few ? [1] : [1, 2, 3])}\n`,
  );
}

if (flag('--json')) {
  console.log(JSON.stringify(result, null, 2));
} else {
  const list = (values) => (values.length ? values.join(', ') : '–');
  console.log(`Changed files: ${result.files} (${result.ignored} without tests: documents, skills, deployment)`);
  console.log(`Changed modules: backend ${list(result.changed.backend)} · frontend ${list(result.changed.frontend)}${result.changed.contract ? ' · API contract' : ''}`);
  result.everything.slice(0, 5).forEach((reason) => console.log(`  everything, because ${reason}`));
  if (result.everything.length > 5) console.log(`  … and ${result.everything.length - 5} more`);
  console.log(`Backend:  ${result.backend.run ? (result.backend.all ? 'all tests' : (result.backend.modules.length ? `tests of ${list(result.backend.modules)}` : 'the architecture tests and the API contract')) : 'nothing'}`);
  console.log(`Frontend: ${result.frontend.run ? `lint and unit tests of ${result.frontend.all ? 'everything' : list(result.frontend.projects)}, build of the app` : 'nothing'}`);
  console.log(`E2E:      ${result.e2e.run ? (result.e2e.all ? `all ${result.e2e.of} specs` : `${result.e2e.count} of ${result.e2e.of} specs`) : 'nothing'}`);
}
