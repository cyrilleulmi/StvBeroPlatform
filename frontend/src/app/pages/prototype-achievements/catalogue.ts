/**
 * PROTOTYPE (throwaway): the catalogue of achievements («Errungenschaften») that the design variants and the admin
 * overview show. Nothing here is stored or calculated by the backend; the numbers of the demo person are made up.
 * The question the prototype answers: what should gamification look like, and which achievements do we want?
 */

/** Who switches an achievement on or off: the team (coaches) or the club (admins). */
export type Scope = 'TEAM' | 'CLUB';

export type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

/**
 * `ONCE` earned one time; `REPEAT` earned again and again, the medal counts («×7»); `STACK` a series that grows
 * week by week up to ×100 and falls back to 0; `TIERS` levels at thresholds; `HOLDER` a challenge trophy that one
 * person of the team holds at a time.
 */
export type Kind = 'ONCE' | 'REPEAT' | 'STACK' | 'TIERS' | 'HOLDER';

export type CategoryId = 'answers' | 'presence' | 'team' | 'statistics' | 'driving' | 'start' | 'secret';

export interface Category {
  id: CategoryId;
  name: string;
  hint: string;
  /** A colour of the event variants (`--tag-<tag>`), so that every theme has it. */
  tag: string;
  emoji: string;
}

export interface Achievement {
  id: string;
  category: CategoryId;
  /** Three proposals for the name; the first is the working title. */
  names: [string, string, string];
  /** How to get it, as the player reads it. */
  how: string;
  /** Rules behind it that an admin wants to know. */
  note?: string;
  scope: Scope;
  kind: Kind;
  /** `TIERS` and `STACK`: the thresholds. */
  tiers?: number[];
  /** Names of the tiers, if they have their own. */
  tierNames?: string[];
  /** What the thresholds count: «Wochen», «Trainings» … */
  unit?: string;
  rarity: Rarity;
  /** Hidden until found (easter egg). */
  secret?: boolean;
  /** Proposed as switched off by default. */
  defaultOff?: boolean;
  /** What the platform does not know yet and would have to be built for it. */
  needs?: string;
  icon: string;
  emoji: string;
}

export interface Rank {
  points: number;
  /** Three ladders of names to choose from. */
  names: [string, string, string];
  emoji: string;
}

export const CATEGORIES: Category[] = [
  { id: 'answers', name: 'Antworten', hint: 'Wer pünktlich antwortet, wird belohnt. «Nicht dabei» zählt genauso wie «Dabei».', tag: 'blue', emoji: '✅' },
  { id: 'presence', name: 'Präsenz', hint: 'Für alle, die in der Halle stehen.', tag: 'green', emoji: '💪' },
  { id: 'team', name: 'Gemeinsam', hint: 'Das ganze Team holt sie zusammen. Alle bekommen sie.', tag: 'teal', emoji: '🙌' },
  { id: 'statistics', name: 'Auf dem Feld', hint: 'Aus den Spielen von swiss unihockey und aus Abstimmungen im Team.', tag: 'orange', emoji: '🏑' },
  { id: 'driving', name: 'Fahren', hint: 'Für alle, die das Team an die Spieltage bringen.', tag: 'violet', emoji: '🚗' },
  { id: 'start', name: 'Sammeln', hint: 'Der Einstieg und das grosse Ganze.', tag: 'pink', emoji: '🏆' },
  { id: 'secret', name: 'Geheim', hint: 'Eastereggs. Sie zeigen sich erst, wenn jemand sie gefunden hat.', tag: 'yellow', emoji: '🥚' },
];

export const RANKS: Rank[] = [
  { points: 0, names: ['Ballkind', 'Küken', 'Holz'], emoji: '🐣' },
  { points: 50, names: ['Ersatzbank', 'Hase', 'Bronze'], emoji: '🪑' },
  { points: 150, names: ['Stammkraft', 'Fuchs', 'Silber'], emoji: '👟' },
  { points: 300, names: ['Teamstütze', 'Steinbock', 'Gold'], emoji: '🧱' },
  { points: 500, names: ['Captain', 'Adler', 'Platin'], emoji: '🎖️' },
  { points: 800, names: ['Vereinslegende', 'Löwe', 'Diamant'], emoji: '🏅' },
  { points: 1200, names: ['Hall of Fame', 'Drache', 'Komet'], emoji: '🏛️' },
];

export const RANK_LADDERS = ['Karriere', 'Tierisch', 'Edel'];

export const POINTS: Record<Rarity, number> = { COMMON: 10, RARE: 25, EPIC: 50, LEGENDARY: 100 };

/** Points of one week of the series. */
export const STREAK_WEEK_POINTS = 5;

export const RARITY_NAMES: Record<Rarity, string> = {
  COMMON: 'Alltag',
  RARE: 'Selten',
  EPIC: 'Episch',
  LEGENDARY: 'Legendär',
};

export const KIND_NAMES: Record<Kind, string> = {
  ONCE: 'Einmalig',
  REPEAT: 'Mehrfach, zählt mit',
  STACK: 'Serie bis ×100',
  TIERS: 'Stufen',
  HOLDER: 'Wanderpokal',
};

export const KIND_HINTS: Record<Kind, string> = {
  ONCE: 'Man holt sie einmal und behält sie.',
  REPEAT: 'Man kann sie immer wieder holen. Die Medaille zählt mit: ×2, ×3 …',
  STACK: 'Wächst jede Woche um 1, höchstens bis ×100. Wer eine Frist verpasst, beginnt wieder bei 0.',
  TIERS: 'Wird mit jeder Schwelle wertvoller: Bronze, Silber, Gold …',
  HOLDER: 'Im Team hat sie immer genau eine Person: wer gerade vorne liegt.',
};

export const SCOPE_NAMES: Record<Scope, string> = { TEAM: 'Pro Team', CLUB: 'Pro Verein' };

/** The metals of the tiers, lowest first. */
export const METALS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'comet'] as const;
export type Metal = (typeof METALS)[number];

/** The metal of an achievement without tiers: its rarity. */
export const RARITY_METAL: Record<Rarity, Metal> = {
  COMMON: 'bronze',
  RARE: 'silver',
  EPIC: 'gold',
  LEGENDARY: 'diamond',
};
