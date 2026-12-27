import type { Page } from '@playwright/test';
import { checkAccessibility, expect, login, reset, test } from '../helpers';

/**
 * Switching the achievements off per team and per person (ERR-78, ERR-79), the «Teamfoto» (ERR-80) and the picture
 * of a person (ERR-81). The rules are tested in the backend; here: what only the browser shows. Test data set:
 * Petra coaches Team 1, in which Anna, Sara, Lea and four more play.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';
const ANNA = '20000000-0000-4000-8000-000000000005';
const LEA = '20000000-0000-4000-8000-000000000006';
const SARA = '20000000-0000-4000-8000-000000000008';
/** The groups of Team 1 (docs/test-data.md) */
const LINE_1 = '30000000-0000-4000-8000-000000000001';
const LINE_2 = '30000000-0000-4000-8000-000000000002';
const GOALIES = '30000000-0000-4000-8000-000000000003';

/** The club switches achievements on (ERR-01). */
async function switchOn(page: Page): Promise<void> {
  await login(page, 'alex');
  const response = await page.request.put('/api/achievements/settings/enabled', { data: { enabled: true } });
  expect(response.status()).toBe(204);
}

/** A photo as a phone takes it: wider than high, drawn in the browser, so that no file has to lie in the repository. */
async function photo(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1c7ed6';
    context.fillRect(0, 0, 640, 400);
    context.fillStyle = '#ffd43b';
    context.fillRect(220, 100, 200, 200);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  });
  return Buffer.from(data, 'base64');
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('ERR-78: a coach switches the achievements off for her whole team', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'petra');
  await page.goto('/errungenschaften/einstellungen');
  await expect(page.getByTestId(`settings-team-${TEAM_1}`)).toHaveAttribute('aria-checked', 'true');
  const team = page.getByLabel('Errungenschaften in diesem Team');
  await expect(team).toBeChecked();
  await team.uncheck();
  await expect(page.getByTestId('settings-team-enabled-hint')).toContainText('Dieses Team macht nicht mit');

  // Anna plays only in Team 1: no tile, and the page and her profile say why
  await login(page, 'anna');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('tile-errungenschaften')).toHaveCount(0);
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievements-off-reason')).toHaveText('Dein Team macht bei den Errungenschaften nicht mit.');
  await page.goto('/profil/errungenschaften');
  await expect(page.getByTestId('participation-switch')).toBeChecked();
  await expect(page.getByTestId('participation-teams')).toHaveText(/Team 1\s*macht nicht mit/);
  // No «Teamfoto» of a team that takes no part
  await page.goto(`/teams/${TEAM_1}`);
  await expect(page.getByTestId(`team-person-${SARA}`)).toBeVisible();
  await expect(page.getByTestId('team-photo-link')).toHaveCount(0);

  // Switched on again, the tile is back
  await login(page, 'petra');
  expect((await page.request.put(`/api/achievements/settings/teams/${TEAM_1}/enabled`, { data: { enabled: true } })).status()).toBe(204);
  await login(page, 'anna');
  await page.goto('/');
  await expect(page.getByTestId('tile-errungenschaften')).toBeVisible();
});

test('ERR-79: everybody switches the achievements off for herself', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  await page.goto('/profil');
  await expect(page.getByTestId('profile-achievements-state')).toHaveText('Du machst mit');
  await page.getByTestId('my-achievements-link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Errungenschaften');
  const mine = page.getByLabel('Ich mache mit');
  await expect(mine).toBeChecked();
  await expect(page.getByTestId('participation-teams')).toContainText('macht mit');
  await checkAccessibility(page);
  await mine.uncheck();
  await expect(page.getByTestId('participation-status')).toHaveText('Für dich ausgeschaltet.');

  // She sees nothing of them any more, and gets back from where it says so
  await page.getByRole('link', { name: 'Start' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('tile-errungenschaften')).toHaveCount(0);
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievements-off-reason')).toHaveText('Du hast die Errungenschaften für dich ausgeschaltet.');

  // The others see her initials instead of her mascot, and the coach that she takes no part
  await login(page, 'lea');
  await page.goto(`/teams/${TEAM_1}`);
  await expect(page.getByTestId(`team-mascot-${ANNA}`)).toHaveAttribute('data-picture', 'INITIALS');
  await expect(page.getByTestId(`team-mascot-${ANNA}`)).toHaveText('AM');
  await expect(page.getByTestId(`team-mascot-${SARA}`)).toHaveAttribute('data-picture', 'MASCOT');
  await login(page, 'petra');
  // The address the page had before still leads to it (ERR-82)
  await page.goto('/errungenschaften/von-hand');
  await expect(page).toHaveURL('/errungenschaften/team');
  await expect(page.getByTestId(`byhand-out-${ANNA}`)).toHaveText('Macht nicht mit');
  await expect(page.getByTestId(`byhand-give-${ANNA}`)).toHaveCount(0);
  await expect(page.getByTestId(`byhand-give-${SARA}`)).toBeVisible();

  // Back again
  await login(page, 'anna');
  await page.goto('/errungenschaften');
  await page.getByTestId('achievements-participation-link').click();
  await page.getByTestId('participation-switch').check();
  await expect(page.getByTestId('participation-status')).toHaveText('Du machst wieder mit.');
  await page.getByRole('link', { name: 'Start' }).first().click();
  await expect(page.getByTestId('tile-errungenschaften')).toBeVisible();
});

test('ERR-80: the mascots of a team play on the field of its «Teamfoto» and line up by groups', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  // The mascots move unless the device asks for less movement
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`/teams/${TEAM_1}`);
  await page.getByTestId('team-photo-link').click();
  await expect(page).toHaveURL(`/errungenschaften/teamfoto/${TEAM_1}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Teamfoto');
  const hall = page.getByRole('list', { name: 'Teamfoto Team 1' });
  await expect(hall).toBeVisible();
  // The coach and the seven players, each with her name
  await expect(page.getByTestId('teamphoto-count')).toHaveText('Team 1: 8 Oktis');
  await expect(hall.getByRole('listitem')).toHaveCount(8);
  await expect(hall).toContainText('Lea');
  await expect(hall).toContainText('Petra');

  // E-244: they play on a floorball field with a goal at each end; eight of them have two balls, and who is
  // nearest runs to a free ball and takes it
  await expect(page.getByTestId('teamphoto-goal-left')).toBeVisible();
  await expect(page.getByTestId('teamphoto-goal-right')).toBeVisible();
  await expect(page.getByTestId('teamphoto-ball-1')).toBeVisible();
  await expect(page.getByTestId('teamphoto-ball-2')).toHaveCount(0);
  await expect(page.getByTestId('teamphoto-ball-0')).toHaveAttribute('data-state', /held|pass|shot|net/);
  await expect(page.getByTestId('teamphoto-group-COACHES')).toHaveCount(0);

  // «Aufstellen» lines them up for the photo, group by group: the coaches, the lines, the goalies, who has no line
  const mode = page.getByTestId('teamphoto-mode');
  await expect(mode).toHaveText('Aufstellen');
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
  await mode.click();
  await expect(mode).toHaveText('Herumlaufen');
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('teamphoto-group-COACHES')).toHaveText('Coaches');
  await expect(page.getByTestId(`teamphoto-group-${LINE_1}`)).toHaveText('Linie 1');
  await expect(page.getByTestId(`teamphoto-group-${LINE_2}`)).toHaveText('Linie 2');
  await expect(page.getByTestId(`teamphoto-group-${GOALIES}`)).toHaveText('Goalies');
  await expect(page.getByTestId('teamphoto-group-NONE')).toHaveText('Ohne Linie');
  // The balls rest; a mascot says in which group it is
  await expect(page.getByTestId('teamphoto-ball-0')).toHaveCount(0);
  await expect(hall.getByRole('button', { name: 'Petra Keller, Coach' })).toBeVisible();
  await expect(hall.getByRole('button', { name: 'Kim Baumann', exact: true })).toBeVisible();
  // A tap lets a mascot do its animation; nothing else happens
  await hall.getByRole('button', { name: 'Lea Graf, Linie 1' }).click();
  await expect(page).toHaveURL(`/errungenschaften/teamfoto/${TEAM_1}`);
  await checkAccessibility(page);
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('teamphoto-ball-0')).toBeVisible();

  // Where less movement is asked for they stand lined up by groups, without balls, and there is nothing to switch
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.getByTestId('teamphoto-hall')).toBeVisible();
  await expect(page.getByTestId('teamphoto-mode')).toHaveCount(0);
  await expect(page.getByTestId(`teamphoto-group-${LINE_1}`)).toHaveText('Linie 1');
  await expect(page.getByTestId('teamphoto-ball-0')).toHaveCount(0);
  await page.getByRole('link', { name: 'Zum Team' }).click();
  await expect(page).toHaveURL(`/teams/${TEAM_1}`);

  // The way from «Meine Errungenschaften»
  await page.goto('/errungenschaften');
  await page.getByTestId('achievements-teamphoto-link').click();
  await expect(page).toHaveURL(`/errungenschaften/teamfoto/${TEAM_1}`);
  // Who switched off is not on it
  await login(page, 'sara');
  expect((await page.request.put('/api/achievements/participation', { data: { enabled: false } })).status()).toBe(200);
  await login(page, 'anna');
  await page.goto(`/errungenschaften/teamfoto/${TEAM_1}`);
  await expect(page.getByTestId('teamphoto-count')).toHaveText('Team 1: 7 Oktis');
  await expect(page.getByTestId(`teamphoto-member-${SARA}`)).toHaveCount(0);
  await expect(page.getByTestId(`teamphoto-member-${LEA}`)).toBeVisible();
});

test.describe('without a «Teamfoto»', () => {
  // The page asks for a photo there is none of
  test.use({ expectedConsoleErrors: [/404/] });

  test('ERR-80: a team that takes no part has no «Teamfoto»', async ({ page }) => {
    await switchOn(page);
    await login(page, 'petra');
    expect((await page.request.put(`/api/achievements/settings/teams/${TEAM_1}/enabled`, { data: { enabled: false } })).status()).toBe(204);
    await page.goto(`/errungenschaften/teamfoto/${TEAM_1}`);
    await expect(page.getByTestId('teamphoto-off')).toHaveText(
      'Für dieses Team gibt es kein Teamfoto: Die Errungenschaften sind ausgeschaltet.',
    );
    await expect(page.getByTestId('teamphoto-hall')).toHaveCount(0);
  });
});

test('ERR-81: everybody picks her picture: her mascot, a photo or her initials', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  await page.goto('/profil');
  // Her mascot unless she picks something else
  await expect(page.getByTestId('profile-picture')).toHaveAttribute('data-picture', 'MASCOT');
  await expect(page.getByTestId('profile-picture-state')).toHaveText('Okti');
  await page.getByTestId('my-picture-link').click();
  await expect(page).toHaveURL('/profil/bild');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mein Bild');
  await expect(page.getByRole('radio', { name: /^Okti/ })).toBeChecked();
  // A photo can only be picked once there is one
  await expect(page.getByTestId('picture-choice-PHOTO')).toBeDisabled();
  await checkAccessibility(page);

  // Her initials
  await page.getByRole('radio', { name: /^Initialen/ }).check();
  await expect(page.getByTestId('picture-status')).toHaveText('Gespeichert');
  await expect(page.getByTestId('picture-current').getByText('AM', { exact: true })).toBeVisible();

  // A photo of her own: uploading it picks it
  await page.getByTestId('picture-file').setInputFiles({ name: 'ich.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(page.getByTestId('picture-status')).toHaveText('Dein Bild ist hochgeladen.');
  await expect(page.getByTestId('picture-choice-PHOTO')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Bild löschen' })).toBeVisible();
  await checkAccessibility(page);
  // What the platform stored is a square of 256 pixels
  const stored = await page.evaluate(async (id) => {
    const response = await fetch(`/api/pictures/${id}/photo`);
    const image = await createImageBitmap(await response.blob());
    return [response.headers.get('content-type'), image.width, image.height];
  }, ANNA);
  expect(stored).toEqual(['image/jpeg', 256, 256]);

  // The others see it beside her name: on the page of the team
  await login(page, 'lea');
  await page.goto(`/teams/${TEAM_1}`);
  await expect(page.getByTestId(`team-mascot-${ANNA}`)).toHaveAttribute('data-picture', 'PHOTO');
  await expect(page.getByTestId(`team-mascot-${SARA}`)).toHaveAttribute('data-picture', 'MASCOT');

  // Deleting it gives her the mascot back
  await login(page, 'anna');
  await page.goto('/profil/bild');
  await page.getByTestId('picture-delete').click();
  await expect(page.getByTestId('picture-status')).toHaveText('Dein Bild ist gelöscht.');
  await expect(page.getByTestId('picture-choice-MASCOT')).toBeChecked();
  await expect(page.getByTestId('picture-choice-PHOTO')).toBeDisabled();
  await page.getByRole('link', { name: 'Zum Profil' }).click();
  await expect(page.getByTestId('profile-picture')).toHaveAttribute('data-picture', 'MASCOT');
});

test('ERR-81: a photo shows also while the club has achievements switched off', async ({ page }) => {
  await login(page, 'anna');
  await page.goto('/profil/bild');
  // Without achievements there is no mascot to pick: her initials
  await expect(page.getByTestId('picture-current').getByText('AM', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Initialen/ })).toBeChecked();
  await expect(page.getByTestId('picture-choice-MASCOT')).toHaveCount(0);
  await page.getByTestId('picture-file').setInputFiles({ name: 'ich.jpg', mimeType: 'image/jpeg', buffer: await photo(page) });
  await expect(page.getByTestId('picture-status')).toHaveText('Dein Bild ist hochgeladen.');
  await page.goto('/profil');
  await expect(page.getByTestId('profile-picture')).toHaveAttribute('data-picture', 'PHOTO');
  // No row for the achievements while the club does not use them
  await expect(page.getByTestId('my-achievements-link')).toHaveCount(0);

  // Once somebody has a photo everybody in a list has a picture, her initials if nothing else
  await login(page, 'lea');
  await page.goto(`/teams/${TEAM_1}`);
  await expect(page.getByTestId(`team-mascot-${ANNA}`)).toHaveAttribute('data-picture', 'PHOTO');
  await expect(page.getByTestId(`team-mascot-${SARA}`)).toHaveAttribute('data-picture', 'INITIALS');
});
