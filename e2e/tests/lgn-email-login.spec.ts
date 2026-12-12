import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * LGN · Login with a code by e-mail (E-254). In test mode no e-mail leaves the app: `/anmelden` shows the code of
 * the recorded e-mail (LGN-11), `GET /api/test/login-mails` returns it.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';
const SARA = '20000000-0000-4000-8000-000000000008';
const ANNA = '20000000-0000-4000-8000-000000000005';

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test.describe('wrong code', () => {
  test.use({ expectedConsoleErrors: [/status of 422/] });

  test('LGN-02, LGN-03: code by e-mail, a wrong code is named at the field, the right one signs in', async ({ page }) => {
    await page.goto(`/anmelden?ziel=%2Fteams%2F${TEAM_1}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmelden');
    await checkAccessibility(page);

    await page.getByLabel('E-Mail-Adresse').fill(' Sara@Example.ch ');
    await page.getByRole('button', { name: 'Code senden' }).click();

    await expect(page.getByTestId('login-code-sent')).toHaveText(
      'Wir haben einen Code an Sara@Example.ch geschickt. Er gilt 10 Minuten.',
    );
    const code = (await page.getByTestId('login-test-code').textContent())?.trim() ?? '';
    expect(code).toMatch(/^\d{6}$/);
    await checkAccessibility(page);

    await page.getByLabel('Code aus der E-Mail').fill(code === '000000' ? '111111' : '000000');
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByText('Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an.')).toBeVisible();
    await expect(page.getByLabel('Code aus der E-Mail')).toHaveAttribute('aria-invalid', 'true');

    await page.getByLabel('Code aus der E-Mail').fill(code);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page).toHaveURL(`/teams/${TEAM_1}`);
  });
});

test('LGN-05: the link in the e-mail signs in and the code leaves the address bar', async ({ page }) => {
  expect((await page.request.post('/api/login/code', { data: { email: 'anna@example.ch' } })).status()).toBe(204);
  const mails = await (await page.request.get('/api/test/login-mails?email=anna@example.ch')).json();
  const link = new URL(mails[0].link);

  await page.goto(`${link.pathname}${link.search}&ziel=%2Fprofil`);

  await expect(page).toHaveURL('/profil');
  expect((await (await page.request.get('/api/me')).json()).id).toBe(ANNA);
});

test('LGN-04: an address nobody has gets the same answer, without an e-mail', async ({ page }) => {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill('niemand@example.ch');
  await page.getByRole('button', { name: 'Code senden' }).click();

  await expect(page.getByTestId('login-code-sent')).toBeVisible();
  await expect(page.getByTestId('login-test-code')).toHaveCount(0);
});

test('LGN-07: several people share the address, the second step asks who signs in', async ({ page }) => {
  await login(page, 'alex');
  const created = await page.request.post('/api/persons?allowDuplicate=true', {
    data: { firstName: 'Nora', lastName: 'Graf', email: 'lea@example.ch' },
  });
  expect(created.status()).toBe(201);
  const nora = (await created.json()).id;
  await page.request.post('/api/logout');

  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill('lea@example.ch');
  await page.getByRole('button', { name: 'Code senden' }).click();
  await page.getByRole('button', { name: 'Code einsetzen' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wer meldet sich an?');
  await expect(page.getByRole('list', { name: 'Wer meldet sich an?' }).getByRole('button')).toHaveText([
    'Lea Graf',
    'Nora Graf',
  ]);
  await checkAccessibility(page);
  await page.getByRole('button', { name: 'Nora Graf' }).click();

  await expect(page).toHaveURL('/');
  expect((await (await page.request.get('/api/me')).json()).id).toBe(nora);
});

test('LGN-10: coaches see who has never signed in, players do not', async ({ page }) => {
  await login(page, 'petra');
  await page.goto(`/teams/${TEAM_1}`);

  await expect(page.getByTestId('team-never-signed-in-count')).toHaveText('1 Person hat sich noch nie angemeldet.');
  await expect(page.getByTestId(`team-person-${SARA}`)).toContainText('Noch nie angemeldet');
  await expect(page.getByTestId(`team-person-${ANNA}`)).not.toContainText('Noch nie angemeldet');
  await checkAccessibility(page);

  await login(page, 'anna');
  await page.goto(`/teams/${TEAM_1}`);
  await expect(page.getByTestId(`team-person-${SARA}`)).toBeVisible();
  await expect(page.getByTestId(`team-person-${SARA}`)).not.toContainText('Noch nie angemeldet');
  await expect(page.getByTestId('team-never-signed-in-count')).toHaveCount(0);
});
