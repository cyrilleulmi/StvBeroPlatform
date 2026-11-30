import type { Locator, Page } from '@playwright/test';
import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * Start page (F-13, changed by E-113 · TER-25, AUF-35, TER-26): one list sorted by date with the practices of the week
 * of the next practice, the next match day and pinned events; response buttons and counts on every card. Since E-202
 * only what the person has not answered yet: Nina (Team 1) has answered nothing, Anna everything but the
 * «Teamessen». Seed from docs/test-data.md: event 06 «Teamessen» (Fri 11.12., Teams 1 + 2 + 3) is pinned. Default
 * "now": Mon 16.11.2026 06:00.
 */

const T01 = '40000000-0000-4000-8000-000000000001';
const T02 = '40000000-0000-4000-8000-000000000002';
const T04 = '40000000-0000-4000-8000-000000000004';
const T05 = '40000000-0000-4000-8000-000000000005';
const T06 = '40000000-0000-4000-8000-000000000006';

/** The cards of the start page in display order. */
function cards(page: Page): Locator {
  return page.getByTestId('start-events').getByTestId(/^(start-practice-|start-pinned-|start-match-day-|next-match-day$)/);
}

function responseButton(area: Locator, choice: 'attending' | 'declined' | 'maybe'): Locator {
  return area.getByTestId('my-response').getByTestId(`response-${choice}`);
}

async function setClock(page: Page, now: string): Promise<void> {
  const response = await page.request.put('/api/test/clock', { data: { now } });
  expect(response.status()).toBe(204);
}

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test('TER-25 AUF-35 TER-26: this week\'s practices, the next match day and the pinned event in date order', { tag: '@desktop' }, async ({ page }) => {
  // Nina has answered none of them (E-202)
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Di 17.11. 18:30');
  await expect(cards(page).nth(1)).toHaveAccessibleName('Training Do 19.11. 19:00');
  await expect(cards(page).nth(2)).toHaveAccessibleName('Spieltag So 22.11. 09:30');
  await expect(cards(page).nth(3)).toHaveAccessibleName('Teamessen Fr 11.12. 19:00');
  await expect(page.getByTestId(`start-practice-${T01}`).getByRole('link')).toHaveAttribute('href', `/termine/${T01}`);
  await expect(page.getByTestId(`start-practice-${T02}`)).toContainText('19:00–20:30');

  // The week above the first practice; the next practice and the next match day are filled (E-105)
  await expect(page.getByTestId('start-week')).toHaveText('Diese Woche');
  await expect(page.getByTestId('start-week')).toHaveAttribute('data-week', 'current');
  await expect(page.getByTestId(`start-practice-${T01}`)).toHaveAttribute('data-filled', 'true');
  await expect(page.getByTestId('next-match-day')).toHaveAttribute('data-filled', 'true');
  await expect(page.getByTestId('next-match-day')).toContainText('Nächster Spieltag');
  await expect(page.getByTestId(`start-practice-${T02}`)).not.toHaveAttribute('data-filled', 'true');

  // The pinned event carries its marker; the others do not
  const dinner = page.getByTestId(`start-pinned-${T06}`);
  await expect(dinner.getByTestId('event-pinned')).toHaveText('Angeheftet');
  await expect(page.getByTestId('start-events').getByTestId('event-pinned')).toHaveCount(1);
  // A player edits nothing
  await expect(page.getByTestId(/^event-edit-/)).toHaveCount(0);
  await checkAccessibility(page);
});

test('TER-25 E-202: a practice that is over cannot be answered and is gone from the start page; the event list keeps it until the end of its day (E-188)', async ({ page }) => {
  // Tue 17.11. 20:30: the Tuesday practice is over, but the day is not
  await setClock(page, '2026-11-17T20:30:00+01:00');
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(3);
  await expect(page.getByTestId(`start-practice-${T01}`)).toHaveCount(0);
  // The week stands above the next practice that is not over
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Do 19.11. 19:00');
  await expect(cards(page).nth(0).getByTestId('start-week')).toHaveText('Diese Woche');
  await checkAccessibility(page);

  // The same in the event list: still among the upcoming events, not yet among the past ones
  await page.goto('/termine');
  const card = page.getByTestId(`event-card-${T01}`);
  await expect(card.getByTestId(/^(time-bar|pre-training)$/)).toBeVisible();
  await expect(responseButton(card, 'attending')).toBeDisabled();
  await expect(card).not.toHaveAttribute('data-filled', 'true');
  await page.goto('/termine?ansicht=vergangen');
  await expect(page.getByTestId(/^event-card-/).first()).toBeVisible();
  await expect(page.getByTestId(`event-card-${T01}`)).toHaveCount(0);

  // Wed 18.11.: gone from the start page and the upcoming events, now among the past ones
  await setClock(page, '2026-11-18T06:00:00+01:00');
  await page.reload();
  await expect(page.getByTestId(`event-card-${T01}`)).toBeVisible();
  await page.goto('/');
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Do 19.11. 19:00');
  await expect(page.getByTestId(`start-practice-${T01}`)).toHaveCount(0);
  await expect(page.getByTestId('start-week')).toHaveText('Diese Woche');
});

test('TER-25: after the last practice of the week the practices of next week', async ({ page }) => {
  await setClock(page, '2026-11-20T08:00:00+01:00');
  await login(page, 'nina');
  await page.goto('/');
  // Tue 24.11. is cancelled: only Thu 26.11. is left next week; the match day of this Sunday comes first
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Spieltag So 22.11. 09:30');
  await expect(cards(page).nth(1)).toHaveAccessibleName('Training Do 26.11. 19:00');
  await expect(cards(page).nth(2)).toHaveAccessibleName('Teamessen Fr 11.12. 19:00');
  await expect(page.getByTestId('start-week')).toHaveText('Nächste Woche');
  await expect(page.getByTestId('start-week')).toHaveAttribute('data-week', 'next');
  await expect(page.getByText('Di 24.11.')).toHaveCount(0);
});

test('TER-25: a week without practices is skipped, the cancelled practice does not count', async ({ page }) => {
  // Sat 21.11.: Eva's (Team 2) next Tuesday practice is cancelled, so the week of 30.11. Her match day of
  // Sat 28.11. is answered and therefore not here (E-202)
  await setClock(page, '2026-11-21T08:00:00+01:00');
  await login(page, 'eva');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByTestId('next-match-day')).toHaveCount(0);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Di 01.12. 18:30');
  await expect(cards(page).nth(0)).toContainText('Team 1 + Team 2');
  await expect(page.getByTestId('start-week')).toHaveText('Woche vom 30.11.');
  await expect(page.getByTestId('start-week')).toHaveAttribute('data-week', 'later');

  // Christmas holidays: after Tue 15.12. the next practice of Team 2 is in January
  await setClock(page, '2026-12-16T06:00:00+01:00');
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Di 05.01.2027 18:30');
  await expect(page.getByTestId('start-week')).toHaveText('Woche vom 04.01.2027');
});

test('E-202: an answered card leaves the start page; after the last one «Alle Termine beantwortet»', async ({ page }) => {
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByTestId('start-done')).toHaveCount(0);

  // «Dabei»: one tap, the card goes; the others stay
  const thursday = page.getByTestId(`start-practice-${T02}`);
  await expect(thursday.getByTestId('event-counter')).toHaveText('1 dabei · 0 nicht dabei · 0 vielleicht · 6 offen');
  await responseButton(thursday, 'attending').click();
  await expect(thursday).toHaveCount(0);
  await expect(cards(page)).toHaveCount(3);

  // «Nicht dabei» offers a reason: the card stays while the dialog is open, and goes with it
  const tuesday = page.getByTestId(`start-practice-${T01}`);
  await responseButton(tuesday, 'declined').click();
  const reason = page.getByRole('dialog', { name: 'Nicht dabei' });
  await expect(reason).toBeVisible();
  await expect(tuesday).toBeVisible();
  await reason.getByRole('button', { name: 'Überspringen' }).click();
  await expect(tuesday).toHaveCount(0);

  // «Vielleicht» with its comment
  const matchDay = page.getByTestId('next-match-day');
  await responseButton(matchDay, 'maybe').click();
  const maybe = page.getByRole('dialog', { name: 'Vielleicht – bitte kurz begründen' });
  await maybe.getByLabel('Kommentar').fill('Komme später');
  await maybe.getByRole('button', { name: 'Speichern' }).click();
  await expect(matchDay).toHaveCount(0);
  await expect(cards(page)).toHaveCount(1);

  // The last one, the pinned event: the list gives way to the card with the tick
  await responseButton(page.getByTestId(`start-pinned-${T06}`), 'attending').click();
  const done = page.getByTestId('start-done');
  await expect(done).toContainText('Alle Termine beantwortet');
  await expect(page.getByTestId('start-events')).toHaveCount(0);
  await expect(page.getByTestId('all-events')).toBeVisible();
  await checkAccessibility(page);

  // Still so after loading again, and the answers are in the event list
  await page.reload();
  await expect(page.getByTestId('start-done')).toBeVisible();
  await page.goto('/termine');
  const card = page.getByTestId(`event-card-${T02}`);
  await expect(responseButton(card, 'attending')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('event-counter')).toHaveText('2 dabei · 0 nicht dabei · 0 vielleicht · 5 offen');
});

test('E-202: who has answered everything but the pinned event sees only that one', async ({ page }) => {
  // Anna is «dabei» at both practices and the match day; nobody has answered the «Teamessen»
  await login(page, 'anna');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Teamessen Fr 11.12. 19:00');
});

test('F-13 K5: Person in two teams sees the practices of both teams with the team name', async ({ page }) => {
  // Lea (Team 1 and Team 2) has answered the Tuesday practice of both teams; the Thursday one of Team 1 is open
  await login(page, 'lea');
  await page.goto('/');
  await expect(page.getByTestId(`start-practice-${T02}`)).toContainText('Team 1');
  await expect(page.getByTestId(`start-practice-${T02}`)).not.toContainText('Team 2');
  // Ella (Team 2) has not answered the Tuesday practice of both teams
  await login(page, 'ella');
  await page.goto('/');
  await expect(page.getByTestId(`start-practice-${T01}`)).toContainText('Team 1 + Team 2');
});

test('F-13 K5: Only events of the own teams count', async ({ page }) => {
  // Team 3 has a practice on Wed 18.11., but Anna is only in Team 1.
  await login(page, 'anna');
  await page.goto('/');
  await expect(page.getByText('Mi 18.11.')).toHaveCount(0);
});

test('F-13 K6: With only one practice left there is no placeholder', async ({ page }) => {
  // After Tue 27.04.2027 only Thu 29.04.2027 (series 02) is left for Team 1; the Teamessen is over
  await setClock(page, '2027-04-28T06:00:00+02:00');
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).nth(0)).toContainText('Do 29.04.');
  await expect(page.getByTestId('my-response')).toHaveCount(1);
});

test('F-13 K6: Without events the empty state stays', async ({ page }) => {
  await login(page, 'alex');
  await page.goto('/');
  // Alex is in no team: the start page says so (N13)
  await expect(page.getByTestId('start-empty')).toHaveText('Du bist noch in keinem Team.');
  await expect(page.getByTestId('start-events')).toHaveCount(0);
  await expect(page.getByTestId('my-response')).toHaveCount(0);
  await expect(page.getByTestId('all-events')).toBeVisible();
});

test('F-13 K7 ANM-04: «Vielleicht» on the start screen asks for a comment', async ({ page }) => {
  await login(page, 'nina');
  await page.goto('/');
  const practice = page.getByTestId(`start-practice-${T02}`);
  await responseButton(practice, 'maybe').click();
  const dialog = page.getByRole('dialog', { name: 'Vielleicht – bitte kurz begründen' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(dialog.getByLabel('Kommentar')).toHaveAttribute('aria-invalid', 'true');
  await dialog.getByLabel('Kommentar').fill('Komme später');
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(dialog).toBeHidden();
  // Answered: the card leaves the start page (E-202); the event list has the answer
  await expect(practice).toHaveCount(0);
  await page.goto('/termine');
  const card = page.getByTestId(`event-card-${T02}`);
  await expect(responseButton(card, 'maybe')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('event-counter')).toContainText('1 vielleicht');
});

test('F-13 K8: «Alle Termine» leads to the event list', async ({ page }) => {
  await login(page, 'anna');
  await page.goto('/');
  await page.getByRole('link', { name: 'Alle Termine' }).click();
  await expect(page).toHaveURL(/\/termine$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Termine' })).toBeVisible();
});

test('F-13 K9 E-111: a coach who also plays sees the events of both teams, with the pencil', { tag: '@desktop' }, async ({ page }) => {
  await login(page, 'petra');
  await page.goto('/');
  // Coach of Team 1, player in Team 2. She has answered the Tuesday practice and the match day of Team 1; open
  // are the Thursday practice of Team 1 and the «Teamessen» (E-202)
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByTestId(`start-practice-${T02}`).getByTestId('my-response')).toBeVisible();
  const pencil = page.getByTestId(`event-edit-${T02}`);
  await expect(pencil).toHaveAccessibleName('Coaching: Training Do 19.11. 19:00 bearbeiten');
  await pencil.click();
  await expect(page).toHaveURL(`/termine/${T02}/bearbeiten`);
  await page.goBack();
  await expect(page.getByTestId(`event-edit-${T06}`)).toBeVisible();
  await checkAccessibility(page);
});

test('F-13 K9: a coach of Team 3 sees its practice of the week and the pinned Teamessen', async ({ page }) => {
  await login(page, 'ruth');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).nth(0)).toContainText('Mi 18.11.');
  await expect(cards(page).nth(0)).toContainText('Team 3');
  await expect(cards(page).nth(1).getByTestId('event-pinned')).toBeVisible();
});
