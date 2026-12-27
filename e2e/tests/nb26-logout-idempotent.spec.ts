import type { Page } from '@playwright/test';
import { expect, login, reset, test } from './helpers';

/**
 * Follow-up fix #26 · Signing out is idempotent. Two (also simultaneous) `POST /api/logout`
 * with the same session cookie both answer with 204 and delete the cookie, never with 500.
 * `helpers.ts` checks the browser console after every test.
 */

/** Collects all responses of the page with status 5xx. */
function collectServerErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 500) errors.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
  });
  return errors;
}

/** Console errors of another tab (`helpers.ts` checks only `page`). */
function collectConsoleErrors(tab: Page, allowed: RegExp[] = []): string[] {
  const errors: string[] = [];
  tab.on('console', (m) => {
    if (m.type() === 'error' && !allowed.some((e) => e.test(m.text()))) errors.push(m.text());
  });
  tab.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/**
 * Call it before the tab loads. What it returns resolves once the tab has had no request on its way for half a
 * second: the page has asked for everything, also what its parts ask for a moment later.
 */
function watchRequests(tab: Page): () => Promise<void> {
  let open = 0;
  let last = Date.now();
  tab.on('request', () => {
    open++;
    last = Date.now();
  });
  const closed = () => {
    open = Math.max(0, open - 1);
    last = Date.now();
  };
  tab.on('requestfinished', closed);
  tab.on('requestfailed', closed);
  return () =>
    expect
      .poll(() => open === 0 && Date.now() - last >= 500, { message: 'The tab keeps loading', timeout: 20_000 })
      .toBe(true);
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('Follow-up fix #26 K2: double click on Abmelden in the profile leads to sign-in, without 5xx', async ({ page }) => {
  const errors = collectServerErrors(page);
  await login(page, 'anna');
  await page.goto('/profil');

  await page.getByRole('button', { name: 'Abmelden' }).dblclick();

  await expect(page).toHaveURL('/dev-login');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Follow-up fix #26 K2: signing out in two tabs at the same time leads both to sign-in, without 5xx', async ({ page, context }) => {
  await login(page, 'anna');
  const second = await context.newPage();
  const errors = [page, second].map(collectServerErrors);
  const secondConsole = collectConsoleErrors(second);
  const loaded = [page, second].map(watchRequests);
  await page.goto('/profil');
  await second.goto('/profil');
  // Both tabs have finished loading before the first one signs out. A tab that is still loading when the other ends
  // their session is answered with 401 and goes to the sign-in by itself (session interceptor), before its tap lands:
  // right, but not what this test is about.
  for (const tab of [page, second]) await expect(tab.getByRole('button', { name: 'Abmelden' })).toBeVisible();
  await Promise.all(loaded.map((quiet) => quiet()));

  await Promise.all([
    page.getByRole('button', { name: 'Abmelden' }).click(),
    second.getByRole('button', { name: 'Abmelden' }).click(),
  ]);

  await expect(page).toHaveURL('/dev-login');
  await expect(second).toHaveURL('/dev-login');
  expect(errors.flat()).toEqual([]);
  expect(secondConsole, 'Errors in the console of the second tab').toEqual([]);
  await second.close();
});

test.describe('while the page is still loading', () => {
  // Holds a request back right after the page loaded: without the service worker (docs/testability.md, E-262)
  test.use({ serviceWorkers: 'block' });

  test('E-262: a read that is still on its way when she taps Abmelden is given up, not answered with 401', async ({ page }) => {
    const isRead = (address: string) => new URL(address).pathname === '/api/me/absences';
    let release!: () => void;
    const released = new Promise<void>((r) => (release = r));
    await login(page, 'anna');
    await page.route(
      (url) => isRead(url.href),
      async (route) => {
        await released;
        // The page gave the request up meanwhile: there is nothing left to send
        await route.fallback().catch(() => undefined);
      },
    );
    const asked = page.waitForRequest((r) => isRead(r.url()));
    const givenUp = page.waitForEvent('requestfailed', { predicate: (r) => isRead(r.url()), timeout: 20_000 });
    await page.goto('/profil');
    await asked;

    const signedOut = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/logout');
    await page.getByRole('button', { name: 'Abmelden' }).click();
    // Given up before the server is asked to end the session, so it can never arrive after that
    await givenUp;
    expect((await signedOut).status()).toBe(204);
    release();

    await expect(page).toHaveURL('/dev-login');
    // `helpers.ts` fails the test if the console shows the 401 of a read that came too late
  });
});

test.describe('without current season', () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test('Follow-up fix #26 K2: double click on Abmelden in the «keine Saison» notice leads to sign-in, without 5xx', async ({ page, request }) => {
    expect((await request.delete('/api/test/current-season')).status()).toBe(204);
    const errors = collectServerErrors(page);
    await login(page, 'anna');
    await page.goto('/');
    await expect(page).toHaveURL('/keine-saison');

    await page.getByRole('button', { name: 'Abmelden' }).dblclick();

    await expect(page).toHaveURL('/dev-login');
    expect(errors).toEqual([]);
  });

  test('Follow-up fix #26 K2: signing out from the «keine Saison» notice in two tabs at the same time, without 5xx', async ({ page, context, request }) => {
    expect((await request.delete('/api/test/current-season')).status()).toBe(204);
    await login(page, 'anna');
    const second = await context.newPage();
    const errors = [page, second].map(collectServerErrors);
    const secondConsole = collectConsoleErrors(second, [/status of 409/]);
    await page.goto('/');
    await second.goto('/');
    await expect(page).toHaveURL('/keine-saison');
    await expect(second).toHaveURL('/keine-saison');

    await Promise.all([
      page.getByRole('button', { name: 'Abmelden' }).click(),
      second.getByRole('button', { name: 'Abmelden' }).click(),
    ]);

    await expect(page).toHaveURL('/dev-login');
    await expect(second).toHaveURL('/dev-login');
    expect(errors.flat()).toEqual([]);
    expect(secondConsole, 'Errors in the console of the second tab').toEqual([]);
    await second.close();
  });
});
