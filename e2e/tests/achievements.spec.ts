import type { APIRequestContext, Page } from '@playwright/test';
import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * Achievements (ERR, docs/requirements/19-achievements.md). The rules are tested in the backend; here: what only
 * the browser shows. After a reset achievements are switched off, default "now": Mon 16.11.2026 06:00.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';
const LEA = '20000000-0000-4000-8000-000000000006';
const SARA = '20000000-0000-4000-8000-000000000008';
/** Practice Tue 17.11. (Team 1 + 2) and match day Sun 22.11. 09:30–13:00 (Team 1). */
const E01 = '40000000-0000-4000-8000-000000000001';
const E04 = '40000000-0000-4000-8000-000000000004';

async function setClock(request: APIRequestContext, now: string): Promise<void> {
  const response = await request.put('/api/test/clock', { data: { now } });
  expect(response.status()).toBe(204);
}

/** The club switches achievements on (ERR-01): from today on things count. */
async function switchOn(page: Page): Promise<void> {
  await login(page, 'alex');
  const response = await page.request.put('/api/achievements/settings/enabled', { data: { enabled: true } });
  expect(response.status()).toBe(204);
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('ERR-01: off until an admin switches them on at the settings', { tag: '@desktop' }, async ({ page }) => {
  await login(page, 'anna');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('tile-errungenschaften')).toHaveCount(0);
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievements-off')).toHaveText('Die Errungenschaften sind in deinem Verein ausgeschaltet.');

  // The admin switches them on at the settings
  await login(page, 'alex');
  await page.goto('/errungenschaften/einstellungen');
  await expect(page.getByRole('heading', { level: 1, name: 'Errungenschaften einstellen' })).toBeVisible();
  const enabled = page.getByTestId('achievements-enabled');
  await expect(enabled).not.toBeChecked();
  await enabled.check();
  await expect(page.getByText('Errungenschaften eingeschaltet')).toBeVisible();
  await checkAccessibility(page);
});

test('ERR-50: everybody finds her series and her banners behind the tile', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  await page.goto('/');
  await page.getByTestId('tile-errungenschaften').click();
  await expect(page).toHaveURL('/errungenschaften');
  await expect(page.getByRole('heading', { level: 1, name: 'Meine Errungenschaften' })).toBeVisible();
  await expect(page.getByTestId('achievements-level-title')).toHaveText('Schnupperlehre');
  await expect(page.getByTestId('achievements-next')).toContainText('0 von 1 Woche bis Level 1');
  // Nothing earned yet; a secret banner does not say what it is
  await expect(page.getByTestId('achievement-WEEK_DONE')).toHaveAttribute('data-earned', 'false');
  await expect(page.getByTestId('achievement-NIGHT_OWL')).toContainText('???');
  // A player does not get to the settings
  await expect(page.getByTestId('achievements-settings-link')).toHaveCount(0);
  await checkAccessibility(page);
});

test('ERR-11 ERR-51: a week on time is a level, told by a banner at the edge', async ({ page, request }) => {
  await switchOn(page);
  await login(page, 'anna');
  // Anna has answered the rest of the week; the practice of Tuesday was still open
  const answered = await page.request.put(`/api/events/${E01}/responses/me`, { data: { status: 'ATTENDING' } });
  expect(answered.status()).toBe(200);

  await setClock(request, '2026-11-23T06:00:00+01:00');
  await page.goto('/');
  const banner = page.getByTestId('achievement-toast');
  await expect(banner).toBeVisible();
  // The page below stays usable while the banner shows
  await page.getByRole('link', { name: 'Termine' }).first().click();
  await expect(page).toHaveURL(/\/termine/);

  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievements-level-title')).toHaveText('Högeli-Setzerin');
  await expect(page.getByTestId('achievements-step-1')).toContainClass('now');
  const weekDone = page.getByTestId('achievement-WEEK_DONE');
  await expect(weekDone).toHaveAttribute('data-earned', 'true');
  await weekDone.click();
  const detail = page.getByTestId('achievement-detail');
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText('I’M DOING MY PART!');
  await expect(detail).toContainText('Alle Termine einer Woche vor der Antwortfrist beantwortet.');
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
});

test('ERR-02 ERR-03 ERR-35: coaches pick the look and the names of their team', async ({ page }) => {
  await switchOn(page);
  await login(page, 'petra');
  await page.goto('/errungenschaften');
  await page.getByTestId('achievements-settings-link').click();
  await expect(page).toHaveURL('/errungenschaften/einstellungen');
  // Petra coaches Team 1: it is picked
  await expect(page.getByTestId(`settings-team-${TEAM_1}`)).toHaveAttribute('aria-checked', 'true');

  await page.getByTestId('settings-look-TENTH_GOAL-1').click();
  await expect(page.getByTestId('settings-look-TENTH_GOAL-1')).toHaveAttribute('aria-checked', 'true');
  const name = page.getByTestId('settings-name-FIRST');
  await name.fill('Pole Position');
  await name.blur();
  await expect(page.getByTestId('settings-item-FIRST').getByRole('heading', { level: 3 })).toHaveText('Pole Position');
  await page.getByTestId('settings-enabled-DOUBLE').uncheck();
  await expect(page.getByTestId('settings-item-DOUBLE')).toContainText('Ausgeschaltet');
  // A beaten opponent gets a name of the team
  const opponent = page.getByLabel('Name für einen Sieg gegen UHC Musterdorf');
  await opponent.fill('Musterschülerin');
  await opponent.blur();
  // A «Löli» does not exist for a junior team
  await expect(page.getByTestId('settings-item-NO_SHOW')).toBeVisible();
  await page.getByTestId('settings-junior').check();
  await expect(page.getByTestId('settings-item-NO_SHOW')).toHaveCount(0);
  await page.getByTestId('settings-junior').uncheck();
  await expect(page.getByTestId('settings-item-NO_SHOW')).toBeVisible();
  // What belongs to the club is for admins
  await page.getByTestId('settings-club-ACTIVE').click();
  await expect(page.getByTestId('settings-enabled-WEEK_DONE')).toBeDisabled();

  // The players of the team see it
  await login(page, 'anna');
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievement-TENTH_GOAL')).toContainText('Kuuuchen');
  await expect(page.getByTestId('achievement-FIRST')).toContainText('Pole Position');
  await expect(page.getByTestId('achievement-DOUBLE')).toHaveCount(0);
});

test('ERR-40 ERR-44: the team votes its MVP after a match day and she is marked in the list', async ({ page, request }) => {
  await switchOn(page);
  await setClock(request, '2026-11-22T14:00:00+01:00');
  await login(page, 'anna');
  await page.goto(`/termine/${E04}`);
  const vote = page.getByTestId('match-day-vote');
  await expect(vote.getByRole('heading', { level: 2 })).toHaveText('Nach dem Spieltag');
  await vote.getByTestId(`vote-mvp-${LEA}`).click();
  await vote.getByTestId('vote-token-TOKEN_WALL').click();
  await vote.getByTestId(`vote-give-${SARA}`).click();
  await expect(vote.getByTestId('vote-tokens-given')).toHaveText('1 von 3 vergeben');
  await vote.getByTestId('vote-send').click();
  await expect(vote.getByTestId('vote-sent')).toContainText('Danke! Deine Stimme ist drin.');
  // Kim was not there
  await login(page, 'kim');
  await page.goto(`/termine/${E04}`);
  await expect(page.getByTestId('match-day-vote')).toContainText('Abstimmen können alle, die am Spieltag dabei waren.');

  await setClock(request, '2026-11-25T13:00:00+01:00');
  await login(page, 'anna');
  await page.goto(`/termine/${E04}`);
  await expect(page.getByTestId('vote-result')).toHaveText('MVP des Spieltags: Lea Graf');
  await expect(page.getByTestId(`overview-person-${LEA}`).getByTestId('overview-mvp')).toHaveText('MVP');
  await expect(page.getByTestId('overview-mvp')).toHaveCount(1);

  // Lea and Sara find it with their banners
  await login(page, 'lea');
  await page.goto(`/errungenschaften?team=${TEAM_1}`);
  await expect(page.getByTestId('achievement-MVP')).toHaveAttribute('data-earned', 'true');
  await login(page, 'sara');
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievement-TOKEN_WALL')).toHaveAttribute('data-earned', 'true');
});

test('ERR-32: eight taps on the octopus find a secret banner', async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievement-MASCOT')).toContainText('???');
  const octopus = page.getByRole('button', { name: 'Okti, das Maskottchen' });
  for (let i = 0; i < 8; i++) {
    await octopus.click();
  }
  await expect(page.getByTestId('achievement-toast')).toContainText('Geheimes Banner gefunden');
  await expect(page.getByTestId('achievement-MASCOT')).toContainText('Oktopus-Freundin');
});
