import type {
  AchievementEarned,
  AchievementNews,
  AchievementSetting,
  AnswerSeries,
  OpponentTitle,
} from '@stv/api/types';
import { Achievement, CATEGORIES, Category, form, Gender, looks, pointsOf, Rarity, RARITY_NAMES, rarityOf, Role, Scope } from './catalogue';
import { opponentIcon } from './opponents';
import { LEVELS, TOP_LEVEL } from './series';

/** An achievement as the banners show it for a person. */
export interface Shown {
  a: Achievement;
  /** Unique among what a person sees: the achievement, and the season and the opponent for a beaten one. */
  key: string;
  /** The beaten opponent this banner is for (ERR-35). */
  subject?: string;
  /** The season this banner of a beaten opponent is of, as the year it begins in: its wins count per season. */
  season?: number;
  name: string;
  /** The name with soft hyphens, for narrow fields. */
  label: string;
  /** The picture of the look that applies. */
  icon: string;
  emoji: string;
  /** How rare it is as it hangs: with stars the rarity of the last star she has (E-235). */
  rarity: Rarity;
  /** The points of that: what an award of it gives, with stars what the last star gave. */
  points: number;
  earned: boolean;
  /** A secret one that is not found yet: shown as «???». */
  hidden: boolean;
  /** How often it was earned; a trophy: how often she got it; a token: how many tokens she got. */
  count: number;
  /** `STARS`: what was counted and how many stars that gives. A token: the tokens of this season (ERR-46). */
  value: number;
  /** A challenge trophy: the days she has had it in the current season (ERR-64). */
  days: number;
  stars: number;
  /** She holds it right now: a challenge trophy, or the title of the MVP. */
  held: boolean;
  /** How many awards of it she has not looked at yet: it is marked as new (ERR-54). */
  fresh: number;
  /** «×12» for what counts. */
  badge: string | null;
  /** On the way to the next star. */
  next: { have: number; at: number; unit: string } | null;
  /** 0 to 1 on the way to `next`. */
  share: number;
  /** «23.11.2026», the last time it was earned. */
  when: string | null;
  category: Category;
}

/** What the banner at the edge of the screen announces. */
export type News =
  | { kind: 'achievement'; id: string; shown: Shown }
  | { kind: 'level'; id: string; change: LevelChange; level: number; title: string }
  /** Points a coach gave (above zero) or took (below zero) by hand, with what she wrote (ERR-86). */
  | { kind: 'points'; id: string; points: number; note: string | null }
  /** Several achievements at once, told as one (ERR-51). */
  | { kind: 'many'; id: string; ids: string[]; count: number; points: number };

/** How many achievements are told one by one; more of them at once are told as one banner (ERR-51). */
export const MOST_ONE_BY_ONE = 3;

/**
 * What to tell of the news that came at once: the series always for itself; the achievements one by one, or as a
 * single banner if there are more than three.
 */
export function toTell(news: readonly News[]): News[] {
  const earned = news.filter((n) => n.kind === 'achievement');
  if (earned.length <= MOST_ONE_BY_ONE) return [...news];
  const many: News = {
    kind: 'many',
    id: `many:${earned[0].id}`,
    ids: earned.map((n) => n.id),
    count: earned.length,
    points: earned.reduce((sum, n) => sum + n.shown.points, 0),
  };
  return [...news.filter((n) => n.kind !== 'achievement'), many];
}

/** The mark on what she earned since she last looked: «Neu», or «3 neu» for several awards (ERR-54). */
export function freshText(fresh: number): string {
  return fresh > 1 ? `${fresh} neu` : 'Neu';
}

/** The ids of the backend a news item stands for. */
export function idsOf(news: News): string[] {
  return news.kind === 'many' ? news.ids : [news.id];
}

/** What happened in the series: a level reached, a level lost, or weeks of the way lost (ERR-12). */
export type LevelChange = 'up' | 'down' | 'back';

const LEVEL_CHANGES: Partial<Record<AchievementNews['kind'], LevelChange>> = {
  LEVEL_UP: 'up',
  LEVEL_DOWN: 'down',
  WEEKS_LOST: 'back',
};

/** «Selten», and for one with stars «Alltag bis Legendär» (E-235). */
export function rarityText(a: Achievement): string {
  const [first, last] = [a.starRarities[0], a.starRarities[a.starRarities.length - 1]];
  return a.kind === 'STARS' && first && first !== last ? `${RARITY_NAMES[first]} bis ${RARITY_NAMES[last]}` : RARITY_NAMES[a.rarity];
}

/** «+25 Punkte» for every award, and for one with stars «+10 bis +100 Punkte» from the first star to the last. */
export function pointsRange(a: Achievement): string {
  const [first, last] = [a.starPoints[0], a.starPoints[a.starPoints.length - 1]];
  return a.kind === 'STARS' && first !== undefined && first !== last ? `+${first} bis ${pointsText(last)}` : pointsText(a.points);
}

/** A banner that shows nothing but a rarity, for the legend above the banners (E-235). */
export function raritySample(rarity: Rarity): Shown {
  const a = {
    id: 'READY', category: CATEGORIES[0].id, name: RARITY_NAMES[rarity], how: '', icon: 'star', emoji: '', scope: 'CLUB', kind: 'ONCE',
    rarity, stars: [], starRarities: [], starPoints: [], secret: false, computed: true, enabledByDefault: true, points: 0, items: [], trophy: false,
  } as Achievement;
  return shown(a, undefined, { count: 1 }, null);
}

/** «+25 Punkte», «−20 Punkte», «+1 Punkt». */
export function pointsText(points: number): string {
  const sign = points < 0 ? '−' : '+';
  return `${sign}${Math.abs(points)} ${Math.abs(points) === 1 ? 'Punkt' : 'Punkte'}`;
}

/** Long words and where they may break (soft hyphen), since browsers rarely hyphenate German on their own. */
const SOFT: [string, string][] = [
  ['Hallenkilometer', 'Hallen­kilometer'],
  ['Senkrechtstarter', 'Senkrecht­starter'],
  ['Schützenkönig', 'Schützen­könig'],
  ['Stimmungskanone', 'Stimmungs­kanone'],
  ['Hallenallergie', 'Hallen­allergie'],
  ['Sammelfieber', 'Sammel­fieber'],
  ['Lebenszeichen', 'Lebens­zeichen'],
  ['turntables', 'turn­tables'],
  ['Torfabrik', 'Tor­fabrik'],
  ['Zuckerpass', 'Zucker­pass'],
  ['Stammgast', 'Stamm­gast'],
];

/** «2026-11-23T06:00:00+01:00» as «23.11.2026». */
function day(iso: string | undefined): string | null {
  if (!iso) return null;
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

/** The name of the banner for a beaten opponent: the own one of the team, else «<Gegner> besiegt». */
export function beatenName(opponent: string, titles: readonly OpponentTitle[]): string {
  return titles.find((t) => t.opponent === opponent)?.title?.trim() || `${opponent} besiegt`;
}

/** The next star and how far the way to it is walked; without a next one the way is done. */
function toNextStar(thresholds: number[], stars: number, value: number, unit: string): Pick<Shown, 'next' | 'share'> {
  const at = thresholds[stars];
  if (at === undefined) return { next: null, share: 1 };
  const from = stars > 0 ? thresholds[stars - 1] : 0;
  return { next: { have: value, at, unit }, share: Math.max(0, Math.min(1, (value - from) / (at - from))) };
}

/**
 * An achievement as a person sees it: with the look and the name that apply (`setting`), what she has of it
 * (`earned`), in her form of the name.
 */
export function shown(
  a: Achievement,
  setting: Pick<AchievementSetting, 'look' | 'name'> | undefined,
  earned: Partial<AchievementEarned> | undefined,
  gender: Gender,
  titles: readonly OpponentTitle[] = [],
): Shown {
  const look = looks(a)[setting?.look ?? 0] ?? looks(a)[0];
  const own = ofOpponent(a, earned);
  const name = own.subject ? beatenName(own.subject, titles) : ownName(look.name, setting, gender);
  const { stars, value, count, has } = counted(a, earned);
  return {
    a,
    key: own.key,
    subject: own.subject,
    season: own.season,
    name,
    label: SOFT.reduce((text, [whole, parts]) => text.replace(whole, parts), name),
    // An opponent set up for its season has a banner of its own (ERR-35)
    icon: own.icon ?? look.icon,
    emoji: look.emoji,
    rarity: rarityOf(a, stars),
    points: pointsOf(a, stars),
    earned: has,
    hidden: a.secret && !has,
    count,
    value,
    days: earned?.days ?? 0,
    stars,
    held: earned?.holding === true,
    fresh: has ? (earned?.fresh ?? 0) : 0,
    badge: badge(a, count),
    ...toNextStar(a.kind === 'STARS' ? a.stars : [], stars, value, a.unit ?? ''),
    when: has ? day(earned?.lastEarnedAt) : null,
    category: CATEGORIES.find((c) => c.id === a.category)!,
  };
}

/** What makes the banner of a beaten opponent one of its own: the opponent, its season, and the icon of its gadget. */
function ofOpponent(a: Achievement, earned: Partial<AchievementEarned> | undefined): Pick<Shown, 'key' | 'subject' | 'season'> & { icon?: string } {
  const subject = earned?.subject;
  if (!subject) return { key: a.id };
  const season = earned?.season;
  return { key: [a.id, ...(season ? [season] : []), subject].join(':'), subject, season, icon: opponentIcon(a, subject, season) };
}

/** «×12» for what was earned more than once; the stars say it themselves. */
function badge(a: Achievement, count: number): string | null {
  return a.kind !== 'STARS' && count > 1 ? `×${count}` : null;
}

/** The own name of the team or the club, else the name of the look, in the form of the person. */
function ownName(lookName: string, setting: Pick<AchievementSetting, 'name'> | undefined, gender: Gender): string {
  return form(setting?.name?.trim() || lookName, gender);
}

/** What a person has of an achievement in numbers: for stars the API counts the stars and gives the value beside. */
function counted(a: Achievement, earned: Partial<AchievementEarned> | undefined) {
  const value = earned?.value ?? 0;
  if (a.kind === 'STARS') {
    const stars = earned?.count ?? 0;
    return { stars, value, count: value, has: stars > 0 };
  }
  const count = earned?.count ?? 0;
  return { stars: 0, value, count, has: count > 0 };
}

/**
 * The banners of a team or of the club: every achievement of this scope that is switched on, in the order of the
 * catalogue. A beaten opponent is a banner of its own in every season; before the first win one «???» stands for all of them.
 * What only another role in the team can earn is left out, unless she has it (ERR-30).
 */
export function board(
  catalogue: readonly Achievement[],
  scope: Scope,
  settings: readonly AchievementSetting[],
  earned: readonly AchievementEarned[],
  gender: Gender,
  titles: readonly OpponentTitle[] = [],
  role?: Role,
): Shown[] {
  return catalogue
    .filter((a) => a.scope === scope)
    .flatMap((a) => {
      const setting = settings.find((s) => s.achievement === a.id);
      if (!setting?.enabled) return [];
      const mine = earned.filter((e) => e.achievement === a.id);
      if (role && a.earnedBy && a.earnedBy !== role && mine.length === 0) return [];
      if (a.id === 'BEATEN' && mine.length > 0) {
        return mine.map((e) => shown(a, setting, e, gender, titles));
      }
      return [shown(a, setting, mine[0], gender)];
    });
}

/**
 * What stands on the shelf of trophies (ERR-64): the challenge trophies. A secret one she never had is left out,
 * so that the shelf does not give it away.
 */
export function onShelf(items: readonly Shown[]): Shown[] {
  return items.filter((s) => s.a.trophy && !s.hidden);
}

/** The trophies as they stand on the shelf: what she holds first, then what she held before, then what she never had. */
export function byState(trophies: readonly Shown[]): Shown[] {
  const rank = (s: Shown): number => (s.held ? 0 : s.earned ? 1 : 2);
  return trophies.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s);
}

/** How many of the trophies stand with her right now, and how many she has held at all. */
export function shelfCount(trophies: readonly Shown[]): { held: number; had: number; all: number } {
  return { held: trophies.filter((s) => s.held).length, had: trophies.filter((s) => s.earned).length, all: trophies.length };
}

/** The banners by category, in the order of the categories; a category without a banner is left out. */
export function byCategory(items: readonly Shown[]): { category: Category; items: Shown[]; earned: number }[] {
  return CATEGORIES.map((category) => {
    const list = items.filter((s) => s.a.category === category.id);
    return { category, items: list, earned: list.filter((s) => s.earned).length };
  }).filter((group) => group.items.length > 0);
}

/** The title of a level in the form of the person. */
export function levelTitle(level: number, gender: Gender): string {
  return form(LEVELS[Math.max(0, Math.min(TOP_LEVEL, level))].title, gender);
}

/** The level of the series with its title and the way to the next one; the next title shows only if it was reached once. */
export function levelView(series: AnswerSeries, gender: Gender) {
  const { level, weeks, best } = series;
  const of = series.weeksToNext ?? null;
  const next =
    of !== null && level < TOP_LEVEL
      ? { level: level + 1, title: level + 1 <= best ? levelTitle(level + 1, gender) : null, of }
      : null;
  return { level, weeks, best, title: levelTitle(level, gender), next, share: next ? Math.min(1, weeks / next.of) : 1 };
}

/** What to announce for a news item of the backend, or `null` for one the frontend has no texts for. */
export function toNews(
  item: AchievementNews,
  catalogue: readonly Achievement[],
  gender: Gender,
  titles: readonly OpponentTitle[] = [],
): News | null {
  if (item.kind === 'POINTS') {
    return { kind: 'points', id: item.id, points: item.points ?? 0, note: item.name ?? null };
  }
  const change = LEVEL_CHANGES[item.kind];
  if (change) {
    const level = item.level ?? 0;
    return { kind: 'level', id: item.id, change, level, title: levelTitle(level, gender) };
  }
  const a = catalogue.find((c) => c.id === item.achievement);
  if (!a) return null;
  const stars = item.kind === 'STAR' ? (item.level ?? 1) : 0;
  const earned: Partial<AchievementEarned> = {
    subject: item.subject,
    season: item.season,
    count: a.kind === 'STARS' ? stars : 1,
    value: a.kind === 'STARS' ? (a.stars[stars - 1] ?? 0) : undefined,
    holding: item.kind === 'TROPHY',
    lastEarnedAt: item.earnedAt,
  };
  return { kind: 'achievement', id: item.id, shown: shown(a, { look: item.look ?? 0, name: item.name }, earned, gender, titles) };
}
