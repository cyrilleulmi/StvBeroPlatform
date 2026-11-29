import type { Page } from '@playwright/test';
import { checkAccessibility, expect, login, reset, test } from './helpers';

/**
 * Responses to the pre-training of a practice (ANM-14 to ANM-18, E-119, E-121): four buttons in a square, on the
 * event page and on the card; coaches for themselves and on behalf; the overview; the count at the pre-training.
 * Plan: ../plans/pre-training.md. IDs from docs/test-data.md: Anna and Lea play in Team 1, Petra coaches it.
 * Default "now" after reset: Mon 16.11.2026, 06:00.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';
const ANNA = '20000000-0000-4000-8000-000000000005';
const LEA = '20000000-0000-4000-8000-000000000006';
const PETRA = '20000000-0000-4000-8000-000000000002';

test.beforeEach(async ({ request }) => {
  await reset(request);
});

/** Petra creates a practice of Team 1 on Fri 20.11. 18:00–19:30 with «Joggen» at 17:30. */
async function practiceWithPreTraining(page: Page): Promise<string> {
  await login(page, 'petra');
  const response = await page.request.post('/api/events', {
    data: {
      type: 'PRACTICE',
      title: 'Training mit Vortraining',
      start: '2026-11-20T18:00:00+01:00',
      end: '2026-11-20T19:30:00+01:00',
      teamIds: [TEAM_1],
      preTraining: { title: 'Joggen', start: '2026-11-20T17:30:00+01:00' },
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).id as string;
}

test('ANM-14 ANM-15: A practice with a pre-training offers four buttons in a square', async ({ page }) => {
  const id = await practiceWithPreTraining(page);
  await login(page, 'anna');
  await page.goto(`/termine/${id}`);

  const mine = page.getByTestId('my-response');
  const withPre = mine.getByTestId('response-with-pre-training');
  const only = mine.getByTestId('response-practice-only');
  const declined = mine.getByTestId('response-declined');
  const maybe = mine.getByTestId('response-maybe');

  // Four buttons, none chosen; the plain «Dabei» and the second question are gone
  await expect(mine.getByRole('button')).toHaveText(['Mit Vortraining', 'Haupttraining', 'Nicht dabei', 'Vielleicht']);
  for (const button of [withPre, only, declined, maybe]) {
    await expect(button).toHaveAttribute('aria-pressed', 'false');
  }
  await expect(mine.getByTestId('response-attending')).toHaveCount(0);

  // A square: two rows of two, the buttons of a column one above the other
  const [a, b, c, d] = await Promise.all([withPre, only, declined, maybe].map(async (l) => (await l.boundingBox())!));
  expect(a.y).toBe(b.y);
  expect(c.y).toBe(d.y);
  expect(c.y).toBeGreaterThan(a.y);
  expect(a.x).toBe(c.x);
  expect(b.x).toBe(d.x);
  expect(Math.abs(a.width - b.width)).toBeLessThan(1);
  await checkAccessibility(page);

  // One tap: «dabei» with the pre-training
  await withPre.click();
  await expect(withPre).toHaveAttribute('aria-pressed', 'true');
  await expect(only).toHaveAttribute('aria-pressed', 'false');
  await expect(mine).toHaveAttribute('data-response', 'ATTENDING');
  await expect(mine.getByRole('status')).toHaveText('Gespeichert: dabei, mit Vortraining.');
  const person = page.getByTestId(`overview-person-${ANNA}`);
  await expect(person).toHaveAttribute('data-response', 'ATTENDING');
  await expect(person.getByTestId('overview-pre-training')).toHaveText('mit Vortraining');

  // Another tap: «dabei» at the practice only
  await only.click();
  await expect(only).toHaveAttribute('aria-pressed', 'true');
  await expect(withPre).toHaveAttribute('aria-pressed', 'false');
  await expect(mine.getByRole('status')).toHaveText('Gespeichert: dabei, nur Haupttraining.');
  await expect(person.getByTestId('overview-pre-training')).toHaveText('ohne Vortraining');
  await page.reload();
  await expect(only).toHaveAttribute('aria-pressed', 'true');

  // Only the pre-training without the practice is not possible: «nicht dabei» covers both
  await declined.click();
  await page.getByRole('dialog', { name: 'Nicht dabei' }).getByRole('button', { name: 'Überspringen' }).click();
  await expect(declined).toHaveAttribute('aria-pressed', 'true');
  await expect(only).toHaveAttribute('aria-pressed', 'false');
  await expect(person.getByTestId('overview-pre-training')).toHaveCount(0);
});

test('ANM-14 ANM-08: The card of the event list has the four buttons, as wide as the counts', async ({ page }) => {
  const id = await practiceWithPreTraining(page);
  await login(page, 'anna');
  await page.goto('/termine');
  const card = page.getByTestId(`event-card-${id}`);
  await expect(card.getByTestId('my-response').getByRole('button')).toHaveCount(4);

  // Together as wide as the counts from «dabei» to «offen»
  const counts = (await card.getByTestId('event-counter').boundingBox())!;
  const left = (await card.getByTestId('response-with-pre-training').boundingBox())!;
  const right = (await card.getByTestId('response-practice-only').boundingBox())!;
  expect(Math.abs(left.x - counts.x)).toBeLessThan(1);
  expect(Math.abs(right.x + right.width - (counts.x + counts.width))).toBeLessThan(1);

  await card.getByTestId('response-with-pre-training').click();
  await expect(card.getByTestId('response-with-pre-training')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('event-counter')).toContainText('1 dabei');

  // Events without a pre-training keep their three buttons
  await expect(page.getByTestId('response-with-pre-training')).toHaveCount(1);
  await expect(page.getByTestId('response-attending').first()).toBeVisible();
  await page.reload();
  await expect(card.getByTestId('response-with-pre-training')).toHaveAttribute('aria-pressed', 'true');
  await checkAccessibility(page);
});

test('ANM-16 ANM-17: A coach answers for herself and on behalf, the overview counts the pre-training', async ({ page }) => {
  const id = await practiceWithPreTraining(page);
  await page.goto(`/termine/${id}`);

  // Petra is coach of Team 1: the same four buttons
  await page.getByTestId('my-response').getByTestId('response-with-pre-training').click();
  const coach = page.getByTestId('coach-block').getByTestId(`overview-person-${PETRA}`);
  await expect(coach.getByTestId('overview-pre-training')).toHaveText('mit Vortraining');

  // Coaches do not count; nobody of the players has answered yet
  const total = page.getByTestId('overview-pre-training-total');
  await expect(total).toContainText('Vortraining');
  await expect(total).toContainText('0 dabei');

  // On behalf of Anna: the same choices, «vielleicht» in its three meanings (E-191), none proposed
  await page.getByRole('button', { name: 'Antwort für Anna Muster eintragen' }).click();
  let dialog = page.getByRole('dialog', { name: 'Antwort für Anna Muster eintragen' });
  const answers = dialog.getByRole('group', { name: 'Antwort' });
  await expect(answers.getByRole('radio')).toHaveCount(6);
  await expect(answers.getByRole('radio', { checked: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Bitte eine Antwort wählen.');
  await answers.getByRole('radio', { name: 'dabei, mit Vortraining' }).check();
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Antwort für Anna Muster gespeichert: dabei, mit Vortraining.')).toBeVisible();
  await expect(page.getByTestId(`overview-person-${ANNA}`).getByTestId('overview-pre-training')).toHaveText(
    'mit Vortraining',
  );

  // On behalf of Lea: at the practice only
  await page.getByRole('button', { name: 'Antwort für Lea Graf eintragen' }).click();
  dialog = page.getByRole('dialog', { name: 'Antwort für Lea Graf eintragen' });
  await dialog.getByRole('radio', { name: 'dabei, nur Haupttraining' }).check();
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByTestId(`overview-person-${LEA}`).getByTestId('overview-pre-training')).toHaveText(
    'ohne Vortraining',
  );

  await expect(total).toContainText('1 dabei');
  await expect(total).toContainText('1 nicht dabei');
  await checkAccessibility(page);

  // Opening the dialog again shows what is stored
  await page.getByRole('button', { name: 'Antwort für Anna Muster eintragen' }).click();
  dialog = page.getByRole('dialog', { name: 'Antwort für Anna Muster eintragen' });
  await expect(dialog.getByRole('radio', { name: 'dabei, mit Vortraining' })).toBeChecked();
});

test('E-191 ANM-04: «Vielleicht» asks whether it is for both, only the pre-training or only the practice', async ({
  page,
}) => {
  const id = await practiceWithPreTraining(page);
  await login(page, 'anna');
  await page.goto(`/termine/${id}`);
  const mine = page.getByTestId('my-response');
  const maybe = mine.getByTestId('response-maybe');
  const person = page.getByTestId(`overview-person-${ANNA}`);
  const dialog = page.getByRole('dialog', { name: 'Vielleicht – bitte kurz begründen' });
  const scope = dialog.getByRole('group', { name: 'Wofür gilt «vielleicht»?' });

  // Three meanings, both proposed
  await maybe.click();
  await expect(scope.getByRole('radio')).toHaveCount(3);
  await expect(scope.getByRole('radio', { name: /Vortraining und Haupttraining/ })).toBeChecked();
  await checkAccessibility(page);

  // Only the pre-training: «dabei» at the practice, «vielleicht» at the pre-training; the comment is still needed
  await scope.getByRole('radio', { name: /Nur Vortraining/ }).check();
  await expect(scope).toContainText('Beim Haupttraining bist du dabei.');
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(dialog.getByText('Bei «vielleicht» bitte kurz begründen.')).toBeVisible();
  await dialog.getByLabel('Kommentar').fill('Zug unsicher');
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(dialog).toBeHidden();
  await expect(maybe).toHaveAttribute('aria-pressed', 'true');
  await expect(mine.getByTestId('response-practice-only')).toHaveAttribute('aria-pressed', 'false');
  await expect(mine).toHaveAttribute('data-response', 'ATTENDING');
  await expect(mine.getByRole('status')).toHaveText(
    'Gespeichert: vielleicht beim Vortraining, beim Haupttraining dabei.',
  );
  await expect(mine.getByTestId('maybe-scope-note')).toHaveText(
    'Vielleicht beim Vortraining, beim Haupttraining dabei.',
  );
  await expect(person).toHaveAttribute('data-response', 'ATTENDING');
  await expect(person.getByTestId('overview-pre-training')).toHaveText('Vortraining vielleicht');
  await expect(page.getByTestId('overview-pre-training-total')).toContainText('1 vielleicht');

  // Opening it again shows what is stored; only the practice: not at the pre-training
  await maybe.click();
  await expect(scope.getByRole('radio', { name: /Nur Vortraining/ })).toBeChecked();
  await expect(dialog.getByLabel('Kommentar')).toHaveValue('Zug unsicher');
  await scope.getByRole('radio', { name: /Nur Haupttraining/ }).check();
  await expect(scope).toContainText('Beim Vortraining bist du nicht dabei.');
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(mine).toHaveAttribute('data-response', 'MAYBE');
  await expect(mine.getByTestId('maybe-scope-note')).toHaveText(
    'Vielleicht beim Haupttraining, beim Vortraining nicht dabei.',
  );
  await expect(person).toHaveAttribute('data-response', 'MAYBE');
  await expect(person.getByTestId('overview-pre-training')).toHaveText('ohne Vortraining');
  await page.reload();
  await expect(maybe).toHaveAttribute('aria-pressed', 'true');
  await expect(mine.getByTestId('maybe-scope-note')).toBeVisible();

  // Both: no note, no mark of the pre-training
  await maybe.click();
  await expect(scope.getByRole('radio', { name: /Nur Haupttraining/ })).toBeChecked();
  await scope.getByRole('radio', { name: /Vortraining und Haupttraining/ }).check();
  await dialog.getByRole('button', { name: 'Speichern' }).click();
  await expect(mine.getByRole('status')).toHaveText('Gespeichert: vielleicht, Vor- und Haupttraining.');
  await expect(mine.getByTestId('maybe-scope-note')).toHaveCount(0);
  await expect(person.getByTestId('overview-pre-training')).toHaveCount(0);
  await checkAccessibility(page);
});

test('E-191: Events without a pre-training keep the plain «Vielleicht»', async ({ page }) => {
  await login(page, 'anna');
  await page.goto('/termine');
  await page.getByTestId('response-maybe').first().click();
  const dialog = page.getByRole('dialog', { name: 'Vielleicht – bitte kurz begründen' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('maybe-scope')).toHaveCount(0);
});

test('ANM-14: «dabei» without a word on the pre-training asks to choose between the two', async ({ page }) => {
  const id = await practiceWithPreTraining(page);
  // Answered elsewhere: «dabei» alone, e.g. before the pre-training existed
  await login(page, 'anna');
  const response = await page.request.put(`/api/events/${id}/responses/me`, { data: { status: 'ATTENDING' } });
  expect(response.status()).toBe(200);
  await page.goto(`/termine/${id}`);

  const mine = page.getByTestId('my-response');
  await expect(mine).toHaveAttribute('data-response', 'ATTENDING');
  await expect(mine.getByTestId('response-with-pre-training')).toHaveAttribute('aria-pressed', 'false');
  await expect(mine.getByTestId('response-practice-only')).toHaveAttribute('aria-pressed', 'false');
  await expect(mine.getByTestId('pre-training-open')).toHaveText(
    'Du bist dabei. Bitte wähle noch: mit Vortraining oder nur Haupttraining.',
  );
  await expect(page.getByTestId(`overview-person-${ANNA}`).getByTestId('overview-pre-training')).toHaveText(
    'Vortraining offen',
  );
  await checkAccessibility(page);

  await mine.getByTestId('response-practice-only').click();
  await expect(mine.getByTestId('pre-training-open')).toHaveCount(0);
  await expect(mine.getByTestId('response-practice-only')).toHaveAttribute('aria-pressed', 'true');
});

test('ANM-18: Cards and event page show how many are at the pre-training, right after its title', async ({ page }) => {
  const id = await practiceWithPreTraining(page);
  await login(page, 'anna');
  await page.goto('/termine');
  const card = page.getByTestId(`event-card-${id}`);
  const onCard = card.getByTestId('pre-training').getByTestId('pre-training-count');
  // A person and the number; «dabei» is there for screen readers only
  await expect(onCard).toHaveText('0 dabei');
  await expect(onCard).toHaveAttribute('data-count', '0');

  // The number follows the answer without reloading; «Haupttraining» does not count
  await card.getByTestId('response-practice-only').click();
  await expect(card.getByTestId('response-practice-only')).toHaveAttribute('aria-pressed', 'true');
  await expect(onCard).toHaveAttribute('data-count', '0');
  await card.getByTestId('response-with-pre-training').click();
  await expect(onCard).toHaveAttribute('data-count', '1');
  await expect(onCard).toHaveText('1 dabei');
  // Events without a pre-training have no such number
  await expect(page.getByTestId('pre-training-count')).toHaveCount(1);

  // The coach enters Lea; coaches themselves do not count (ANM-17)
  await login(page, 'petra');
  for (const person of ['me', LEA]) {
    const response = await page.request.put(`/api/events/${id}/responses/${person}`, {
      data: { status: 'ATTENDING', preTraining: 'ATTENDING' },
    });
    expect(response.status()).toBe(200);
  }

  await login(page, 'anna');
  await page.goto('/termine');
  await expect(onCard).toHaveAttribute('data-count', '2');
  await page.goto(`/termine/${id}`);
  const onPage = page.getByTestId('pre-training').getByTestId('pre-training-count');
  await expect(onPage).toHaveText('2 dabei');
  await expect(onPage).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await checkAccessibility(page);
});
