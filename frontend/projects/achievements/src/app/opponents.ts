import type { MascotItemId } from '@stv/api/types';
import type { Achievement } from './catalogue';

/** A gadget an achievement gives, as the catalogue lists it. */
type Gadget = Achievement['items'][number];

/**
 * The beaten opponents of a season that have gadgets (ERR-35): each has a banner of its own to collect, with an icon
 * that fits the gadget of its first win. Which opponent gives which gadget in which season, the backend says; every
 * other opponent has the plain banner of «<Gegner> besiegt».
 */
export const OPPONENT_ICONS: Partial<Record<MascotItemId, string>> = {
  DEFUSED_CHILI: 'chili',
  PAPER_BOAT: 'paper-boat',
  PLUSH_MARMOT: 'mountain',
  LAUREL_WREATH: 'swords',
  DEVIL_HORNS: 'trident',
  SECRET_RECIPE: 'cheese',
  APPENZELLER: 'cheese',
  DOWN_SIGN: 'arrow-big-down',
  BROKEN_CHAIN: 'unlink',
  TAME_VIPER: 'snake',
  SUN_MASK: 'goose',
  FEATHER_HEADDRESS: 'headdress',
  GOODNIGHT_KISS: 'moon-star',
  LAKE_LUCERNE: 'moon-star',
  GARDEN_FENCE: 'house',
  PENGUIN: 'snowflake',
  EAGLE_FEATHER: 'feather',
  SLEDGE: 'trending-down',
  COW_FISH: 'fish',
};

/** The name of an opponent as it is compared: upper and lower case and blanks at the ends do not matter. */
export function sameOpponent(a: string | undefined, b: string | undefined): boolean {
  return a !== undefined && b !== undefined && a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** A season as it is said: «2026/27» for the one that begins in 2026. */
export function seasonName(season: number): string {
  return `${season}/${String((season + 1) % 100).padStart(2, '0')}`;
}

/** The newest season that has gadgets for its opponents, if there is one. */
export function latestSeason(a: Achievement): number | undefined {
  const seasons = a.items.flatMap((g) => (g.subject && g.season ? [g.season] : []));
  return seasons.length > 0 ? Math.max(...seasons) : undefined;
}

/**
 * The gadgets set up for this opponent in a season, the ones of the first win first; nothing for an opponent or a
 * season nobody set up. Without a season: of the newest one that knows this opponent.
 */
export function opponentGadgets(a: Achievement, subject: string | undefined, season?: number): Gadget[] {
  const own = a.items.filter((g) => sameOpponent(g.subject, subject));
  const of = season ?? Math.max(0, ...own.map((g) => g.season ?? 0));
  return own.filter((g) => (g.season ?? 0) === of).sort((x, y) => (x.win ?? 1) - (y.win ?? 1));
}

/** The first gadget the first win against this opponent gives in that season, if the opponent is set up for it. */
export function opponentGadget(a: Achievement, subject: string | undefined, season?: number): MascotItemId | undefined {
  return opponentGadgets(a, subject, season)[0]?.item;
}

/** The icon of the banner of this opponent in that season, or nothing for the plain banner. */
export function opponentIcon(a: Achievement, subject: string | undefined, season?: number): string | undefined {
  const gadget = opponentGadget(a, subject, season);
  return gadget ? OPPONENT_ICONS[gadget] : undefined;
}
