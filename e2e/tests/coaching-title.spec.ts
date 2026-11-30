import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * «Coaching: » in front of a practice (TER-37, E-198): for who plays and coaches, at a practice where she plays in no
 * team, only coaches. Seed from docs/test-data.md: Petra coaches Team 1 and plays in Team 2; event 01 (Tue 17.11.)
 * is for Team 1 + Team 2, event 02 (Thu 19.11.) for Team 1 only.
 */

const T01 = '40000000-0000-4000-8000-000000000001';
const T02 = '40000000-0000-4000-8000-000000000002';

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('TER-37: Petra coaches the practice of Team 1 and plays in the one of Team 1 + Team 2', async ({ page }) => {
  await login(page, 'petra');
  await page.goto('/termine');
  await expect(page.getByRole('listitem', { name: 'Coaching: Training Do 19.11. 19:00' })).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Training Di 17.11. 18:30' })).toBeVisible();

  // The same on the start page
  await page.goto('/');
  await expect(page.getByTestId(`start-practice-${T02}`)).toContainText('Coaching: Training');
  // The practice of both teams is answered and therefore not on the start page (E-202)
  await expect(page.getByTestId(`start-practice-${T01}`)).toHaveCount(0);
  await checkAccessibility(page);
});

test('TER-37: who only plays or only coaches gets no «Coaching: »', async ({ page }) => {
  // Anna plays in Team 1
  await login(page, 'anna');
  await page.goto('/termine');
  await expect(page.getByRole('listitem', { name: 'Training Do 19.11. 19:00' })).toBeVisible();

  // Marc only coaches (Team 2)
  await login(page, 'marc');
  await page.goto('/termine');
  await expect(page.getByRole('listitem', { name: 'Training Di 17.11. 18:30' })).toBeVisible();
  await expect(page.getByTestId(`event-card-${T01}`)).not.toContainText('Coaching');
  await expect(page.getByRole('listitem', { name: /^Coaching: / })).toHaveCount(0);
});
