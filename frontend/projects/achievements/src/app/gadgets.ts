import type { MascotItemId } from '@stv/api/types';
import type { Achievement } from './catalogue';
import { ITEMS } from './mascot-items';
import { latestSeason, opponentGadgets, seasonName } from './opponents';
import { TEXTS } from './texts';

/**
 * The gadgets of an achievement (ERR-61, ERR-35): what it gives the first time, what each star gives, and what the
 * first and the second win of a season against a single opponent give.
 */

/** The same name without its stars: «Steckenpferd ★★» is a «Steckenpferd». */
function plain(name: string): string {
  return name.replace(/ ★+$/, '');
}

/**
 * The gadgets a banner stands for: what the achievement gives the first time; of the stars the gadget of the last
 * one she has, or of the first one while she has none; and of the opponents only the ones of this banner: what its
 * season gives for as many wins as she has, the newest first. An opponent set up for its season gives only its own,
 * the plain gadget is for every other opponent and season (E-232, E-254).
 */
export function gadgetsFor(a: Achievement, stars: number, subject?: string, season?: number, wins = 1): MascotItemId[] {
  const star = Math.max(1, stars);
  const own = opponentGadgets(a, subject, season);
  const won = own.filter((g) => (g.win ?? 1) <= Math.max(1, wins)).reverse();
  const other = a.items.filter((g) => (g.star ? g.star === star : !g.subject && own.length === 0));
  return [...won, ...other].map((g) => g.item).filter((id) => ITEMS[id]);
}

/** What the next win of the season against this opponent gives, if it is set up to give something (ERR-35). */
export function nextWinGadgets(a: Achievement, subject: string | undefined, season: number | undefined, wins: number): MascotItemId[] {
  if (wins < 1) return [];
  return opponentGadgets(a, subject, season)
    .filter((g) => (g.win ?? 1) === wins + 1)
    .map((g) => g.item)
    .filter((id) => ITEMS[id]);
}

/** The gadget the next star gives, if there is one. */
export function nextStarGadget(a: Achievement, stars: number): MascotItemId | null {
  const next = a.items.find((g) => g.star === stars + 1 && ITEMS[g.item]);
  return stars > 0 && next ? next.item : null;
}

/**
 * Everything an achievement gives, in a line: «Landstrasse, Autofisch ★ bis ★★★★★ (pro Stern eines, jedes grösser)».
 * Where the stars give different things, each is named with its stars (E-256).
 */
export function gadgetSummary(a: Achievement): string {
  const known = a.items.filter((g) => ITEMS[g.item]);
  const season = latestSeason(a);
  const opponents = known.filter((g) => g.subject && g.season === season).length;
  const names = known.filter((g) => !g.star && !g.subject).map((g) => ITEMS[g.item].name);
  // With gadgets of single opponents, the plain one is for the others (E-232)
  const parts = opponents > 0 && names.length > 0 ? [TEXTS.gadgets.otherOpponents(names.join(', '))] : names;
  const starred = known.filter((g) => g.star);
  const perStar = [...starred].sort((x, y) => x.star! - y.star!).map((g) => plain(ITEMS[g.item].name));
  if (new Set(perStar).size > 1) parts.push(TEXTS.gadgets.eachStar(perStar));
  else if (perStar.length > 0) parts.push(TEXTS.gadgets.perStar(perStar[0], perStar.length));
  if (opponents > 0 && season) parts.push(TEXTS.gadgets.perOpponent(opponents, seasonName(season)));
  return parts.join(', ');
}
