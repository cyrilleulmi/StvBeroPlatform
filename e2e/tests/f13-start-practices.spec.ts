import type { Locator, Page } from '@playwright/test';
import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * Start page (F-13, TER-25, AUF-35, TER-26, E-203): one list sorted by date with every event of the next seven
 * days, the next match day, every other event and the pinned ones. An event still to answer is an open card with
 * response buttons and counts; an answered one is folded to one line with its answer and opens again with its
 * button. Nina (Team 1) has answered nothing, Anna everything but the «Teamessen». Seed from docs/test-data.md:
 * event 06 «Teamessen» (Fri 11.12., Teams 1 + 2 + 3) is pinned. Default "now": Mon 16.11.2026 06:00, so the seven
 * days are Mon 16.11. to Sun 22.11.
 */

const T01 = '40000000-0000-4000-8000-000000000001';
const T02 = '40000000-0000-4000-8000-000000000002';
const T04 = '40000000-0000-4000-8000-000000000004';
const T05 = '40000000-0000-4000-8000-000000000005';
const T06 = '40000000-0000-4000-8000-000000000006';

/** The cards of the start page in display order. */
function cards(page: Page): Locator {
  return page
    .getByTestId('start-events')
    .getByTestId(/^(start-practice-|start-pinned-|start-match-day-|start-event-|next-match-day$)/);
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

test('TER-25 AUF-35 TER-26: the events of the next seven days, the next match day and the pinned event in date order', { tag: '@desktop' }, async ({ page }) => {
  // Nina has answered none of them: every card is open (E-203)
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Di 17.11. 18:30');
  await expect(cards(page).nth(1)).toHaveAccessibleName('Training Do 19.11. 19:00');
  await expect(cards(page).nth(2)).toHaveAccessibleName('Spieltag So 22.11. 09:30');
  await expect(cards(page).nth(3)).toHaveAccessibleName('Teamessen Fr 11.12. 19:00');
  await expect(page.getByTestId('start-events').getByTestId('my-response')).toHaveCount(4);
  await expect(page.getByTestId(/^start-toggle-/)).toHaveCount(0);
  await expect(page.getByTestId(`start-practice-${T01}`).getByRole('link')).toHaveAttribute('href', `/termine/${T01}`);
  await expect(page.getByTestId(`start-practice-${T02}`)).toContainText('19:00–20:30');

  // Every card is filled with the colour of its kind (E-204); the next practice and the next match day stand out
  // with the large title (E-105)
  for (let i = 0; i < 4; i++) await expect(cards(page).nth(i)).toHaveAttribute('data-filled', 'true');
  await expect(page.getByTestId(`start-practice-${T01}`)).toHaveAttribute('data-next', 'true');
  await expect(page.getByTestId('next-match-day')).toHaveAttribute('data-next', 'true');
  await expect(page.getByTestId('next-match-day')).toContainText('Nächster Spieltag');
  await expect(page.getByTestId(`start-practice-${T02}`)).not.toHaveAttribute('data-next');

  // The pinned event carries its marker; the others do not
  const dinner = page.getByTestId(`start-pinned-${T06}`);
  await expect(dinner.getByTestId('event-pinned')).toHaveText('Angeheftet');
  await expect(page.getByTestId('start-events').getByTestId('event-pinned')).toHaveCount(1);
  // A player edits nothing
  await expect(page.getByTestId(/^event-edit-/)).toHaveCount(0);
  await checkAccessibility(page);
});

test('TER-25 E-188: a practice that is over stays until the end of its day, folded and without responding', async ({ page }) => {
  // Tue 17.11. 20:30: the Tuesday practice is over, but the day is not
  await setClock(page, '2026-11-17T20:30:00+01:00');
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(4);
  const over = page.getByTestId(`start-practice-${T01}`);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Training Di 17.11. 18:30');
  await expect(over).toHaveAttribute('data-over', 'true');
  // Never answered and no longer to answer: one line with «offen», nothing to open
  await expect(over).toHaveAttribute('data-folded', 'true');
  await expect(over.getByTestId('start-answer')).toHaveText('Deine Antwort: offen');
  await expect(page.getByTestId(`start-toggle-${T01}`)).toHaveCount(0);
  // The next practice that is not over is the one that stands out
  await expect(cards(page).nth(1)).toHaveAccessibleName('Training Do 19.11. 19:00');
  await expect(cards(page).nth(1)).toHaveAttribute('data-next', 'true');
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
});

test('TER-25 E-203: seven days from today, whatever the day of the week; a cancelled practice is not there', async ({ page }) => {
  // Fri 20.11.: the seven days are Fri 20.11. to Thu 26.11.
  await setClock(page, '2026-11-20T08:00:00+01:00');
  await login(page, 'nina');
  await page.goto('/');
  // Tue 24.11. is cancelled; Thu 26.11. is the seventh day and still in
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Spieltag So 22.11. 09:30');
  await expect(cards(page).nth(1)).toHaveAccessibleName('Training Do 26.11. 19:00');
  await expect(cards(page).nth(2)).toHaveAccessibleName('Teamessen Fr 11.12. 19:00');
  await expect(page.getByText('Di 24.11.')).toHaveCount(0);
});

test('TER-25 E-203: a practice beyond the seven days is not there yet; the next match day and the pinned event are', async ({ page }) => {
  // Sat 21.11.: the seven days are Sat 21.11. to Fri 27.11. Eva's (Team 2) Tuesday practice of 24.11. is cancelled,
  // the one of Tue 01.12. is ten days away. Her match day of Sat 28.11. is the next one, and answered
  await setClock(page, '2026-11-21T08:00:00+01:00');
  await login(page, 'eva');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).nth(0)).toHaveAccessibleName('Spieltag Sa 28.11. 14:00');
  await expect(page.getByTestId('next-match-day').getByRole('link')).toHaveAttribute('href', `/termine/${T05}`);
  await expect(page.getByTestId('next-match-day')).toHaveAttribute('data-folded', 'true');
  await expect(cards(page).nth(1)).toHaveAccessibleName('Teamessen Fr 11.12. 19:00');

  // Wed 25.11.: now Tue 01.12. is the seventh day
  await setClock(page, '2026-11-25T06:00:00+01:00');
  await page.reload();
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page).nth(1)).toHaveAccessibleName('Training Di 01.12. 18:30');
  await expect(cards(page).nth(1)).toContainText('Team 1 + Team 2');

  // Christmas holidays: after Tue 15.12. Team 2 has nothing for weeks
  await setClock(page, '2026-12-16T06:00:00+01:00');
  await page.reload();
  await expect(page.getByTestId('start-empty')).toHaveText('Keine kommenden Termine');
});

test('E-203: an answered card folds to one line with the answer, opens again with its button and stays so', async ({ page }) => {
  await login(page, 'nina');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(4);

  // «Dabei»: one tap, the card folds; the others stay open
  const thursday = page.getByTestId(`start-practice-${T02}`);
  await expect(thursday.getByTestId('event-counter')).toHaveText('1 dabei · 0 nicht dabei · 0 vielleicht · 6 offen');
  await expect(thursday).not.toHaveAttribute('data-folded');
  await responseButton(thursday, 'attending').click();
  await expect(thursday).toHaveAttribute('data-folded', 'true');
  await expect(thursday.getByTestId('start-when')).toHaveText('Do 19.11. · 19:00');
  await expect(thursday.getByTestId('start-answer')).toHaveText('Deine Antwort: dabei');
  await expect(thursday.getByTestId('start-answer')).toHaveAttribute('data-kind', 'ATTENDING');
  // What is folded cannot be reached; the focus is on the button that opens the card again
  const toggle = page.getByTestId(`start-toggle-${T02}`);
  await expect(toggle).toHaveAccessibleName('Antwort ändern: Training Do 19.11. 19:00');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await expect(responseButton(thursday, 'attending')).toBeHidden();
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByTestId(`start-practice-${T01}`)).not.toHaveAttribute('data-folded');
  await checkAccessibility(page);

  // The button opens it again, with the answer pressed and the new count
  await toggle.click();
  await expect(thursday).not.toHaveAttribute('data-folded');
  await expect(toggle).toHaveAccessibleName('Einklappen: Training Do 19.11. 19:00');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(responseButton(thursday, 'attending')).toHaveAttribute('aria-pressed', 'true');
  await expect(thursday.getByTestId('event-counter')).toHaveText('2 dabei · 0 nicht dabei · 0 vielleicht · 5 offen');
  // Folded again without a change
  await toggle.click();
  await expect(thursday).toHaveAttribute('data-folded', 'true');
  await expect(thursday.getByTestId('start-answer')).toHaveAttribute('data-kind', 'ATTENDING');

  // Another answer: «Nicht dabei» offers a reason; the card stays open while the dialog is, and folds with it
  await toggle.click();
  await responseButton(thursday, 'declined').click();
  const reason = page.getByRole('dialog', { name: 'Nicht dabei' });
  await expect(reason).toBeVisible();
  await expect(thursday).not.toHaveAttribute('data-folded');
  await reason.getByRole('button', { name: 'Überspringen' }).click();
  await expect(thursday).toHaveAttribute('data-folded', 'true');
  await expect(thursday.getByTestId('start-answer')).toHaveText('Deine Antwort: nicht dabei');
  await expect(thursday.getByTestId('start-answer')).toHaveAttribute('data-kind', 'DECLINED');

  // «Vielleicht» with its comment, on the match day
  const matchDay = page.getByTestId('next-match-day');
  await responseButton(matchDay, 'maybe').click();
  const maybe = page.getByRole('dialog', { name: 'Vielleicht – bitte kurz begründen' });
  await maybe.getByLabel('Kommentar').fill('Komme später');
  await maybe.getByRole('button', { name: 'Speichern' }).click();
  await expect(matchDay).toHaveAttribute('data-folded', 'true');
  await expect(matchDay.getByTestId('start-answer')).toHaveAttribute('data-kind', 'MAYBE');

  // The next visit: the answered ones are still there, folded; the others open
  await page.reload();
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByTestId(`start-practice-${T02}`)).toHaveAttribute('data-folded', 'true');
  await expect(page.getByTestId('next-match-day')).toHaveAttribute('data-folded', 'true');
  await expect(page.getByTestId(`start-practice-${T01}`)).not.toHaveAttribute('data-folded');
  await expect(page.getByTestId(`start-pinned-${T06}`)).not.toHaveAttribute('data-folded');
  await expect(page.getByTestId('start-events').getByTestId('start-answer')).toHaveCount(2);
});

test('E-203: who has answered sees her events folded with the answer, the unanswered one open', async ({ page }) => {
  // Anna is «dabei» at both practices and the match day; nobody has answered the «Teamessen»
  await login(page, 'anna');
  await page.goto('/');
  await expect(cards(page)).toHaveCount(4);
  for (const id of [`start-practice-${T01}`, `start-practice-${T02}`, 'next-match-day']) {
    await expect(page.getByTestId(id)).toHaveAttribute('data-folded', 'true');
    await expect(page.getByTestId(id).getByTestId('start-answer')).toHaveText('Deine Antwort: dabei');
  }
  await expect(page.getByTestId(`start-practice-${T01}`).getByRole('link')).toHaveAccessibleName(
    'Training Di 17.11. · 18:30',
  );
  await expect(page.getByTestId(`start-pinned-${T06}`)).not.toHaveAttribute('data-folded');
  await expect(page.getByTestId('start-events').getByTestId('my-response')).toHaveCount(4);
  await expect(responseButton(page.getByTestId(`start-pinned-${T06}`), 'attending')).toBeVisible();
  await checkAccessibility(page);
});

test('F-13 K5: Person in two teams sees the practices of both teams with the team name', async ({ page }) => {
  await login(page, 'lea');
  await page.goto('/');
  await expect(page.getByTestId(`start-practice-${T01}`)).toContainText('Team 1 + Team 2');
  await expect(page.getByTestId(`start-practice-${T02}`)).toContainText('Team 1');
  await expect(page.getByTestId(`start-practice-${T02}`)).not.toContainText('Team 2');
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
  // Answered: the card folds with the answer (E-203); the event list has it too
  await expect(practice).toHaveAttribute('data-folded', 'true');
  await expect(practice.getByTestId('start-answer')).toHaveText('Deine Antwort: vielleicht');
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
  // Coach of Team 1, player in Team 2: the next match day is the one of Team 1 (22.11.); the one of Team 2
  // (28.11.) follows as the next of her other team (E-182). She has answered the Tuesday practice and both match
  // days: folded; open are the Thursday practice of Team 1 and the «Teamessen» (E-203)
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByTestId('next-match-day').getByRole('link', { name: 'Spieltag So 22.11. · 09:30' })).toHaveAttribute('href', `/termine/${T04}`);
  await expect(page.getByTestId(`next-match-day-${T05}`)).toHaveAttribute('data-folded', 'true');
  await expect(page.getByTestId(`start-practice-${T02}`).getByTestId('my-response')).toBeVisible();
  // The pencil of a folded card changes the answer; the one of an open card edits the event
  await expect(page.getByTestId(`event-edit-${T01}`)).toHaveCount(0);
  await expect(page.getByTestId(`start-toggle-${T01}`)).toHaveAccessibleName('Antwort ändern: Training Di 17.11. 18:30');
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
