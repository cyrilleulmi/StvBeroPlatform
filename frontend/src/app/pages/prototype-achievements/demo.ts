import { computed, Injectable, signal } from '@angular/core';
import {
  Achievement,
  CATEGORIES,
  Category,
  Metal,
  METALS,
  POINTS,
  Rank,
  RANKS,
  RARITY_METAL,
  STREAK_WEEK_POINTS,
} from './catalogue';
import { ACHIEVEMENTS } from './catalogue-list';

/**
 * PROTOTYPE (throwaway): the made-up state of the demo person «Kim» and what the visitor of the prototype chose
 * (names, switched off achievements, the ladder of ranks) and wrote (a comment per achievement). The choice is kept
 * in the browser only, so that the designs show the chosen names.
 */

/** What Kim has: how often or how many, or simply earned. */
const DEMO: Record<string, { count?: number; earned?: boolean; when?: string }> = {
  'week-done': { count: 31, when: '23.11.2026' },
  streak: { count: 12, when: '23.11.2026' },
  lightning: { count: 14, when: '02.10.2026' },
  first: { count: 6, when: '19.10.2026' },
  'no-reminder': { count: 2, when: '31.10.2026' },
  planner: { count: 2 },
  'month-all': { count: 3, when: '31.10.2026' },
  practices: { count: 37, when: '05.11.2026' },
  'pre-training': { count: 6 },
  voluntary: { count: 5, when: '12.11.2026' },
  social: { count: 1 },
  'full-house': { count: 2, when: '28.10.2026' },
  'all-answered': { count: 4, when: '23.11.2026' },
  'clean-sheet': { count: 1, when: '25.10.2026' },
  'ten-goals': { count: 1, when: '08.11.2026' },
  hattrick: { count: 1, when: '08.11.2026' },
  'first-goal': { earned: true, when: '20.09.2026' },
  driver: { count: 4, when: '25.10.2026' },
  kilometres: { count: 320 },
  ready: { earned: true, when: '24.08.2026' },
  'night-owl': { earned: true, when: '01.11.2026' },
  'yes-no': { earned: true, when: '17.10.2026' },
};

/** An achievement as a design shows it for the demo person. */
export interface Shown {
  a: Achievement;
  name: string;
  /** The name with soft hyphens, for narrow fields. */
  label: string;
  earned: boolean;
  /** A secret one nobody has found yet: shown as «???». */
  hidden: boolean;
  /** How often (`REPEAT`), how long (`STACK`) or how many (`TIERS`). */
  count: number;
  /** How many thresholds are reached. */
  tier: number;
  tierName: string | null;
  metal: Metal | null;
  /** «×12» for what counts. */
  badge: string | null;
  /** On the way to the next threshold. */
  next: { have: number; at: number; unit: string } | null;
  /** 0 to 1 on the way to `next`, 1 without one. */
  share: number;
  points: number;
  when: string | null;
  category: Category;
}

/** Long words and where they may break (soft hyphen), since browsers rarely hyphenate German on their own. */
const SOFT: [string, string][] = [
  ['Trainingsweltmeister', 'Trainings­welt­meister'],
  ['Hallenkilometer', 'Hallen­kilometer'],
  ['Stehaufmännchen', 'Stehauf­männchen'],
  ['Senkrechtstarter', 'Senkrecht­starter'],
  ['Entscheidungsfreudig', 'Entscheidungs­freudig'],
  ['Kilometerfresser', 'Kilometer­fresser'],
  ['Servierkünstler', 'Servier­künstler'],
  ['Schweissperlen', 'Schweiss­perlen'],
  ['Unverwüstlichen', 'Unver­wüstlichen'],
  ['Vereinslegende', 'Vereins­legende'],
];

const STORE = 'stv-prototype-achievements';

interface Choice {
  names: Record<string, number>;
  off: string[];
  ladder: number;
  /** What the visitor wrote about an achievement, by its ID; `GENERAL` for everything else. */
  comments: Record<string, string>;
}

/** The key of the comment that belongs to no achievement. */
export const GENERAL = '*';

function stored(): Choice {
  try {
    const value = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<Choice> | null;
    return {
      names: value?.names ?? {},
      off: value?.off ?? defaultOff(),
      ladder: value?.ladder ?? 0,
      comments: value?.comments ?? {},
    };
  } catch {
    return { names: {}, off: defaultOff(), ladder: 0, comments: {} };
  }
}

function defaultOff(): string[] {
  return ACHIEVEMENTS.filter((a) => a.defaultOff).map((a) => a.id);
}

@Injectable({ providedIn: 'root' })
export class PrototypeState {
  private readonly choice = signal<Choice>(stored());
  /** Earned while playing with the prototype (celebrations, the easter egg of the mascot). */
  private readonly extra = signal<Record<string, number>>({});

  readonly ladder = computed(() => this.choice().ladder);
  readonly names = computed(() => this.choice().names);
  readonly comments = computed(() => this.choice().comments);

  /** Everything, also what is switched off: the admin overview. */
  readonly all = computed(() => ACHIEVEMENTS.map((a) => this.shown(a)));
  /** What players see: without what the team or the club switched off. */
  readonly visible = computed(() => this.all().filter((s) => !this.isOff(s.a.id)));
  readonly earned = computed(() => this.visible().filter((s) => s.earned));
  readonly points = computed(() => this.earned().reduce((sum, s) => sum + s.points, 0));
  readonly streak = computed(() => this.count('streak'));

  readonly rankIndex = computed(() => {
    const points = this.points();
    return RANKS.reduce((at, rank, i) => (points >= rank.points ? i : at), 0);
  });
  readonly rank = computed(() => RANKS[this.rankIndex()]);
  readonly nextRank = computed<Rank | null>(() => RANKS[this.rankIndex() + 1] ?? null);
  /** 0 to 1 on the way to the next rank. */
  readonly rankShare = computed(() => {
    const next = this.nextRank();
    if (!next) return 1;
    const from = this.rank().points;
    return (this.points() - from) / (next.points - from);
  });

  readonly byCategory = computed(() =>
    CATEGORIES.map((category) => {
      const items = this.visible().filter((s) => s.a.category === category.id);
      return { category, items, earned: items.filter((s) => s.earned).length };
    }).filter((group) => group.items.length > 0),
  );

  /** «noch 40 Punkte bis Captain», or `null` at the top. */
  readonly toNextRank = computed(() => {
    const next = this.nextRank();
    return next ? { points: next.points - this.points(), name: this.rankName(next) } : null;
  });

  rankName(rank: Rank): string {
    return rank.names[this.ladder()];
  }

  isOff(id: string): boolean {
    return this.choice().off.includes(id);
  }

  toggle(id: string): void {
    this.update((c) => ({ ...c, off: c.off.includes(id) ? c.off.filter((o) => o !== id) : [...c.off, id] }));
  }

  chooseName(id: string, index: number): void {
    this.update((c) => ({ ...c, names: { ...c.names, [id]: index } }));
  }

  /** An empty comment is none. */
  comment(id: string, text: string): void {
    this.update((c) => {
      const comments = { ...c.comments, [id]: text };
      if (!text.trim()) delete comments[id];
      return { ...c, comments };
    });
  }

  chooseLadder(ladder: number): void {
    this.update((c) => ({ ...c, ladder }));
  }

  /** One more of it, as if Kim had just earned it. */
  earn(id: string): Shown {
    const a = ACHIEVEMENTS.find((x) => x.id === id)!;
    const step = a.tiers && a.kind !== 'STACK' ? Math.max(1, (a.tiers.find((t) => t > this.count(id)) ?? 0) - this.count(id)) : 1;
    this.extra.update((e) => ({ ...e, [id]: (e[id] ?? 0) + step }));
    return this.shown(a);
  }

  /** Back to the made-up state. */
  resetPlay(): void {
    this.extra.set({});
  }

  private count(id: string): number {
    const demo = DEMO[id];
    return (demo?.count ?? (demo?.earned ? 1 : 0)) + (this.extra()[id] ?? 0);
  }

  private shown(a: Achievement): Shown {
    const count = a.id === 'collector' ? this.collected() : this.count(a.id);
    const tiers = a.tiers ?? [];
    const tier = tiers.filter((t) => count >= t).length;
    const earned = tiers.length > 0 ? tier > 0 : count > 0;
    const name = a.names[this.names()[a.id] ?? 0];
    const next = this.next(a, count, tier);
    return {
      a,
      name,
      label: SOFT.reduce((text, [whole, parts]) => text.replace(whole, parts), name),
      earned,
      hidden: !!a.secret && !earned,
      count,
      tier,
      tierName: a.tierNames?.[tier - 1] ?? null,
      metal: earned ? metalOf(a, tier) : null,
      badge: earned && count > 1 && (a.kind === 'REPEAT' || a.kind === 'STACK') ? `×${count}` : null,
      next: next?.step ?? null,
      share: next ? next.share : Number(earned),
      points: earned ? pointsOf(a, count, tier) : 0,
      when: earned ? this.when(a.id) : null,
      category: CATEGORIES.find((c) => c.id === a.category)!,
    };
  }

  /** The next threshold and how far the way to it is walked, or `null` without one. */
  private next(a: Achievement, count: number, tier: number): { step: NonNullable<Shown['next']>; share: number } | null {
    const at = a.tiers?.[tier];
    if (at === undefined) return null;
    const from = tier > 0 ? a.tiers![tier - 1] : 0;
    return {
      step: { have: count, at, unit: a.unit ?? '' },
      share: Math.max(0, Math.min(1, (count - from) / (at - from))),
    };
  }

  private when(id: string): string | null {
    return this.extra()[id] ? 'heute' : (DEMO[id]?.when ?? null);
  }

  /** How many different achievements Kim has, without the collector itself. */
  private collected(): number {
    return ACHIEVEMENTS.filter((a) => {
      if (a.id === 'collector' || this.isOff(a.id)) return false;
      const count = this.count(a.id);
      return a.tiers ? count >= a.tiers[0] : count > 0;
    }).length;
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

/** The metal of an earned achievement: its tier, or its rarity without tiers. */
function metalOf(a: Achievement, tier: number): Metal {
  return a.tiers ? METALS[Math.min(tier, METALS.length) - 1] : RARITY_METAL[a.rarity];
}

/** A series gives points per week, tiers per tier reached, everything else once. */
function pointsOf(a: Achievement, count: number, tier: number): number {
  return a.kind === 'STACK' ? count * STREAK_WEEK_POINTS : POINTS[a.rarity] * Math.max(1, tier);
}

/** What «Feiern» shows, one after the other: a tier, the series, a secret one, a vote. */
export const CELEBRATIONS = ['planner', 'streak', 'buzzer', 'mvp', 'practices'];
