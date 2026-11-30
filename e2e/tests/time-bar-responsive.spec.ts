import type { Locator } from '@playwright/test';
import { expect, login, reset, test } from './helpers';

/**
 * TER-31, E-200: the times above the time bar stand upright exactly when they would overlap at the width the bar
 * has, and change with the width of the window without loading the page again. A practice with a short
 * pre-training: its second time stands close to the first, too close on a very narrow phone, far enough on a wide
 * screen. In between it depends on the width of the font (a usual phone has room with one font and not with
 * another), so there only the rule itself is checked: never side by side and running into each other.
 */

const TEAM_1 = '10000000-0000-4000-8000-000000000001';

test.beforeEach(async ({ request }) => {
  await reset(request);
});

/** Two times side by side that run into each other: what must never show. */
async function flatAndOverlapping(drawing: Locator): Promise<boolean> {
  return drawing.evaluate((tb) => {
    if (tb.hasAttribute('data-crowded')) return false;
    const rects = Array.from(tb.querySelectorAll('[data-kind]'))
      .filter((l) => l.classList.contains('tb-time'))
      .map((l) => l.getBoundingClientRect());
    return rects.some((r, i) => i > 0 && rects[i - 1].right > r.left);
  });
}

test('E-200: the times stand upright on a narrow screen and flat on a wide one', async ({ page }) => {
  await login(page, 'petra');
  const response = await page.request.post('/api/events', {
    data: {
      type: 'PRACTICE',
      title: 'Balkentraining',
      start: '2026-11-20T18:00:00+01:00',
      end: '2026-11-20T19:30:00+01:00',
      teamIds: [TEAM_1],
      preTraining: { title: 'Joggen', start: '2026-11-20T17:50:00+01:00' },
    },
  });
  expect(response.status()).toBe(201);
  const id = (await response.json()).id as string;

  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/termine');
  const drawing = page.getByTestId(`event-card-${id}`).getByTestId('time-drawing');
  await expect(drawing).toHaveAttribute('data-crowded', 'true');

  // A usual phone: upright or side by side, whichever the font needs, but nothing runs into each other
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => flatAndOverlapping(drawing)).toBe(false);

  // Wide, without loading again
  await page.setViewportSize({ width: 1100, height: 844 });
  await expect(drawing).not.toHaveAttribute('data-crowded');
  expect(await flatAndOverlapping(drawing)).toBe(false);

  // And narrow again: upright again
  await page.setViewportSize({ width: 320, height: 844 });
  await expect(drawing).toHaveAttribute('data-crowded', 'true');

  // The time bar of the event page follows its own width the same way: never flat and overlapping
  await page.goto(`/termine/${id}`);
  const onPage = page.getByTestId('pre-training').getByTestId('time-drawing');
  await expect(onPage).toBeVisible();
  for (const width of [320, 390, 700, 1100]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => flatAndOverlapping(onPage)).toBe(false);
  }
  await expect(onPage).not.toHaveAttribute('data-crowded');
});
