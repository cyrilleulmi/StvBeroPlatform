import type { AchievementCatalogueEntry, AchievementId, Audience } from '@stv/api/types';

/**
 * The achievements («Errungenschaften», ERR) as the user interface shows them: categories, names, icons and
 * descriptions. What decides about an achievement (who switches it on, how often it is earned, the stars) comes
 * from the backend (`GET /api/achievements/catalogue`); the texts live here.
 */

/** Who switches an achievement on or off: the team (coaches) or the club (admins). */
export type Scope = AchievementCatalogueEntry['scope'];

/** `LOELI`: a teasing achievement for something that went wrong. Off until the coaches of a team switch it on. */
export type Rarity = AchievementCatalogueEntry['rarity'];

/**
 * `ONCE` earned one time; `REPEAT` earned again and again, the banner counts («×7»); `STARS` counts as well and
 * shows a star per threshold; `HOLDER` a challenge trophy for whoever leads.
 */
export type Kind = AchievementCatalogueEntry['kind'];

/** What a person is in a team: some achievements are for its coaches only, some for its players only (ERR-30). */
export type Role = NonNullable<AchievementCatalogueEntry['earnedBy']>;

/** How often at most an achievement that repeats is earned: a text for the reader, the backend decides. */
export type Limit = 'EVENT' | 'WEEK' | 'MONTH' | 'MATCH' | 'MATCH_DAY' | 'SEASON' | 'YEAR';

/** The gender of the person (`person.gender`, optional): which form of a name she or he reads. */
export type Gender = 'FEMALE' | 'MALE' | null | undefined;

/** How an achievement shows: its name and its picture. A team picks one of the looks of an achievement. */
export interface Look {
  /** A name with two forms is written «weiblich / männlich». */
  name: string;
  icon: string;
  emoji: string;
}

export type CategoryId =
  'answers' | 'presence' | 'team' | 'statistics' | 'tokens' | 'driving' | 'coaching' | 'start' | 'secret' | 'loeli';

export interface Category {
  id: CategoryId;
  name: string;
  hint: string;
  /** A colour of the event variants (`--tag-<tag>`), so that every theme has it. */
  tag: string;
}

/** The texts of an achievement. */
export interface Info {
  id: AchievementId;
  category: CategoryId;
  /** The first look: what active teams get unless they pick another one. The last one is the default of junior teams. */
  name: string;
  /** Further looks, where another name wants another picture. */
  alt?: readonly Look[];
  /** Further ideas for the name, for whoever writes an own one. */
  more?: readonly string[];
  /** How to get it, as the player reads it. */
  how: string;
  /** Rules behind it that coaches and admins want to know. */
  note?: string;
  limit?: Limit;
  /** What the stars count: «Trainings», «km» … */
  unit?: string;
  icon: string;
  emoji: string;
}

/** An achievement: its texts and what the backend decides about it. */
export interface Achievement extends Info {
  scope: Scope;
  kind: Kind;
  rarity: Rarity;
  /** `STARS`: the thresholds, one star each. */
  stars: number[];
  /** `STARS`: the rarity and the points of each star; all stars are always legendary (E-235). */
  starRarities: Rarity[];
  starPoints: number[];
  /** Hidden until found. Every «Löli» is hidden. */
  secret: boolean;
  /** `false`: in the catalogue, but the platform cannot award it yet. */
  computed: boolean;
  enabledByDefault: boolean;
  /** What every award of it gives; below zero for a «Löli» (ERR-36). */
  points: number;
  /**
   * The gadgets of the mascot it gives, at least one (ERR-61); a rare one also a friend or an animation, one that
   * counts one per star, a beaten opponent of this season one of its own (ERR-35).
   */
  items: AchievementCatalogueEntry['items'];
  /** It wanders and stands on the shelf of trophies while it is held: the challenge trophies and the MVP (ERR-64). */
  trophy: boolean;
  /** The role in the team that can earn it; without one every member can (ERR-30). */
  earnedBy?: Role;
}

/** Every look of an achievement, the first one first. */
export function looks(a: Info): Look[] {
  return [{ name: a.name, icon: a.icon, emoji: a.emoji }, ...(a.alt ?? [])];
}

/** The form of a name for a person: «Königin / König» gives «Königin», «König», or both without a gender. */
export function form(text: string, gender: Gender): string {
  const [female, male] = text.split(' / ');
  if (male === undefined || !gender) return text;
  return gender === 'FEMALE' ? female : male;
}

/** The texts with what the backend says about each achievement; what the backend does not know is left out. */
export function achievements(infos: readonly Info[], entries: AchievementCatalogueEntry[]): Achievement[] {
  const byId = new Map(entries.map((e) => [e.achievement, e]));
  return infos.flatMap((info) => {
    const entry = byId.get(info.id);
    if (!entry) return [];
    const { scope, kind, rarity, stars, starRarities, starPoints, secret, computed, enabledByDefault, points, items, trophy, earnedBy } = entry;
    return [{ ...info, scope, kind, rarity, stars, starRarities, starPoints, secret, computed, enabledByDefault, points, items, trophy, earnedBy }];
  });
}

export const CATEGORIES: Category[] = [
  { id: 'answers', name: 'Antworten', hint: 'Wer pünktlich antwortet, wird belohnt. «Nicht dabei» zählt genauso wie «Dabei».', tag: 'blue' },
  { id: 'presence', name: 'Präsenz', hint: 'Für alle, die in der Halle stehen. Es zählt die Antwort «Dabei»; wo die Anwesenheit erfasst wird, zählt diese.', tag: 'green' },
  { id: 'team', name: 'Gemeinsam', hint: 'Das ganze Team holt sie zusammen. Alle, die dabei waren, bekommen sie.', tag: 'teal' },
  { id: 'statistics', name: 'Auf dem Feld', hint: 'Aus den Spielberichten von swiss unihockey. Ohne Tore im Bericht gibt es sie nicht.', tag: 'orange' },
  { id: 'tokens', name: 'Vom Team', hint: 'Nach dem Spieltag wählt das Team den MVP und verteilt bis zu drei Tokens. Jedes Token ist auch ein Wanderpokal: er steht bei der Person, die es in dieser Saison am häufigsten bekommen hat.', tag: 'red' },
  { id: 'driving', name: 'Fahren', hint: 'Für alle, die das Team an die Spieltage bringen.', tag: 'violet' },
  { id: 'coaching', name: 'Coachen', hint: 'Für alle, die ein Training oder ein Spiel leiten: die Coaches, und wer für sie einspringt.', tag: 'teal' },
  { id: 'start', name: 'Sammeln', hint: 'Der Einstieg und das grosse Ganze.', tag: 'pink' },
  { id: 'secret', name: 'Geheim', hint: 'Eastereggs. Sie zeigen sich erst, wenn du sie gefunden hast.', tag: 'yellow' },
  { id: 'loeli', name: 'Löli', hint: 'Zum Schmunzeln, wenn etwas schiefging. Immer geheim, und jeder kostet Punkte.', tag: 'grey' },
];

export const RARITY_NAMES: Record<Rarity, string> = {
  COMMON: 'Alltag',
  RARE: 'Selten',
  EPIC: 'Episch',
  LEGENDARY: 'Legendär',
  LOELI: 'Löli',
};

/** How the banner shows the rarity beside its colour: the metal of hem and frame, and the dots in the hem (E-235). */
export const RARITY_SIGNS: Partial<Record<Rarity, string>> = {
  COMMON: 'Stoffsaum',
  RARE: 'Saum in Bronze, ein Punkt',
  EPIC: 'Saum und Rand in Silber, zwei Punkte',
  LEGENDARY: 'Saum und Rand in Gold, drei Punkte, es glänzt',
};

/** The rarities a banner can have, the most common first. */
export const RARITIES: Rarity[] = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'];

/** «Alltag» for the first star … «Legendär» for all of them: the rarity of a banner with stars (E-235). */
export function rarityOf(a: Pick<Achievement, 'kind' | 'rarity' | 'starRarities'>, stars: number): Rarity {
  return a.kind === 'STARS' ? (a.starRarities[Math.max(1, stars) - 1] ?? a.rarity) : a.rarity;
}

/** The points of the last star she has, or of the first one before that; of any other kind what every award gives. */
export function pointsOf(a: Pick<Achievement, 'kind' | 'points' | 'starPoints'>, stars: number): number {
  return a.kind === 'STARS' ? (a.starPoints[Math.max(1, stars) - 1] ?? a.points) : a.points;
}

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
  HOLDER: 'Im Team hat ihn, wer gerade vorne liegt. Er steht im Pokalregal: dort sieht man, ob man ihn jetzt hat und wie oft man ihn schon hatte.',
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

/** Who alone can earn an achievement, where not everybody can. */
export const ROLE_NAMES: Record<Role, string> = { COACH: 'Nur für Coaches', PLAYER: 'Nur für Spielerinnen und Spieler' };

export const SCOPE_NAMES: Record<Scope, string> = { TEAM: 'Pro Team', CLUB: 'Pro Verein' };

export const AUDIENCE_NAMES: Record<Audience, string> = { ACTIVE: 'Aktive Teams', JUNIOR: 'Juniorenteams' };
