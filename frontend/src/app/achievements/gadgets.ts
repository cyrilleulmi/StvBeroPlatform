import type { MascotItemId } from '../api/types';
import type { Achievement } from './catalogue';
import { ITEMS } from './mascot-items';
import { TEXTS } from './texts';

/**
 * The gadgets of an achievement (ERR-61, ERR-35): what it gives the first time, what each star gives, and what a
 * single beaten opponent gives.
 */

/** The same name without its stars: «Steckenpferd ★★» is a «Steckenpferd». */
function plain(name: string): string {
  return name.replace(/ ★+$/, '');
}

/**
 * The gadgets a banner stands for: what the achievement gives the first time; of the stars the gadget of the last
 * one she has, or of the first one while she has none; and of the opponents only the one of this banner.
 */
export function gadgetsFor(a: Achievement, stars: number, subject?: string): MascotItemId[] {
  const star = Math.max(1, stars);
  const opponent = subject?.trim().toLowerCase();
  return a.items
    .filter((g) => (g.star ? g.star === star : g.subject ? g.subject.trim().toLowerCase() === opponent : true))
    .map((g) => g.item)
    .filter((id) => ITEMS[id]);
}

/** The gadget the next star gives, if there is one. */
export function nextStarGadget(a: Achievement, stars: number): MascotItemId | null {
  const next = a.items.find((g) => g.star === stars + 1 && ITEMS[g.item]);
  return stars > 0 && next ? next.item : null;
}

/** Everything an achievement gives, in a line: «Landstrasse, Autofisch ★ bis ★★★★★ (pro Stern eines, jedes grösser)». */
export function gadgetSummary(a: Achievement): string {
  const known = a.items.filter((g) => ITEMS[g.item]);
  const parts = known.filter((g) => !g.star && !g.subject).map((g) => ITEMS[g.item].name);
  const starred = known.filter((g) => g.star);
  if (starred.length > 0) parts.push(TEXTS.gadgets.perStar(plain(ITEMS[starred[0].item].name), starred.length));
  const opponents = known.filter((g) => g.subject).length;
  if (opponents > 0) parts.push(TEXTS.gadgets.perOpponent(opponents));
  return parts.join(', ');
}
