/**
 * PROTOTYPE (throwaway): the catalogue of achievements («Errungenschaften») that the design and the admin overview
 * show. Nothing here is stored or calculated by the backend; the numbers of the demo person are made up.
 * The question the prototype answers: what should gamification look like, and which achievements do we want?
 */

/** Who switches an achievement on or off: the team (coaches) or the club (admins). */
export type Scope = 'TEAM' | 'CLUB';

/** `LOELI`: a teasing achievement for something that went wrong. Only in active teams, never in junior teams. */
export type Rarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY' | 'LOELI';

/**
 * `ONCE` earned one time; `REPEAT` earned again and again without an end, the banner counts («×7»); `STARS` counts
 * as well and shows a star per threshold; `HOLDER` a challenge trophy that one person of the team holds at a time.
 */
export type Kind = 'ONCE' | 'REPEAT' | 'STARS' | 'HOLDER';

/** How often at most an achievement that repeats is earned. */
export type Limit = 'EVENT' | 'WEEK' | 'MONTH' | 'MATCH' | 'MATCH_DAY' | 'SEASON' | 'YEAR';

/** The gender of the person (`person.gender`, optional): which form of a name she or he reads. `X`: not entered. */
export type Gender = 'F' | 'M' | 'X';

/** A junior team gets tamer looks by default and no «Löli». */
export type Audience = 'ACTIVE' | 'JUNIOR';

/** How an achievement shows: its name and its picture. A team picks one of the looks of an achievement. */
export interface Look {
  /** A name with two forms is written «weiblich / männlich». */
  name: string;
  icon: string;
  emoji: string;
}

/** A made-up team of the prototype, to try what a team picks. */
export interface DemoTeam {
  id: string;
  name: string;
  audience: Audience;
  gender: Gender;
}

export const TEAMS: DemoTeam[] = [
  { id: 'herren', name: 'Herren', audience: 'ACTIVE', gender: 'M' },
  { id: 'damen', name: 'Damen', audience: 'ACTIVE', gender: 'F' },
  { id: 'junioren', name: 'Junioren U14', audience: 'JUNIOR', gender: 'X' },
];

export type CategoryId =
  'answers' | 'presence' | 'team' | 'statistics' | 'tokens' | 'driving' | 'start' | 'secret' | 'loeli';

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
  /** The first look: what active teams get unless they pick another one. */
  name: string;
  /** Further looks, where another name wants another picture. */
  alt?: Look[];
  /** Which look junior teams get by default (0: the first), where the first is cheeky, a brand or pop culture. */
  junior?: number;
  /** Further ideas for the name. */
  more?: string[];
  /** How to get it, as the player reads it. */
  how: string;
  /** Rules behind it that an admin wants to know. */
  note?: string;
  scope: Scope;
  kind: Kind;
  /** `REPEAT` and `STARS`: at most once per … */
  limit?: Limit;
  /** `STARS`: the thresholds, one star each. */
  stars?: number[];
  /** What the thresholds count: «Trainings», «km» … */
  unit?: string;
  rarity: Rarity;
  /** Hidden until found (easter egg). Every «Löli» is hidden. */
  secret?: boolean;
  /** Proposed as switched off by default. */
  defaultOff?: boolean;
  /** What the platform does not know yet and would have to be built for it. */
  needs?: string;
  icon: string;
  emoji: string;
}

/** Every look of an achievement, the first one first. */
export function looks(a: Achievement): Look[] {
  return [{ name: a.name, icon: a.icon, emoji: a.emoji }, ...(a.alt ?? [])];
}

/** The form of a name for a person: «Königin / König» gives «Königin», «König», or both without a gender. */
export function form(text: string, gender: Gender): string {
  const [female, male] = text.split(' / ');
  if (male === undefined || gender === 'X') return text;
  return gender === 'F' ? female : male;
}

export const CATEGORIES: Category[] = [
  { id: 'answers', name: 'Antworten', hint: 'Wer pünktlich antwortet, wird belohnt. «Nicht dabei» zählt genauso wie «Dabei».', tag: 'blue', emoji: '✅' },
  { id: 'presence', name: 'Präsenz', hint: 'Für alle, die in der Halle stehen. Es zählt die Antwort «Dabei», die beim Beginn des Termins steht.', tag: 'green', emoji: '💪' },
  { id: 'team', name: 'Gemeinsam', hint: 'Das ganze Team holt sie zusammen. Alle bekommen sie.', tag: 'teal', emoji: '🙌' },
  { id: 'statistics', name: 'Auf dem Feld', hint: 'Aus den Spielberichten von swiss unihockey. Ohne Tore im Bericht gibt es sie nicht.', tag: 'orange', emoji: '🏑' },
  { id: 'tokens', name: 'Vom Team', hint: 'Nach dem Spieltag wählt das Team den MVP. Danach verteilen alle bis zu drei Tokens.', tag: 'red', emoji: '💌' },
  { id: 'driving', name: 'Fahren', hint: 'Für alle, die das Team an die Spieltage bringen.', tag: 'violet', emoji: '🚗' },
  { id: 'start', name: 'Sammeln', hint: 'Der Einstieg und das grosse Ganze.', tag: 'pink', emoji: '🏆' },
  { id: 'secret', name: 'Geheim', hint: 'Eastereggs. Sie zeigen sich erst, wenn jemand sie gefunden hat.', tag: 'yellow', emoji: '🥚' },
  { id: 'loeli', name: 'Löli', hint: 'Zum Schmunzeln, wenn etwas schiefging. Nur in aktiven Teams, nur für das eigene Team sichtbar und immer geheim.', tag: 'grey', emoji: '🤦' },
];

export const RARITY_NAMES: Record<Rarity, string> = {
  COMMON: 'Alltag',
  RARE: 'Selten',
  EPIC: 'Episch',
  LEGENDARY: 'Legendär',
  LOELI: 'Löli',
};

export const KIND_NAMES: Record<Kind, string> = {
  ONCE: 'Einmalig',
  REPEAT: 'Zählt mit',
  STARS: 'Sterne',
  HOLDER: 'Wanderpokal',
};

export const KIND_HINTS: Record<Kind, string> = {
  ONCE: 'Das gibt es nur einmal: man holt es und behält es.',
  REPEAT: 'Ohne Ende sammelbar. Das Banner zählt mit: ×2, ×3 … Wie oft höchstens, steht bei jeder Errungenschaft.',
  STARS: 'Zählt ebenfalls ohne Ende. Bei jeder Schwelle kommt ein Stern dazu, der Balken zeigt den Weg zum nächsten.',
  HOLDER: 'Im Team hat ihn immer genau eine Person: wer gerade vorne liegt. Das Banner zeigt, ob man ihn jetzt hat und an wie vielen Spieltagen man ihn schon hatte.',
};

export const LIMIT_NAMES: Record<Limit, string> = {
  EVENT: '1× pro Termin',
  WEEK: '1× pro Woche',
  MONTH: '1× pro Monat',
  MATCH: '1× pro Spiel',
  MATCH_DAY: '1× pro Spieltag',
  SEASON: '1× pro Saison',
  YEAR: '1× pro Jahr',
};

export const SCOPE_NAMES: Record<Scope, string> = { TEAM: 'Pro Team', CLUB: 'Pro Verein' };

export const GENDER_NAMES: Record<Gender, string> = { F: 'Spielerin', M: 'Spieler', X: 'Ohne Angabe' };

export const AUDIENCE_NAMES: Record<Audience, string> = { ACTIVE: 'Aktive', JUNIOR: 'Junioren' };
