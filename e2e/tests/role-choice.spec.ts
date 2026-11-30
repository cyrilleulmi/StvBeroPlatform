import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * ANM-33 (E-199): who plays and coaches in a practice says with «dabei» whether she comes as a player or as a coach;
 * a tap on the choice saves and closes the dialog, a tap on «Dabei» again asks again. BEN-23: coaches switch the push
 * for late cancellations of a practice on in their profile. Seed from docs/test-data.md: Petra coaches Team 1 and
 * plays in Team 2; event 01 (Tue 17.11.) is for Team 1 + Team 2, she is «dabei».
 */

const T01 = '40000000-0000-4000-8000-000000000001';

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('ANM-33: Petra chooses «Als Coach» and «Als Spielerin» with «Dabei»', async ({ page }) => {
  await login(page, 'petra');
  await page.goto('/termine');
  const card = page.getByTestId(`event-card-${T01}`);
  const attending = card.getByTestId('response-attending');
  const dialog = page.getByRole('dialog', { name: 'Wie bist du dabei?' });

  await attending.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Du bist in diesem Training Spielerin und Coach.');
  await checkAccessibility(page);

  // One tap: saved and closed, no confirmation
  await dialog.getByRole('button', { name: 'Als Coach' }).click();
  await expect(dialog).toBeHidden();
  await expect(card.getByTestId('response-role')).toHaveText('Du bist als Coach dabei.');
  await expect(card.getByRole('status')).toHaveText('Gespeichert: dabei als Coach.');

  // As a coach she is no longer among the players of the event
  await page.goto(`/termine/${T01}`);
  const overview = page.getByTestId(`overview-person-20000000-0000-4000-8000-000000000002`).first();
  await expect(overview.getByTestId('overview-role')).toHaveText('als Coach');

  // «Dabei» again asks again
  await page.goto('/termine');
  await attending.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Als Coach' })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Als Spielerin' }).click();
  await expect(dialog).toBeHidden();
  await expect(card.getByTestId('response-role')).toHaveText('Du bist als Spielerin dabei.');
});

test('ANM-33: who only plays saves «Dabei» with one tap', async ({ page }) => {
  await login(page, 'nina');
  await page.goto('/termine');
  await page.getByTestId(`event-card-${T01}`).getByTestId('response-attending').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId(`event-card-${T01}`).getByRole('status')).toHaveText('Gespeichert: dabei.');
});

test('BEN-23: coaches switch the push for late cancellations of a practice on', async ({ page }) => {
  await login(page, 'petra');
  await page.goto('/profil/benachrichtigungen');
  const practicePush = page.getByRole('switch', { name: 'Push bei kurzfristigen Abmeldungen vom Training' });
  await expect(practicePush).not.toBeChecked();
  await practicePush.click();
  await expect(page.getByRole('status')).toHaveText('Kurzfristige Abmeldungen vom Training kommen jetzt auch als Push.');
  await expect(practicePush).toBeChecked();
  await checkAccessibility(page);

  // Players have nothing to switch there
  await login(page, 'anna');
  await page.goto('/profil/benachrichtigungen');
  await expect(page.getByTestId('notification-settings')).toBeVisible();
  await expect(page.getByTestId('practice-push')).toHaveCount(0);
});
