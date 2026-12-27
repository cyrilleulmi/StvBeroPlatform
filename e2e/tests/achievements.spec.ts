import type { APIRequestContext, Page } from '@playwright/test';
import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * Achievements (ERR, docs/requirements/19-achievements.md). The rules are tested in the backend; here: what only
 * the browser shows. After a reset achievements are switched off, default "now": Mon 16.11.2026 06:00.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';
const ANNA = '20000000-0000-4000-8000-000000000005';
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

test('ERR-01: a club that switched them off sees nothing until an admin switches them on again', { tag: '@desktop' }, async ({ page }) => {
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
});

test('ERR-53: the settings with everything there is are accessible', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await page.goto('/errungenschaften/einstellungen');
  await expect(page.getByTestId('achievements-enabled')).toBeChecked();
  await expect(page.getByTestId('settings-item-NO_SHOW')).toBeVisible();
  // Checked with what belongs to the club: the same cards as for a team, but a third of them, so the check is quick
  await page.getByTestId('settings-club-ACTIVE').click();
  await expect(page.getByTestId('settings-item-WEEK_DONE')).toBeVisible();
  await expect(page.getByTestId('settings-item-NO_SHOW')).toHaveCount(0);
  await checkAccessibility(page);
  // The levels with their mascots are drawn once they are opened. Their pieces are checked where players meet them
  // (the row of levels, the wardrobe): with all of them open at once the check takes too long.
  await page.getByTestId('settings-levels').click();
  await expect(page.getByText('Herrscherin über Raum, Zeit und Kalender / Herrscher über Raum, Zeit und Kalender')).toBeVisible();
});

test('ERR-68: coaches and admins see every design and gadget on one page', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'petra');
  await page.goto('/errungenschaften/einstellungen');
  await page.getByTestId('gadgets-all').click();
  await expect(page).toHaveURL('/errungenschaften/gadgets');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alle Designs und Gadgets');
  // The mascots of the 19 levels and the 313 gadgets, each with how it is got, nothing secret
  await expect(page.getByTestId('gallery-count')).toHaveText('332 Bilder');
  await expect(page.getByTestId('gallery-level-18')).toContainText('Herrscherin über Raum, Zeit und Kalender');
  await expect(page.getByTestId('gadget-CROWN')).toContainText('Serie: Level 18');
  await expect(page.getByTestId('gadget-MVP_STAR')).toContainText('Solange man «MVP» ist');
  await expect(page.getByTestId('gadget-TAXI_SIGN')).toContainText('Für «');
  await expect(page.getByTestId('gadget-OAK')).toContainText('Für alle');
  // ERR-69 to ERR-71: the parts of the stick, the fishy friends and the animations have sections of their own
  await expect(page.getByTestId('gadget-CLASSIC_BLADE')).toContainText('Für alle');
  await expect(page.getByTestId('gadget-SPACE_WHALE')).toContainText('Serie: Level 18');
  await expect(page.getByTestId('gallery-ANIMATION').getByRole('button', { name: 'Okti, das Maskottchen' })).toHaveCount(18);

  // A jump puts the focus on the heading of the section
  await page.getByTestId('gallery-jump-HAT').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Hüte' })).toBeFocused();

  // Only what the shop sells: no level, no gadget of an achievement
  await page.getByTestId('gallery-from-SHOP').click();
  await expect(page.getByTestId('gallery-LEVELS')).toHaveCount(0);
  await expect(page.getByTestId('gadget-CROWN')).toHaveCount(0);
  await expect(page.getByTestId('gadget-LAVA_BOARD')).toContainText(/^Lava-Lounge\s*Shop: \d+ Punkte$/);
  // Checked with what the series gives, the mascots of the levels among it: with everything shown the check takes too long
  await page.getByTestId('gallery-from-LEVEL').click();
  await expect(page.getByTestId('gallery-count')).toHaveText('68 Bilder');
  await checkAccessibility(page);

  // Not for players: the secret levels stay secret
  await login(page, 'anna');
  await page.goto('/errungenschaften/gadgets');
  await expect(page.getByRole('alert')).toHaveText('Diese Übersicht ist für Coaches und Admins.');
  await expect(page.getByTestId('gallery-count')).toHaveCount(0);
});

test('ERR-77: admins see which achievement gives which gadget and how it is evaluated', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  // No page links to it (E-245): the settings lead to the gallery only
  await page.goto('/errungenschaften/einstellungen');
  await expect(page.getByTestId('gadgets-all')).toBeVisible();
  await expect(page.getByTestId('rewards-link')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Was gibt welches Gadget|Errungenschaften und ihre Gadgets/ })).toHaveCount(0);
  await page.goto('/errungenschaften/belohnungen');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Errungenschaften und ihre Gadgets');
  await expect(page.getByTestId('rewards-count')).toHaveText('77 Errungenschaften geben 168 Gadgets und 12 Wanderpokale, 17 besiegte Gegner haben ein eigenes Banner');

  // An achievement with its banner, its gadgets and what it is evaluated from
  const scorer = page.getByTestId('reward-TOP_SCORER');
  await expect(scorer.getByRole('heading', { level: 3 })).toHaveText('Torfabrik');
  await expect(scorer.getByTestId('reward-banner-TOP_SCORER')).toBeVisible();
  await expect(scorer.getByTestId('reward-gadget-GOLDEN_BLADE')).toContainText(/Goldene Schaufel\s*Schaufel/);
  await expect(scorer.getByTestId('reward-gadget-SLAPSHOT')).toContainText(/Slapshot\s*Animation/);
  // E-240: a challenge trophy shows as it stands on the shelf; what is none has none
  await expect(scorer.getByTestId('reward-trophy-TOP_SCORER')).toContainText(/Wanderpokal\s*Regal, solange man ihn hat/);
  await expect(page.getByTestId('reward-trophy-TOKEN_ARMS')).toBeVisible();
  await expect(page.getByTestId('reward-trophy-PRACTICES')).toHaveCount(0);
  // E-241: «Krakenarm» gives the goalie helmet too
  await expect(page.getByTestId('reward-TOKEN_ARMS').getByTestId('reward-gadget-GOALIE_HELMET')).toContainText(/Goalihelm\s*Hut/);
  await expect(page.getByTestId('reward-evaluated-TOP_SCORER')).toContainText('Aus dem Spielbericht von swiss unihockey');
  await expect(page.getByTestId('reward-evaluated-RESCUE')).toContainText('Coaches geben es von Hand.');
  // The design of a title belongs to its achievement; what the shop, the series or everybody has is not here
  await expect(page.getByTestId('reward-MVP').getByTestId('reward-gadget-MVP_STAR')).toContainText('nur solange man den Titel hat');
  for (const other of ['WALNUT', 'CROWN', 'CORAL']) {
    await expect(page.getByTestId(`reward-gadget-${other}`)).toHaveCount(0);
  }
  // Nothing is secret here
  await expect(page.getByTestId('reward-SANTA').getByRole('heading', { level: 3 })).toHaveText('Samichlaus');

  // ERR-30: coaching has a category of its own, and each of its achievements says who can earn it
  await page.getByTestId('rewards-jump-coaching').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Coachen' })).toBeFocused();
  await expect(page.getByTestId('rewards-coaching').getByRole('heading', { level: 3 })).toHaveText([
    'Hüetli ufgstellt',
    'Plan uufgange',
    'Chefin vom Dienst / Chef vom Dienst',
  ]);
  await expect(page.getByTestId('reward-role-COACH_WINS')).toHaveText('Nur für Coaches');
  await expect(page.getByTestId('reward-role-LEAD')).toHaveText('Nur für Spielerinnen und Spieler');
  // ERR-61: every star gives a gadget of its own, each bigger than the one before
  await expect(page.getByTestId('reward-gadget-CONE_HAT_1')).toContainText(/Hüetli ★\s*Hut, 1\. Stern/);
  await expect(page.getByTestId('reward-gadget-HOBBY_HORSE_5')).toContainText(/Steckenpferd ★★★★★\s*Freund, 5\. Stern/);
  await expect(page.getByTestId('reward-gadget-CAR_FISH_3')).toContainText(/Autofisch ★★★\s*Freund, 3\. Stern/);
  // ERR-28: «Not great, not terrible» counts the draws, with five stars and a dosimeter for each
  const draws = page.getByTestId('reward-DRAWS');
  await expect(draws.getByRole('heading', { level: 3 })).toHaveText('Not great, not terrible');
  await expect(draws).toContainText('★ 1 · ★★ 2 · ★★★ 4 · ★★★★ 7 · ★★★★★ 10 Unentschieden');
  await expect(draws.getByRole('listitem')).toHaveText([/Dosimeter ★\s*Hand, 1\. Stern/, /Dosimeter ★★\s*Hand, 2\. Stern/, /Dosimeter ★★★\s*Hand, 3\. Stern/, /Dosimeter ★★★★\s*Hand, 4\. Stern/, /Dosimeter ★★★★★\s*Hand, 5\. Stern/]);
  await expect(page.getByTestId('reward-evaluated-DRAWS')).toContainText('Aus dem Resultat des Spiels');
  // ERR-35: a beaten opponent of this season gives a gadget for the first win and another one for the second
  await expect(page.getByTestId('reward-gadget-SUN_MASK')).toContainText(/Sonnenmaske\s*Gesicht, 1\. Sieg gegen Wild Goose/);
  await expect(page.getByTestId('reward-gadget-RED_CLOAK')).toContainText(/Roter Mantel\s*Hals, 2\. Sieg gegen Wild Goose/);
  // Each of them has a row and a banner of its own after «Gegner besiegt», which keeps the gadget of any opponent
  await expect(page.getByTestId('reward-BEATEN').getByRole('listitem')).toHaveCount(1);
  const goose = page.getByTestId('reward-BEATEN-SUN_MASK');
  await expect(goose.getByRole('heading', { level: 3 })).toHaveText('Wild Goose besiegt');
  await expect(goose.getByTestId('reward-opponent-BEATEN-SUN_MASK')).toHaveText('Gegner: Wild Goose');
  await expect(goose).toContainText('Ein Spiel der Saison 2026/27 gegen Wild Goose gewonnen. Der zweite Sieg der Saison gibt ein weiteres Gadget.');
  await expect(goose.getByRole('listitem')).toHaveText([/Sonnenmaske/, /Roter Mantel/]);
  // UH Appenzell II gives two for the first win, the recipe for the hand and the cheese as a friend, and a hat for the second
  await expect(page.getByTestId('reward-BEATEN-SECRET_RECIPE').getByRole('listitem')).toHaveText([/Geheimrezept\s*Hand, 1\. Sieg/, /Appenzeller\s*Freund, 1\. Sieg/, /Sennenhut\s*Hut, 2\. Sieg/]);
  await expect(page.getByTestId('reward-gadget-COW_FISH')).toContainText(/Kuhfisch\s*Freund, 1\. Sieg gegen Unihockey Ruswil/);
  // «Tag der offenen Tür» is gone (E-222)
  await expect(page.getByTestId('reward-OPEN_DOOR')).toHaveCount(0);
  await expect(page.getByTestId('reward-evaluated-LEAD')).toContainText('Aus der Sonderberechtigung für das Training');
  // Checked with the head of the page and two groups, the one with the challenge trophies among them: the page
  // draws every banner, gadget and trophy, with all of them the check takes too long
  await checkAccessibility(page, 'rewards-count', 'rewards-tokens', 'rewards-coaching');
});

test('ERR-30 ERR-77: coaches see what coaches earn, players what players earn, and the rewards are for admins only', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'petra');
  // Petra coaches Team 1 and sees what coaches earn, Anna plays in it and sees what players earn
  await page.goto('/errungenschaften');
  await expect(page.getByRole('heading', { level: 2, name: 'Coachen' })).toBeVisible();
  await expect(page.getByText('Hüetli ufgstellt')).toBeVisible();
  await expect(page.getByText('Chefin vom Dienst')).toHaveCount(0);
  // Not for coaches
  await page.goto('/errungenschaften/belohnungen');
  await expect(page.getByRole('alert')).toHaveText('Diese Übersicht ist für Admins.');
  await expect(page.getByTestId('rewards-count')).toHaveCount(0);
  await login(page, 'anna');
  await page.goto('/errungenschaften');
  await expect(page.getByText('Chefin vom Dienst')).toBeVisible();
  await expect(page.getByText('Hüetli ufgstellt')).toHaveCount(0);

  // Not for players
  await page.goto('/errungenschaften/belohnungen');
  await expect(page.getByRole('alert')).toHaveText('Diese Übersicht ist für Admins.');
  await expect(page.getByTestId('rewards-count')).toHaveCount(0);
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
  // It says what comes with it: points, or the gadgets of the new level
  await expect(page.getByTestId('achievement-toast-gain')).toBeVisible();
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
  // ERR-36, ERR-61: what it gives
  await expect(detail.getByTestId('achievement-points')).toHaveText('+10 Punkte');
  await expect(detail.getByTestId('achievement-gadget')).toContainText('Helm der Pflicht');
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
  // ERR-04: a «Löli» is for the coaches to judge, in a junior team as well
  await expect(page.getByTestId('settings-enabled-NO_SHOW')).not.toBeChecked();
  await page.getByTestId('settings-junior').check();
  await expect(page.getByTestId('settings-look-TENTH_GOAL-1')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('settings-enabled-NO_SHOW').check();
  await expect(page.getByTestId('settings-item-NO_SHOW')).toContainText('Eingeschaltet');
  await expect(page.getByTestId('settings-points-NO_SHOW')).toHaveText('−20 Punkte');
  await page.getByTestId('settings-junior').uncheck();
  await expect(page.getByTestId('settings-enabled-NO_SHOW')).toBeChecked();
  // ERR-53: every gadget of the mascot with what gives it
  await expect(page.getByTestId('settings-gadgets').getByRole('heading', { level: 2 })).toHaveText('Gadgets für Okti: 313');
  await expect(page.getByTestId('gadgets-all')).toHaveText('Alle Designs und Gadgets ansehen');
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

test('ERR-35: a beaten opponent is a banner with its name, and the second win of the season gives another gadget', async ({ page }) => {
  await switchOn(page);
  const win = async (subject: string) => {
    await login(page, 'petra');
    const given = await page.request.post(`/api/achievements/by-hand/teams/${TEAM_1}`, { data: { personId: ANNA, achievement: 'BEATEN', subject } });
    expect(given.status()).toBe(200);
    await login(page, 'anna');
    await page.goto('/errungenschaften');
  };
  const detail = page.getByTestId('achievement-detail');

  // The first win against an opponent that is set up for this season: its banner, its first gadget, what comes next
  await win('Wild Goose');
  const goose = page.getByTestId('achievement-BEATEN:2026:Wild Goose');
  await expect(goose).toContainText('Wild Goose besiegt');
  await goose.click();
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText('Wild Goose besiegt');
  await expect(detail.getByTestId('achievement-season')).toHaveText('Saison 2026/27');
  await expect(detail.getByTestId('achievement-points')).toHaveText('+25 Punkte');
  await expect(detail.getByTestId('achievement-gadget')).toContainText('Sonnenmaske');
  await expect(detail.getByTestId('achievement-gadget-next')).toHaveText('Der 2. Sieg der Saison gegen dieses Team gibt: Roter Mantel');
  await checkAccessibility(page, 'achievement-detail');
  await page.keyboard.press('Escape');

  // The second win of the season: another gadget, not the same again
  await win('Wild Goose');
  await expect(goose).toContainText('×2');
  await goose.click();
  await expect(detail.getByTestId('achievement-gadget')).toContainText('Roter Mantel und Sonnenmaske');
  await expect(detail.getByTestId('achievement-gadget-next')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // An opponent nobody set up: points, and a banner with its name, not «Gegner besiegt»
  await win('UHC Musterdorf');
  const other = page.getByTestId('achievement-BEATEN:2026:UHC Musterdorf');
  await expect(other).toContainText('UHC Musterdorf besiegt');
  await other.click();
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText('UHC Musterdorf besiegt');
  await expect(detail.getByTestId('achievement-points')).toHaveText('+25 Punkte');
  await expect(detail.getByTestId('achievement-gadget-next')).toHaveCount(0);
  await expect(page.getByText('Gegner besiegt', { exact: true })).toHaveCount(0);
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
  // ERR-40: it closes once everybody who was there has voted, 90 minutes after the match day at the latest
  await expect(vote.getByTestId('vote-sent')).toContainText('bis alle abgestimmt haben, längstens bis');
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

test('ERR-60 ERR-63: everybody dresses her mascot in the gadgets she has', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  await page.goto('/errungenschaften');
  // The seed lets her be the first to answer once: a few points from the start
  await expect(page.getByTestId('achievements-points')).toHaveText(/^\d+ Punkte$/);
  await page.getByTestId('achievements-mascot-link').click();
  await expect(page).toHaveURL('/errungenschaften/maskottchen');
  await expect(page.getByRole('heading', { level: 1, name: 'Okti einkleiden' })).toBeVisible();
  // Without a choice the mascot wears what belongs to the level: the seedling of level 0
  const seedling = page.getByTestId('mascot-item-SEEDLING');
  await expect(seedling).toHaveAttribute('data-worn', 'true');
  await expect(page.getByTestId('mascot-info')).toContainText('Okti trägt, was zu deinem Level gehört.');
  // A level she never reached keeps its gadget secret; the shop wants points she does not have
  await expect(page.getByTestId('mascot-item-TOP_HAT')).toContainText('???');
  await page.getByTestId('mascot-item-COWBOY_HAT').click();
  await expect(page.getByTestId('mascot-missing')).toHaveText(/^Kostet 90 Punkte\. Dir fehlen noch \d+ Punkte\.$/);
  await expect(page.getByTestId('mascot-buy')).toHaveCount(0);
  await checkAccessibility(page);

  await page.getByTestId('mascot-item-none').click();
  await expect(seedling).toHaveAttribute('data-worn', 'false');
  await expect(page.getByTestId('mascot-item-none')).toHaveAttribute('aria-pressed', 'true');
  // It is saved at once
  await page.reload();
  await expect(seedling).toHaveAttribute('data-worn', 'false');

  // ERR-69: Okti always holds a stick; its parts are only ever changed, and she picks the side
  await page.getByTestId('mascot-place-blade').click();
  await expect(page.getByTestId('mascot-item-CLASSIC_BLADE')).toHaveAttribute('data-worn', 'true');
  await expect(page.getByTestId('mascot-item-none')).toHaveCount(0);
  const left = page.getByTestId('mascot-stick-LEFT');
  await expect(left).toHaveAttribute('aria-checked', 'false');
  await left.click();
  await expect(left).toHaveAttribute('aria-checked', 'true');
  // ERR-70, ERR-71: a friend has to be got and is dear; an animation is there from the start
  await page.getByTestId('mascot-place-friend').click();
  await page.getByTestId('mascot-item-GUPPY').click();
  await expect(page.getByTestId('mascot-missing')).toHaveText(/^Kostet 300 Punkte\. Dir fehlen noch \d+ Punkte\.$/);
  await page.getByTestId('mascot-place-animation').click();
  await expect(page.getByTestId('mascot-item-WIGGLE')).toHaveAttribute('data-worn', 'true');
  await page.reload();
  await page.getByTestId('mascot-place-hand').click();
  await expect(left).toHaveAttribute('aria-checked', 'true');

  await page.getByTestId('mascot-place-hat').click();
  await page.getByTestId('mascot-reset').click();
  await expect(seedling).toHaveAttribute('data-worn', 'true');
});

test('ERR-36 ERR-62: achievements give points, and the shop sells gadgets for them', async ({ page, request }) => {
  await switchOn(page);
  // Lea is voted MVP of the match day and gets two «Level-up»: that makes her the MIP as well
  await setClock(request, '2026-11-22T14:00:00+01:00');
  for (const voter of ['anna', 'sara']) {
    await login(page, voter);
    const tokens = [{ personId: LEA, token: 'LEVEL_UP' }];
    const voted = await page.request.put(`/api/events/${E04}/vote`, { data: { mvp: LEA, tokens } });
    expect(voted.status()).toBe(200);
  }
  await setClock(request, '2026-11-25T13:00:00+01:00');

  await login(page, 'lea');
  await page.goto('/errungenschaften/maskottchen');
  // ERR-51: more than three at once are told as one banner
  await expect(page.getByTestId('achievement-toast')).toContainText(/\d+ neue Errungenschaften/);
  const balance = page.getByTestId('mascot-balance');
  await expect(balance).toHaveText('220');
  const cap = page.getByTestId('mascot-item-CAP');
  await expect(cap).toContainText('15 Punkte');
  await cap.click();
  await expect(page.getByTestId('mascot-info')).toContainText('Dächlikappe');
  await page.getByTestId('mascot-buy').click();
  // Bought and put on
  await expect(cap).toHaveAttribute('data-worn', 'true');
  await expect(balance).toHaveText('205');
  await expect(page.getByTestId('mascot-points')).toHaveText('220 gesammelt, 15 ausgegeben');
  await expect(page.getByTestId('mascot-group-mine').getByTestId('mascot-item-CAP')).toBeVisible();
  // The free hand holds what she has: the trophy of the MVP
  await page.getByTestId('mascot-place-hand').click();
  await page.getByTestId('mascot-item-TROPHY').click();
  await expect(page.getByTestId('mascot-item-TROPHY')).toHaveAttribute('data-worn', 'true');
  // ERR-71: the MVP also gave her an animation; another one costs most of what she has left
  await page.getByTestId('mascot-place-animation').click();
  await expect(page.getByTestId('mascot-group-mine').getByTestId('mascot-item-STAR_RAIN')).toBeVisible();
  const hop = page.getByTestId('mascot-item-HOP');
  await expect(hop).toContainText('200 Punkte');
  await hop.click();
  await page.getByTestId('mascot-buy').click();
  await expect(hop).toHaveAttribute('data-worn', 'true');
  await expect(balance).toHaveText('5');
  // ERR-66: while she is the MVP the mascot wears the star by itself; her colour waits
  await page.getByTestId('mascot-place-skin').click();
  await expect(page.getByTestId('mascot-forced')).toContainText('Du bist MVP: Okti trägt den MVP-Stern');
  await expect(page.getByTestId('mascot-item-MVP_STAR')).toHaveAttribute('data-worn', 'true');
  await expect(page.getByTestId('mascot-item-CORAL')).toBeDisabled();

  // The points stay what she earned
  await page.goto(`/errungenschaften?team=${TEAM_1}`);
  await expect(page.getByTestId('achievements-points')).toHaveText('220 Punkte');
  // The MVP hangs as a banner; it shows that she holds the title right now
  await expect(page.getByTestId('achievement-MVP')).toHaveAttribute('data-held', 'true');
  await expect(page.getByTestId('achievements-shelf').getByTestId('achievement-MVP')).toHaveCount(0);
});

test('ERR-64 ERR-65: the trophies stand on a shelf everybody arranges', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  await page.goto('/errungenschaften');
  const shelf = page.getByTestId('achievements-shelf');
  await expect(shelf.getByRole('heading', { level: 2 })).toContainText('Dein Regal');
  // What wanders stands here and no longer hangs with the banners; she never had any of it
  const scorer = shelf.getByTestId('achievement-TOP_SCORER');
  await expect(scorer).toHaveAttribute('data-held', 'false');
  // E-242: the plate says the name and the days she has had it in the season
  await expect(scorer).toContainText('Torfabrik');
  await expect(shelf.getByTestId('shelf-days-TOP_SCORER')).toHaveText('0 Tage');
  await expect(page.getByTestId('achievement-TOP_SCORER')).toHaveCount(1);
  // The plain oak brings nothing to its ends
  await expect(shelf.getByTestId('shelf-deco-left')).toHaveCount(0);
  // ERR-72: a line says how many stand with her, and every trophy has its name plate
  await expect(page.getByTestId('shelf-count')).toContainText(/0 von \d+ stehen gerade bei dir\./);
  await expect(shelf.getByTestId('achievement-ASSISTS')).toContainText('Zuckerpass');
  await checkAccessibility(page);
  // A tap says what it is
  await scorer.click();
  await expect(page.getByTestId('achievement-detail')).toContainText('Die meisten Tore des Teams in der laufenden Saison.');
  await page.keyboard.press('Escape');

  await page.getByTestId('achievements-shelf-link').click();
  await expect(page).toHaveURL('/errungenschaften/maskottchen?platz=board');
  await expect(page.getByTestId('mascot-place-board')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('mascot-item-OAK')).toHaveAttribute('data-worn', 'true');
  // There is nothing to place at the ends any more (E-242): the shelf has one spot, its look
  await expect(page.getByTestId('mascot-place-decoLeft')).toHaveCount(0);
  // A look of the shop is tried on; a dear one brings what stands at the ends
  await page.getByTestId('mascot-item-WALNUT').click();
  await expect(page.getByTestId('mascot-info')).toContainText('Nussbaum');
  await expect(page.getByTestId('shelf-preview').getByTestId('shelf-deco-left')).toHaveCount(0);
  await page.getByTestId('mascot-item-LAVA_BOARD').click();
  await expect(page.getByTestId('mascot-info')).toContainText('Lava-Lounge');
  await expect(page.getByTestId('shelf-preview').getByTestId('shelf-deco-left')).toBeVisible();
  await expect(page.getByTestId('shelf-preview').getByTestId('shelf-deco-right')).toBeVisible();
  await checkAccessibility(page);

  // Tried on is not bought: her shelf is still the plain oak
  await page.goto('/errungenschaften');
  await expect(page.getByTestId('achievements-shelf').getByTestId('achievement-TOP_SCORER')).toBeVisible();
  await expect(page.getByTestId('achievements-shelf').getByTestId('shelf-deco-left')).toHaveCount(0);
});

test('ERR-54: what is new is marked and has a bubble on the tile until she has looked at it', async ({ page, request }) => {
  await switchOn(page);
  await login(page, 'anna');
  const answered = await page.request.put(`/api/events/${E01}/responses/me`, { data: { status: 'ATTENDING' } });
  expect(answered.status()).toBe(200);
  await setClock(request, '2026-11-23T06:00:00+01:00');

  await page.goto('/');
  const bubble = page.getByTestId('tile-new');
  await expect(bubble).toHaveText(/^\d+ neu$/);
  await checkAccessibility(page);
  await page.getByTestId('tile-errungenschaften').click();
  const weekDone = page.getByTestId('achievement-WEEK_DONE');
  await expect(weekDone).toHaveAttribute('data-new', '');
  await expect(weekDone).toContainText('Neu');
  // What she has not earned is not new
  await expect(page.getByTestId('achievement-SEASON_90')).not.toHaveAttribute('data-new');
  await checkAccessibility(page);

  // She has looked: the bubble is gone at once, and the next visit marks nothing
  await page.getByRole('link', { name: 'Start' }).first().click();
  await expect(page.getByTestId('tile-errungenschaften')).toBeVisible();
  await expect(bubble).toHaveCount(0);
  await page.goto('/errungenschaften');
  await expect(weekDone).toHaveAttribute('data-earned', 'true');
  await expect(weekDone).not.toHaveAttribute('data-new');
});

test('ERR-55 ERR-67: everybody sees the mascots, coaches also the achievements of a person', { tag: '@desktop' }, async ({ page }) => {
  await switchOn(page);
  // A player sees the mascot of her team mates in the team and in the response list, and nothing to open
  await login(page, 'anna');
  await page.goto(`/teams/${TEAM_1}`);
  await expect(page.getByTestId(`team-mascot-${LEA}`)).toBeVisible();
  await expect(page.getByTestId(`team-achievements-${LEA}`)).toHaveCount(0);
  await page.goto(`/termine/${E04}`);
  await expect(page.getByTestId(`overview-person-${LEA}`).getByTestId('overview-mascot')).toBeVisible();

  // A coach opens the achievements of a player from her mascot
  await login(page, 'petra');
  await page.goto(`/teams/${TEAM_1}`);
  await page.getByRole('link', { name: 'Errungenschaften von Lea Graf ansehen' }).click();
  await expect(page).toHaveURL(`/errungenschaften/person/${LEA}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Errungenschaften von Lea Graf');
  await expect(page.getByTestId('achievements-level-title')).toBeVisible();
  // To look at, not to change, and without what is hers alone
  await expect(page.getByTestId('achievements-mascot-link')).toHaveCount(0);
  await expect(page.getByTestId('achievements-shelf-link')).toHaveCount(0);
  await expect(page.getByText('Neu', { exact: true })).toHaveCount(0);
  await checkAccessibility(page);
  await page.getByTestId('achievements-own-link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meine Errungenschaften');
});

test('ERR-86: a coach gives points to a member or the whole team and takes some, and the banner tells her', async ({ page }) => {
  await switchOn(page);
  await login(page, 'anna');
  const before = (await (await page.request.get('/api/achievements/me')).json()).points as number;

  await login(page, 'petra');
  await page.goto('/errungenschaften/team');
  const card = page.getByTestId('byhand-points');
  await expect(card.getByRole('heading', { level: 2 })).toHaveText('Punkte schenken oder abziehen');
  // To Anna alone, with a note
  await page.getByTestId('byhand-points-who').selectOption(ANNA);
  await page.getByTestId('byhand-points-amount').fill('20');
  await page.getByTestId('byhand-points-note').fill('Material versorgt');
  await page.getByTestId('byhand-points-give').click();
  await expect(page.getByTestId('byhand-points-done')).toHaveText('20 Punkte geschenkt');
  await expect(page.getByTestId(`byhand-points-${ANNA}`)).toHaveText(`${before + 20} Punkte`);
  // From the whole team
  await page.getByTestId('byhand-points-who').selectOption('');
  await page.getByTestId('byhand-points-amount').fill('5');
  await page.getByTestId('byhand-points-take').click();
  await expect(page.getByTestId('byhand-points-done')).toHaveText('5 Punkte dem Team abgezogen');
  await expect(page.getByTestId(`byhand-points-${ANNA}`)).toHaveText(`${before + 15} Punkte`);
  await page.getByTestId(`byhand-gifts-${ANNA}`).click();
  await expect(page.getByTestId(`byhand-member-${ANNA}`).getByRole('listitem').filter({ hasText: '+20 Punkte' })).toContainText(
    '«Material versorgt»',
  );
  // Without a number nothing is sent
  await page.getByTestId('byhand-points-give').click();
  await expect(page.getByTestId(`byhand-points-${ANNA}`)).toHaveText(`${before + 15} Punkte`);

  // Anna is told by the banner
  await login(page, 'anna');
  await page.goto('/');
  const banner = page.getByTestId('achievement-toast');
  await expect(banner).toContainText('Punkte vom Coach');
  await expect(banner).toContainText('«Material versorgt»');
  await expect(page.getByTestId('achievement-toast-gain').first()).toHaveText('+20 Punkte');
});

test('ERR-73 to ERR-76, ERR-82 to ERR-85: a coach sees her team, gives, removes and resets by hand and excuses a missed week', { tag: '@desktop' }, async ({ page, request }) => {
  await switchOn(page);
  // Anna answers on time for a week and reaches level 1, then a week with a missed deadline costs it
  await login(page, 'anna');
  const answered = await page.request.put(`/api/events/${E01}/responses/me`, { data: { status: 'ATTENDING' } });
  expect(answered.status()).toBe(200);
  await setClock(request, '2026-11-23T06:00:00+01:00');
  expect((await (await page.request.get('/api/achievements/me')).json()).series.level).toBe(1);
  await setClock(request, '2026-11-30T06:00:00+01:00');
  expect((await (await page.request.get('/api/achievements/me')).json()).series.level).toBe(0);

  await login(page, 'petra');
  await page.goto('/errungenschaften/einstellungen');
  await page.getByTestId('by-hand-link').click();
  await expect(page).toHaveURL('/errungenschaften/team');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Team-Übersicht');
  const anna = page.getByTestId(`byhand-member-${ANNA}`);
  await expect(anna).toBeVisible();

  // ERR-73: a token at any time, with a note
  await page.getByTestId(`byhand-achievement-${ANNA}`).selectOption('TOKEN_FIGHT');
  await page.getByTestId(`byhand-note-${ANNA}`).fill('Hat bis zum Schluss gekämpft');
  await page.getByTestId(`byhand-give-${ANNA}`).click();
  await expect(anna.getByRole('status')).toHaveText('Gegeben');
  await page.getByTestId(`byhand-recent-${ANNA}`).click();
  // The token; the challenge trophy that came with it has no line of its own (ERR-46)
  const token = anna.getByRole('listitem').filter({ hasText: 'Kampfsau' });
  await expect(token).toContainText('von Hand');
  await expect(token).toContainText('«Hat bis zum Schluss gekämpft»');
  // ERR-82: the team sees what was earned lately, and the trophy of the token is with her (ERR-46)
  await expect(page.getByTestId('overview-feed').getByRole('listitem').first()).toContainText('Kampfsau');
  await expect(page.getByTestId('overview-feed').getByRole('listitem').first()).toContainText('von Hand');
  await expect(page.getByTestId('overview-trophy-TOKEN_FIGHT')).toContainText('1× diese Saison');
  await expect(page.getByTestId('overview-trophy-TOP_SCORER')).toContainText('Im Moment bei niemandem');
  // ERR-85: what everybody got in the last four weeks, with what it was and what came by hand
  const lately = page.getByTestId(`overview-lately-${ANNA}`);
  await expect(lately).toContainText('1× Kampfsau');
  await expect(lately).toContainText('davon 1 von Hand');
  await expect(page.getByTestId('overview-lately-usual')).toContainText('Üblich im Team:');
  await expect(page.getByTestId(`byhand-lately-${ANNA}`)).toContainText('in 4 Wochen');
  // What she works on: the practices that count towards the first star
  await expect(page.getByTestId(`overview-working-${ANNA}-PRACTICES`)).toContainText('von 10 Trainings bis zum nächsten Stern');

  // ERR-83: what is counted can be given too: the next star
  const pick = page.getByTestId(`byhand-achievement-${ANNA}`);
  await pick.selectOption('PRACTICES');
  await expect(page.getByTestId(`byhand-hints-${ANNA}`)).toContainText('Sie bekommt den nächsten Stern.');
  await expect(page.getByTestId(`byhand-remove-${ANNA}`)).toBeDisabled();
  await page.getByTestId(`byhand-give-${ANNA}`).click();
  await expect(anna.getByRole('status')).toHaveText('Gegeben');
  await expect(pick.getByRole('option', { name: /hat ★$/ })).toHaveCount(1);
  // ERR-84: removing asks once and takes the star away, resetting starts the count at zero
  await pick.selectOption('PRACTICES');
  await page.getByTestId(`byhand-remove-${ANNA}`).click();
  await expect(page.getByTestId(`byhand-remove-${ANNA}`)).toHaveText('Wirklich entfernen?');
  await page.getByTestId(`byhand-remove-${ANNA}`).click();
  await expect(anna.getByRole('status')).toHaveText('Entfernt');
  await expect(pick.getByRole('option', { name: /hat ★$/ })).toHaveCount(0);
  await page.getByTestId(`byhand-reset-${ANNA}`).click();
  await page.getByTestId(`byhand-reset-${ANNA}`).click();
  await expect(anna.getByRole('status')).toHaveText('Zurückgesetzt');
  await expect(page.getByTestId(`overview-working-${ANNA}-PRACTICES`)).toHaveCount(0);
  await expect(page.getByTestId(`byhand-reset-${ANNA}`)).toBeDisabled();

  // ERR-75: the missed week is excused, the level is back
  await expect(anna).toContainText('eine Antwortfrist verpasst: Level 1 vorher, Level 0 jetzt.');
  await page.getByTestId(`byhand-excuse-${ANNA}`).click();
  await expect(page.getByTestId(`byhand-excuse-${ANNA}`)).toHaveCount(0);
  await expect(anna).toContainText('Level 1');
  await checkAccessibility(page);

  // ERR-74: taking back asks once
  await token.getByRole('button', { name: 'Zurücknehmen' }).click();
  await token.getByRole('button', { name: 'Wirklich zurücknehmen?' }).click();
  await expect(anna.getByRole('listitem').filter({ hasText: 'Kampfsau' })).toHaveCount(0);
  await expect(lately).not.toContainText('Kampfsau');

  // Who has the fewest points comes first
  await page.getByTestId('byhand-sort-points').click();
  await expect(page.getByTestId('byhand-sort-points')).toHaveAttribute('aria-checked', 'true');

  // Anna has her level back; the page itself is not for players
  await login(page, 'anna');
  expect((await (await page.request.get('/api/achievements/me')).json()).series.level).toBe(1);
  await page.goto('/errungenschaften/team');
  await expect(page.getByRole('alert')).toHaveText('Diese Seite ist für Coaches und Admins.');
});
