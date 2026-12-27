import type { AchievementEarned, MascotItemEntry, OpponentTitle } from '@stv/api/types';
import { Achievement, CATEGORIES, Category, form, Gender, looks } from './catalogue';
import { evaluation } from './catalogue-evaluation';
import type { Shape } from './mascot-art';
import { Item, ITEMS, SPOTS } from './mascot-items';
import { trophyOf } from './mascot-shelf';
import { Shown, shown } from './model';
import { seasonName } from './opponents';
import { TEXTS } from './texts';

/**
 * Which achievement gives which gadget (ERR-77), without the page: every achievement with its banner, the gadgets it
 * gives, the challenge trophy it is, and how it is evaluated. Gadgets of the shop, of the series and the ones everybody has are not part of it.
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
  /** The win of the season against that opponent that gives it: the first or the second. */
  win?: number;
  /** The line under its name: «Hand, 3. Stern», «Hut, 1. Sieg gegen Wild Goose». */
  note: string;
}

/** The opponents of a team with the names the team gave their beating (ERR-35). */
export interface TeamOpponents {
  team: string;
  opponents: readonly OpponentTitle[];
}

export interface RewardRow {
  a: Achievement;
  /** Unique on the page: the achievement, and for the banner of an opponent its gadget («BEATEN-SUN_MASK»). */
  key: string;
  /** How to get it. */
  how: string;
  /** The beaten opponent this row is for (ERR-35). */
  subject?: string;
  /** The season the opponent is set up for, as the year it begins in. */
  season?: number;
  /** The teams that play this opponent. */
  teams: string[];
  /** The banner as it hangs once it is earned, with all its stars. */
  banner: Shown;
  /** The names of its other looks. */
  otherNames: string[];
  /** The challenge trophy as it stands on the shelf (ERR-64), for an achievement that is one. */
  trophy: Shape[] | null;
  gadgets: Reward[];
  /** How the platform evaluates it, in a sentence. */
  evaluation: string;
}

export interface RewardGroup {
  category: Category;
  rows: RewardRow[];
}

/** What she would have of it with everything earned: every star, the trophy in her hands. */
export function inFull(a: Achievement): Partial<AchievementEarned> {
  if (a.kind === 'STARS') return { count: a.stars.length, value: a.stars[a.stars.length - 1] ?? 0 };
  return { count: 1, holding: a.kind === 'HOLDER' || undefined };
}

/**
 * The gadgets that are got through this achievement: earned with it, or worn for its title. With `subject` only the
 * gadgets of that opponent in that season, the ones of the first win first; without it everything but the gadgets of
 * single opponents.
 */
function rewardsOf(a: Achievement, entries: readonly MascotItemEntry[], subject?: string, season?: number): Reward[] {
  // The plain gadget of a beaten opponent is for the opponents without one of their own (E-232)
  const someOwn = entries.some((e) => e.achievement === a.id && e.subject);
  return entries
    .filter((e) => e.achievement === a.id && (e.source === 'ACHIEVEMENT' || e.source === 'TITLE') && ITEMS[e.item])
    .filter((e) => e.subject === subject && (!subject || e.season === season))
    .sort((x, y) => (x.win ?? 1) - (y.win ?? 1))
    .map((e) => {
      const t = TEXTS.rewards;
      const place = SPOTS.find((s) => s.slot === e.slot)?.name ?? '';
      const whileHeld = e.source === 'TITLE';
      const needs = [whileHeld ? t.whileHeld : '', e.star ? t.forStar(e.star) : '', e.subject ? t.forWin(e.win ?? 1, e.subject) : someOwn && !e.star ? t.forOtherOpponent : ''];
      const note = [place, ...needs].filter((part) => part !== '').join(', ');
      return { item: ITEMS[e.item], place, whileHeld, star: e.star, subject: e.subject, win: e.win, note };
    });
}

/** The banners of the opponents that are set up for a season, each a row of its own with what both wins give (ERR-35). */
function opponentRows(a: Achievement, entries: readonly MascotItemEntry[], gender: Gender, teams: readonly TeamOpponents[]): RewardRow[] {
  const first = entries
    .filter((e) => e.achievement === a.id && e.subject && ITEMS[e.item])
    .sort((x, y) => (y.season ?? 0) - (x.season ?? 0) || (x.win ?? 1) - (y.win ?? 1));
  return first
    // One row per opponent and season, named after the first gadget of the first win
    .filter((e, i) => first.findIndex((other) => other.subject === e.subject && other.season === e.season) === i)
    .map((e) => {
      const subject = e.subject!;
      const playing = teams.filter((t) => t.opponents.some((o) => o.opponent === subject));
      const titles = playing.flatMap((t) => t.opponents.filter((o) => o.opponent === subject && o.title));
      return {
        a,
        key: `${a.id}-${e.item}`,
        how: TEXTS.rewards.beat(subject, e.season ? seasonName(e.season) : null),
        subject,
        season: e.season,
        teams: playing.map((t) => t.team),
        banner: shown(a, undefined, { subject, season: e.season, count: 1 }, gender, titles),
        // What another team calls the same win
        otherNames: [...new Set(titles.slice(1).map((o) => o.title!.trim()))].filter((name) => name !== titles[0].title!.trim()),
        trophy: null,
        gadgets: rewardsOf(a, entries, subject, e.season),
        evaluation: evaluation(a.id),
      };
    });
}

/**
 * Every achievement by category, in the order of the catalogue. A beaten opponent that is set up for a season
 * follows «Gegner besiegt» as a row of its own, with the banner of that opponent and the gadgets of both wins.
 */
export function rewardGroups(
  catalogue: readonly Achievement[],
  entries: readonly MascotItemEntry[],
  gender: Gender,
  teams: readonly TeamOpponents[] = [],
): RewardGroup[] {
  const rows = catalogue.flatMap((a): RewardRow[] => [
    {
      a,
      key: a.id,
      how: a.how,
      teams: [],
      banner: shown(a, undefined, inFull(a), gender),
      otherNames: looks(a)
        .slice(1)
        .map((look) => form(look.name, gender)),
      trophy: a.trophy ? trophyOf(a.id) : null,
      gadgets: rewardsOf(a, entries),
      evaluation: evaluation(a.id),
    },
    ...opponentRows(a, entries, gender, teams),
  ]);
  return CATEGORIES.map((category) => ({ category, rows: rows.filter((row) => row.a.category === category.id) })).filter(
    (group) => group.rows.length > 0,
  );
}

/**
 * How many achievements the page shows, how many gadgets and challenge trophies they give together, and how many
 * opponents have a banner of their own.
 */
export function rewardCount(groups: readonly RewardGroup[]): { achievements: number; gadgets: number; trophies: number; opponents: number } {
  const rows = groups.flatMap((g) => g.rows);
  const opponents = rows.filter((row) => row.subject).length;
  return {
    achievements: rows.length - opponents,
    gadgets: rows.reduce((sum, row) => sum + row.gadgets.length, 0),
    trophies: rows.filter((row) => row.trophy).length,
    opponents,
  };
}
