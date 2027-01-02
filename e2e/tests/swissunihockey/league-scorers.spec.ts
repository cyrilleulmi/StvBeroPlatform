import { checkAccessibility, expect, login, reset, test } from '../helpers';

/**
 * SUH-18 · The scorers of the whole group. Seed from docs/test-data.md: Team 1 is in «Gruppe 12», the simulator has
 * the report of every played match of the group. Anna plays in Team 1, Eva only in Team 2.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('SUH-18: from the table to the scorers of the own team and of the group', { tag: '@desktop' }, async ({ page }) => {
  await login(page, 'anna');
  await page.goto('/swissunihockey');
  await page.getByRole('link', { name: 'Skorerliste ansehen' }).click();
  await expect(page).toHaveURL(`/teams/${TEAM_1}/liga/skorer`);
  await expect(page).toHaveTitle(/Skorerliste/);
  await expect(page.getByRole('heading', { level: 1, name: 'Skorerliste' })).toBeVisible();

  const own = page.getByRole('table', { name: 'Unser Team' });
  await expect(own.getByRole('row')).toHaveCount(6);
  await expect(own.getByRole('row').nth(1)).toContainText('A. Muster');

  const group = page.getByRole('table', { name: 'Ganze Gruppe' });
  await expect(group.getByRole('row')).toHaveCount(21);
  const first = group.getByRole('row').nth(1);
  await expect(first).toContainText('R. Zeller');
  await expect(first).toContainText('UHC Musterdorf');
  // Rank, goals, assists, points; the name is the header of the row
  await expect(first.getByRole('cell')).toHaveText(['1', '16', '2', '18']);
  await expect(page.getByTestId('scorers-source')).toContainText('23 von 24 Spielen');
  await expect(page.getByTestId('scorers-incomplete')).toHaveCount(0);
  await checkAccessibility(page);
  // Nothing scrolls sideways at 375px
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByTestId('scorers-all').click();
  await expect(page.getByTestId('scorers-all')).toHaveCount(0);
  expect(await group.getByRole('row').count()).toBeGreaterThan(21);
});

test('SUH-18, RR-07: only who may see the team', async ({ page }) => {
  await login(page, 'eva');
  await page.goto(`/teams/${TEAM_1}/liga/skorer`);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByTestId('scorers-group')).toHaveCount(0);
});
