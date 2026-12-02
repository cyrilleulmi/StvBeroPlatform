import type { AchievementEarned, MascotItemEntry } from '../api/types';
import { Achievement, CATEGORIES, Category, form, Gender, looks } from './catalogue';
import { evaluation } from './catalogue-evaluation';
import { Item, ITEMS, SPOTS } from './mascot-items';
import { Shown, shown } from './model';
import { TEXTS } from './texts';

/**
 * Which achievement gives which gadget (ERR-77), without the page: every achievement with its banner, the gadgets it
 * gives and how it is evaluated. Gadgets of the shop, of the series and the ones everybody has are not part of it.
 */

/** A gadget an achievement gives. */
export interface Reward {
  item: Item;
  /** Where it goes: «Hut», «Hand» … */
  place: string;
  /** The design of a title: worn only while she holds it (ERR-66). */
  whileHeld: boolean;
  /** The star that gives it, for an achievement that counts (ERR-61). */
  star?: number;
  /** The opponent whose beating gives it (ERR-35). */
  subject?: string;
  /** The line under its name: «Hand, 3. Stern», «Hut, Sieg gegen Wild Goose». */
  note: string;
}

export interface RewardRow {
  a: Achievement;
  /** The banner as it hangs once it is earned, with all its stars. */
  banner: Shown;
  /** The names of its other looks. */
  otherNames: string[];
  gadgets: Reward[];
  /** How the platform evaluates it, in a sentence. */
  evaluation: string;
}

export interface RewardGroup {
  category: Category;
  rows: RewardRow[];
}

/** What she would have of it with everything earned: every star, the trophy in her hands. */
function inFull(a: Achievement): Partial<AchievementEarned> {
  if (a.kind === 'STARS') return { count: a.stars.length, value: a.stars[a.stars.length - 1] ?? 0 };
  return { count: 1, holding: a.kind === 'HOLDER' || undefined };
}

/** The gadgets that are got through this achievement: earned with it, or worn for its title. */
function rewardsOf(a: Achievement, entries: readonly MascotItemEntry[]): Reward[] {
  return entries
    .filter((e) => e.achievement === a.id && (e.source === 'ACHIEVEMENT' || e.source === 'TITLE') && ITEMS[e.item])
    .map((e) => {
      const t = TEXTS.rewards;
      const place = SPOTS.find((s) => s.slot === e.slot)?.name ?? '';
      const whileHeld = e.source === 'TITLE';
      const needs = [whileHeld ? t.whileHeld : '', e.star ? t.forStar(e.star) : '', e.subject ? t.forOpponent(e.subject) : ''];
      const note = [place, ...needs].filter((part) => part !== '').join(', ');
      return { item: ITEMS[e.item], place, whileHeld, star: e.star, subject: e.subject, note };
    });
}

/** Every achievement by category, in the order of the catalogue. */
export function rewardGroups(catalogue: readonly Achievement[], entries: readonly MascotItemEntry[], gender: Gender): RewardGroup[] {
  const rows = catalogue.map((a) => ({
    a,
    banner: shown(a, undefined, inFull(a), gender),
    otherNames: looks(a)
      .slice(1)
      .map((look) => form(look.name, gender)),
    gadgets: rewardsOf(a, entries),
    evaluation: evaluation(a.id),
  }));
  return CATEGORIES.map((category) => ({ category, rows: rows.filter((row) => row.a.category === category.id) })).filter(
    (group) => group.rows.length > 0,
  );
}

/** How many achievements the page shows, and how many gadgets they give together. */
export function rewardCount(groups: readonly RewardGroup[]): { achievements: number; gadgets: number } {
  const rows = groups.flatMap((g) => g.rows);
  return { achievements: rows.length, gadgets: rows.reduce((sum, row) => sum + row.gadgets.length, 0) };
}
