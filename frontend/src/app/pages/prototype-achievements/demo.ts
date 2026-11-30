import { computed, Injectable, signal } from '@angular/core';
import { Achievement, Audience, CATEGORIES, Category, form, Gender } from './catalogue';
import { ACHIEVEMENTS } from './catalogue-list';
import { deadlineMissed, LEVELS, Series, TOP_LEVEL, weekOnTime } from './series';

/**
 * PROTOTYPE (throwaway): the made-up state of the demo person «Kim» and what the visitor of the prototype chose
 * (who Kim is, own names and titles, switched off achievements) and wrote (comments). The choice is kept in the
 * browser only.
 */

/** What Kim has: how often (`count`), what was measured for the stars (`value`), and whether a trophy is held now. */
const DEMO: Record<string, { count?: number; value?: number; held?: boolean; when?: string }> = {
  'week-done': { count: 31, when: '23.11.2026' },
  lightning: { count: 14, when: '02.10.2026' },
  first: { count: 6, when: '19.10.2026' },
  'no-reminder': { count: 2, when: '31.10.2026' },
  planner: { count: 2, when: '04.09.2026' },
  'month-all': { count: 3, when: '31.10.2026' },
  practices: { value: 37, when: '05.11.2026' },
  'season-90': { count: 2, value: 91, when: '30.04.2026' },
  'pre-training': { value: 6, when: '12.11.2026' },
  voluntary: { count: 5, when: '12.11.2026' },
  social: { count: 1, when: '26.09.2026' },
  'full-house': { count: 2, when: '28.10.2026' },
  'all-answered': { count: 4, when: '23.11.2026' },
  'clean-sheet': { count: 1, when: '25.10.2026' },
  'ten-goals': { count: 1, when: '08.11.2026' },
  double: { count: 1, when: '08.11.2026' },
  'top-scorer': { count: 4, held: true, when: '22.11.2026' },
  assists: { count: 2, when: '25.10.2026' },
  hattrick: { count: 1, when: '08.11.2026' },
  'first-goal': { count: 1, when: '20.09.2026' },
  'party-started': { count: 2, when: '22.11.2026' },
  'hot-stick': { value: 3, when: '22.11.2026' },
  mvp: { count: 1, when: '08.11.2026' },
  'token-pass': { count: 3, when: '22.11.2026' },
  'token-mood': { count: 2, when: '22.11.2026' },
  'token-engine': { count: 1, when: '08.11.2026' },
  driver: { count: 4, when: '25.10.2026' },
  kilometres: { value: 320, when: '25.10.2026' },
  ready: { count: 1, when: '24.08.2026' },
  'night-owl': { count: 1, when: '01.11.2026' },
  'yes-no': { count: 2, when: '17.10.2026' },
  'last-one': { count: 1, when: '31.10.2026' },
};

/** An achievement as the design shows it for the demo person. */
export interface Shown {
  a: Achievement;
  name: string;
  /** The name with soft hyphens, for narrow fields. */
  label: string;
  earned: boolean;
  /** A secret one that is not found yet: shown as «???». */
  hidden: boolean;
  /** How often it was earned; a trophy: on how many match days it was held. */
  count: number;
  /** `STARS`: what was measured, how many stars that gives, and the name of the highest one. */
  value: number;
  stars: number;
  starName: string | null;
  /** The names of all stars, if they have their own. */
  starNames: string[];
  /** `HOLDER`: Kim has it right now. */
  held: boolean;
  /** «×12» for what counts. */
  badge: string | null;
  /** On the way to the next star. */
  next: { have: number; at: number; unit: string } | null;
  /** 0 to 1 on the way to `next`. */
  share: number;
  when: string | null;
  category: Category;
}

/** What the banner at the edge of the screen announces. */
export type News =
  | { kind: 'achievement'; shown: Shown }
  | { kind: 'level'; up: boolean; level: number; title: string };

/** Long words and where they may break (soft hyphen), since browsers rarely hyphenate German on their own. */
const SOFT: [string, string][] = [
  ['Hallenkilometer', 'Hallen­kilometer'],
  ['Stehaufmännchen', 'Stehauf­männchen'],
  ['Senkrechtstarter', 'Senkrecht­starter'],
  ['Schützenkönig', 'Schützen­könig'],
  ['Stimmungskanone', 'Stimmungs­kanone'],
  ['Hallenallergie', 'Hallen­allergie'],
  ['Sammelfieber', 'Sammel­fieber'],
];

const STORE = 'stv-prototype-achievements-2';

/** The key of the comment that belongs to no achievement, and of the one about the series. */
export const GENERAL = '*';
export const SERIES = 'serie';

interface Choice {
  gender: Gender;
  audience: Audience;
  /** Own names per audience, by the ID of the achievement. */
  names: Record<Audience, Record<string, string>>;
  /** Own titles of the levels of the series, by level. */
  titles: Record<number, string>;
  off: string[];
  comments: Record<string, string>;
}

function fresh(): Choice {
  return {
    gender: 'F',
    audience: 'ACTIVE',
    names: { ACTIVE: {}, JUNIOR: {} },
    titles: {},
    off: ACHIEVEMENTS.filter((a) => a.defaultOff).map((a) => a.id),
    comments: {},
  };
}

function stored(): Choice {
  try {
    return { ...fresh(), ...(JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<Choice> | null) };
  } catch {
    return fresh();
  }
}

const START: Series = { level: 7, weeks: 3 };

@Injectable({ providedIn: 'root' })
export class PrototypeState {
  private readonly choice = signal<Choice>(stored());
  /** Earned while playing with the prototype. */
  private readonly extra = signal<Record<string, number>>({});

  readonly gender = computed(() => this.choice().gender);
  readonly audience = computed(() => this.choice().audience);
  readonly comments = computed(() => this.choice().comments);
  readonly series = signal<Series>(START);

  /** Everything, also what is switched off: the admin overview. */
  readonly all = computed(() => ACHIEVEMENTS.map((a) => this.shown(a)));
  /** What players see: without what is switched off, and in a junior team without the «Löli». */
  readonly visible = computed(() =>
    this.all().filter((s) => !this.isOff(s.a.id) && (this.audience() === 'ACTIVE' || s.a.rarity !== 'LOELI')),
  );
  readonly earned = computed(() => this.visible().filter((s) => s.earned));

  readonly byCategory = computed(() =>
    CATEGORIES.map((category) => {
      const items = this.visible().filter((s) => s.a.category === category.id);
      return { category, items, earned: items.filter((s) => s.earned).length };
    }).filter((group) => group.items.length > 0),
  );

  /** The level of the series, its title and the way to the next one. */
  readonly level = computed(() => {
    const { level, weeks } = this.series();
    const next = level < TOP_LEVEL ? { level: level + 1, title: this.title(level + 1), of: LEVELS[level + 1].step } : null;
    return { level, weeks, title: this.title(level), next, share: next ? weeks / next.of : 1 };
  });

  /** The title of a level for the demo person: the own one, else the proposed one in her or his form. */
  title(level: number): string {
    return form(this.choice().titles[level]?.trim() || LEVELS[level].title, this.gender());
  }

  ownTitle(level: number): string {
    return this.choice().titles[level] ?? '';
  }

  /** The name as an audience reads it, before the form of the person is picked. */
  nameFor(a: Achievement, audience: Audience): string {
    const own = this.choice().names[audience][a.id]?.trim();
    return own || (audience === 'JUNIOR' ? (a.junior ?? a.name) : a.name);
  }

  ownName(id: string, audience: Audience): string {
    return this.choice().names[audience][id] ?? '';
  }

  isOff(id: string): boolean {
    return this.choice().off.includes(id);
  }

  toggle(id: string): void {
    this.update((c) => ({ ...c, off: c.off.includes(id) ? c.off.filter((o) => o !== id) : [...c.off, id] }));
  }

  setGender(gender: Gender): void {
    this.update((c) => ({ ...c, gender }));
  }

  setAudience(audience: Audience): void {
    this.update((c) => ({ ...c, audience }));
  }

  rename(id: string, audience: Audience, name: string): void {
    this.update((c) => ({ ...c, names: { ...c.names, [audience]: { ...c.names[audience], [id]: name } } }));
  }

  retitle(level: number, title: string): void {
    this.update((c) => ({ ...c, titles: { ...c.titles, [level]: title } }));
  }

  /** An empty comment is none. */
  comment(id: string, text: string): void {
    this.update((c) => {
      const comments = { ...c.comments, [id]: text };
      if (!text.trim()) delete comments[id];
      return { ...c, comments };
    });
  }

  /** One more of it, as if Kim had just earned it: the next star, or one more on the counter. */
  earn(id: string): Shown {
    const a = ACHIEVEMENTS.find((x) => x.id === id)!;
    const value = this.value(a);
    const toNextStar = (a.stars?.find((t) => t > value) ?? value + 1) - value;
    this.extra.update((e) => ({ ...e, [id]: (e[id] ?? 0) + (a.kind === 'STARS' && !a.limit ? toNextStar : 1) }));
    return this.shown(a);
  }

  /** A week of the series: on time, or a deadline missed. Says what to announce, if the level changed. */
  week(onTime: boolean): News | null {
    const before = this.series().level;
    this.series.update((s) => (onTime ? weekOnTime(s) : deadlineMissed(s)));
    const level = this.series().level;
    return level === before ? null : { kind: 'level', up: level > before, level, title: this.title(level) };
  }

  /** Back to the made-up state. */
  resetPlay(): void {
    this.extra.set({});
    this.series.set(START);
  }

  /** What the stars measure. Stars that are awarded per season keep their value and count the seasons instead. */
  private value(a: Achievement): number {
    if (a.id === 'collector') return this.collected();
    return (DEMO[a.id]?.value ?? 0) + (a.limit ? 0 : (this.extra()[a.id] ?? 0));
  }

  private shown(a: Achievement): Shown {
    const thresholds = a.kind === 'STARS' ? (a.stars ?? []) : [];
    const value = this.value(a);
    const stars = thresholds.filter((t) => value >= t).length;
    // Stars awarded per season count the seasons; the other stars have no counter besides what they measure
    const counted = a.kind !== 'STARS' || !!a.limit;
    const count = counted ? this.count(a.id) : value;
    const earned = a.kind === 'STARS' ? stars > 0 : count > 0;
    const starNames = this.starNames(a);
    const starName = starNames[stars - 1] ?? null;
    const name = starName ?? form(this.nameFor(a, this.audience()), this.gender());
    return {
      a,
      name,
      label: SOFT.reduce((text, [whole, parts]) => text.replace(whole, parts), name),
      earned,
      hidden: !!a.secret && !earned,
      count,
      value,
      stars,
      starName,
      starNames,
      held: a.kind === 'HOLDER' && this.held(a.id),
      badge: earned && counted && count > 1 ? `×${count}` : null,
      ...toNextStar(thresholds, stars, value, a.unit ?? ''),
      when: earned ? this.when(a.id) : null,
      category: CATEGORIES.find((c) => c.id === a.category)!,
    };
  }

  private count(id: string): number {
    return (DEMO[id]?.count ?? 0) + (this.extra()[id] ?? 0);
  }

  private held(id: string): boolean {
    return !!DEMO[id]?.held || !!this.extra()[id];
  }

  private when(id: string): string | null {
    return this.extra()[id] ? 'heute' : (DEMO[id]?.when ?? null);
  }

  private starNames(a: Achievement): string[] {
    const names = this.audience() === 'JUNIOR' ? (a.juniorStarNames ?? a.starNames) : a.starNames;
    return (names ?? []).map((name) => form(name, this.gender()));
  }

  /** How many different achievements Kim has, without the collector itself. */
  private collected(): number {
    return ACHIEVEMENTS.filter((a) => a.id !== 'collector' && !this.isOff(a.id) && !!DEMO[a.id]).length;
  }

  private update(change: (choice: Choice) => Choice): void {
    this.choice.update(change);
    try {
      localStorage.setItem(STORE, JSON.stringify(this.choice()));
    } catch {
      // Without storage the choice lasts until the page is loaded again
    }
  }
}

/** The next star and how far the way to it is walked; without a next one the way is done. */
function toNextStar(thresholds: number[], stars: number, value: number, unit: string): Pick<Shown, 'next' | 'share'> {
  const at = thresholds[stars];
  if (at === undefined) return { next: null, share: 1 };
  const from = stars > 0 ? thresholds[stars - 1] : 0;
  return { next: { have: value, at, unit }, share: Math.max(0, Math.min(1, (value - from) / (at - from))) };
}

/** What «Neue Errungenschaft» shows, one after the other: a counter, a star, the vote, a secret one, a «Löli». */
export const CELEBRATIONS = ['week-done', 'practices', 'mvp', 'carnival', 'german-rail', 'goal-record'];
