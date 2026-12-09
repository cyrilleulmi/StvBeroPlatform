import type { MascotItemId } from '../api/types';
import type { Achievement } from './catalogue';
import { ITEMS } from './mascot-items';
import { sameOpponent } from './opponents';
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
 * one she has, or of the first one while she has none; and of the opponents only the one of this banner. An opponent
 * with a gadget of its own gives only that one, the plain gadget is for every other opponent (E-232).
 */
export function gadgetsFor(a: Achievement, stars: number, subject?: string): MascotItemId[] {
  const star = Math.max(1, stars);
  const own = a.items.some((g) => g.subject && sameOpponent(g.subject, subject));
  return a.items
    .filter((g) => (g.star ? g.star === star : g.subject ? sameOpponent(g.subject, subject) : !own))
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
  const opponents = known.filter((g) => g.subject).length;
  const names = known.filter((g) => !g.star && !g.subject).map((g) => ITEMS[g.item].name);
  // With gadgets of single opponents, the plain one is for the others (E-232)
  const parts = opponents > 0 && names.length > 0 ? [TEXTS.gadgets.otherOpponents(names.join(', '))] : names;
  const starred = known.filter((g) => g.star);
  if (starred.length > 0) parts.push(TEXTS.gadgets.perStar(plain(ITEMS[starred[0].item].name), starred.length));
  if (opponents > 0) parts.push(TEXTS.gadgets.perOpponent(opponents));
  return parts.join(', ');
}
