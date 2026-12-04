import type { MascotItemId } from '../api/types';
import type { Achievement } from './catalogue';

/**
 * The beaten opponents of this season that have a gadget (ERR-35): each has a banner of its own to collect, with an
 * icon that fits its gadget. Which opponent gives which gadget, the backend says; every other opponent has the plain
 * banner of «<Gegner> besiegt».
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

/** The gadget beating this opponent gives, the first of them if it gives several, if it is one of this season with gadgets of its own. */
export function opponentGadget(a: Achievement, subject: string | undefined): MascotItemId | undefined {
  return a.items.find((g) => sameOpponent(g.subject, subject))?.item;
}

/** The icon of the banner of this opponent, or nothing for the plain banner. */
export function opponentIcon(a: Achievement, subject: string | undefined): string | undefined {
  const gadget = opponentGadget(a, subject);
  return gadget ? OPPONENT_ICONS[gadget] : undefined;
}
