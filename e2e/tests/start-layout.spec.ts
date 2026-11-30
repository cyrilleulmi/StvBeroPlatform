import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * E-204: on a phone the bell with the notifications is on the start page only, next to the greeting, and scrolls
 * away with the page; the tiles of a row are equally high; an event of the type OTHER shows on the start page from
 * the time it says (TER-38). Seed from docs/test-data.md; default "now": Mon 16.11.2026 06:00.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';

const PARTY = {
  type: 'OTHER',
  title: 'Chlausfest',
  start: '2026-12-05T18:00:00+01:00',
  end: '2026-12-05T22:00:00+01:00',
  teamIds: [TEAM_1],
  startPageDays: 14,
};

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('E-204: on a phone the bell is on the start page only, at the top right, and scrolls away', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await login(page, 'anna');
  await page.goto('/');
  const bell = page.getByRole('link', { name: 'Benachrichtigungen' });
  await expect(bell).toHaveCount(1);
  await expect(bell).toBeInViewport();
  await expect(bell).toHaveAttribute('href', '/benachrichtigungen');
  // At the right of the greeting, not over it
  const greeting = await page.getByRole('heading', { level: 1 }).boundingBox();
  const box = await bell.boundingBox();
  expect(box!.x).toBeGreaterThan(greeting!.x + greeting!.width - 1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await checkAccessibility(page);

  // Not sticky: further down the page it is gone
  await page.getByTestId('tile-teamanalyse').scrollIntoViewIfNeeded();
  await expect(bell).not.toBeInViewport();

  // It opens the notifications; no other page has a bell
  await page.goto('/');
  await bell.click();
  await expect(page).toHaveURL(/\/benachrichtigungen$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Benachrichtigungen' })).toBeVisible();
  await page.goto('/termine');
  await expect(page.getByRole('heading', { level: 1, name: 'Termine' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Benachrichtigungen' })).toHaveCount(0);
});

test('E-204: from 1024px the notifications are in the navigation on every page, the start page has no bell', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page, 'anna');
  await page.goto('/');
  await expect(page.getByTestId('start-bell')).toBeHidden();
  await expect(page.getByTestId('main-navigation').getByRole('link', { name: 'Benachrichtigungen' })).toBeVisible();
  await page.goto('/termine');
  await expect(page.getByTestId('main-navigation').getByRole('link', { name: 'Benachrichtigungen' })).toBeVisible();
});

test('E-204: the tiles of a row are equally high, also when a title runs over two lines', async ({ page }) => {
  // 320px: «swiss unihockey» does not fit on one line
  await page.setViewportSize({ width: 320, height: 800 });
  await login(page, 'anna');
  await page.goto('/');
  const height = async (id: string) => (await page.getByTestId(id).boundingBox())!.height;
  await expect(page.getByTestId('tile-teamanalyse')).toBeVisible();
  expect(await height('tile-anwesenheit')).toBe(await height('tile-fahrerliste'));
  expect(await height('tile-swissunihockey')).toBe(await height('tile-teamanalyse'));
});

test('TER-38: an «Anlass» shows on the start page from the time chosen in its form', async ({ page }) => {
  await login(page, 'petra');
  // A party on Sat 05.12., shown from two weeks before: from Sat 21.11.
  const response = await page.request.post('/api/events', { data: PARTY });
  expect(response.status()).toBe(201);
  const id = (await response.json()).id as string;

  await page.goto('/');
  await expect(page.getByTestId('start-events')).toBeVisible();
  await expect(page.getByTestId(`start-event-${id}`)).toHaveCount(0);
  // The «Teamessen» of 11.12. has no such choice: always
  await expect(page.getByTestId('start-events')).toContainText('Teamessen');

  // The form of the event has the choice; «Immer» brings it to the start page at once
  await page.goto(`/termine/${id}/bearbeiten`);
  const choice = page.getByLabel('Auf der Startseite anzeigen');
  await expect(choice).toHaveValue('14');
  await expect(choice.getByRole('option')).toHaveText([
    'Immer',
    'Ab 8 Wochen vorher',
    'Ab 4 Wochen vorher',
    'Ab 2 Wochen vorher',
    'Ab 1 Woche vorher',
  ]);
  await checkAccessibility(page);
  await choice.selectOption({ label: 'Immer' });
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page).toHaveURL(`/termine/${id}`);
  await page.goto('/');
  await expect(page.getByTestId(`start-event-${id}`)).toHaveAccessibleName('Chlausfest Sa 05.12. 18:00');

  // A practice has no such choice
  await page.goto('/termine/neu');
  await expect(page.getByLabel('Titel', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Auf der Startseite anzeigen')).toHaveCount(0);
});

test('TER-38: before its time the «Anlass» is not on the start page, from that day on it is', async ({ page }) => {
  await login(page, 'petra');
  const response = await page.request.post('/api/events', { data: PARTY });
  expect(response.status()).toBe(201);
  const id = (await response.json()).id as string;
  // Fri 20.11.: fifteen days before
  expect((await page.request.put('/api/test/clock', { data: { now: '2026-11-20T12:00:00+01:00' } })).status()).toBe(204);
  await login(page, 'anna');
  await page.goto('/');
  await expect(page.getByTestId('start-events')).toBeVisible();
  await expect(page.getByTestId(`start-event-${id}`)).toHaveCount(0);

  // Sat 21.11.: fourteen days before
  expect((await page.request.put('/api/test/clock', { data: { now: '2026-11-21T06:00:00+01:00' } })).status()).toBe(204);
  await page.reload();
  await expect(page.getByTestId(`start-event-${id}`)).toBeVisible();
});
