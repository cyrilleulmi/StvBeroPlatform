import type { AchievementEarned, AchievementId, AchievementSetting, AchievementSettings, GivenAward, OpponentTitle, PersonSummary, TeamMemberAwards } from '@stv/api/types';
import { Achievement, CATEGORIES, form, Kind, looks } from './catalogue';
import { pointsRange, shown, Shown } from './model';
import { TEXTS } from './texts';

/**
 * The overview of a team for coaches (ERR-73 to ERR-76, ERR-82 to ERR-85), without the page: what was earned
 * lately, who holds the challenge trophies, how much everybody got in the last four weeks, what every member works
 * on, and what can be given, removed and reset by hand. The backend decides the same again (`ByHandService`); this is what the page shows and offers.
 */

export type Sort = 'name' | 'points';

/** What a coach does with an achievement of a member. */
export type Action = 'give' | 'remove' | 'reset';

/** An achievement a coach can give, under the name the team sees it by. */
export interface Choice {
  id: AchievementId;
  name: string;
  points: string;
  /** How it is earned: decides what giving, removing and resetting mean. */
  kind: Kind;
  /** A token: its trophy follows the tokens (ERR-46). */
  token: boolean;
}

/** The choices of one category. */
export interface ChoiceGroup {
  name: string;
  items: Choice[];
}

/** The settings that apply in a team: its own for what belongs to the team, those of the club for her kind of team. */
export type Applying = ReadonlyMap<AchievementId, AchievementSetting>;

/** What applies in a team for every achievement; empty for a team that is not known. */
export function applying(catalogue: readonly Achievement[], settings: AchievementSettings | null, teamId: string | null): Applying {
  const team = settings?.teams.find((t) => t.team.id === teamId);
  const map = new Map<AchievementId, AchievementSetting>();
  if (!settings || !team) return map;
  const audience = team.junior ? 'JUNIOR' : 'ACTIVE';
  const club = settings.club.find((c) => c.audience === audience)?.settings ?? [];
  for (const a of catalogue) {
    const setting = (a.scope === 'TEAM' ? team.settings : club).find((s) => s.achievement === a.id);
    if (setting) map.set(a.id, setting);
  }
  return map;
}

/** An achievement under the name of the look the team picked, or under the name the team gave it. */
export function choiceOf(a: Achievement, look: number, own: string | undefined | null): Choice {
  const name = own || (looks(a)[look] ?? looks(a)[0]).name;
  return { id: a.id, name: form(name, null), points: pointsRange(a), kind: a.kind, token: a.category === 'tokens' };
}

/**
 * What can be given in a team (ERR-83): every achievement that is switched on (by the team, or by the club for her
 * kind of team), by category; what the team hands out itself («Vom Team») comes first.
 */
export function choicesFor(catalogue: readonly Achievement[], settings: AchievementSettings | null, teamId: string | null): ChoiceGroup[] {
  const apply = applying(catalogue, settings, teamId);
  const items = catalogue.flatMap((a) => {
    const setting = apply.get(a.id);
    return setting?.enabled ? [{ a, choice: choiceOf(a, setting.look, setting.name) }] : [];
  });
  const order = [...CATEGORIES].sort((a, b) => Number(b.id === 'tokens') - Number(a.id === 'tokens'));
  return order
    .map((category) => ({ name: category.name, items: items.filter((i) => i.a.category === category.id).map((i) => i.choice) }))
    .filter((group) => group.items.length > 0);
}

/** As the backend sorts them (by name), or who has the fewest points first: nobody should come off badly. */
export function sortedBy(members: readonly TeamMemberAwards[], sort: Sort): TeamMemberAwards[] {
  return sort === 'points' ? [...members].sort((a, b) => a.points - b.points) : [...members];
}

// ------------------------------------------------------------------ What a member has

/** What a member has of an achievement; several entries for the opponents she beat. */
export function earnedOf(member: TeamMemberAwards, id: AchievementId): AchievementEarned[] {
  return (member.earned ?? []).filter((e) => e.achievement === id);
}

/** What she has of it, for the list a coach picks from: «hat 2×», «hat ★★», «hat ihn»; `null` for nothing. */
export function hasText(choice: Pick<Choice, 'kind' | 'token'>, earned: readonly AchievementEarned[]): string | null {
  const t = TEXTS.byHand;
  const count = earned.reduce((sum, e) => sum + e.count, 0);
  if (choice.kind === 'STARS') return count > 0 ? t.has('★'.repeat(count)) : null;
  if (choice.kind === 'HOLDER' && !choice.token) {
    if (earned.some((e) => e.holding)) return t.holds;
    return count > 0 ? t.held(count) : null;
  }
  return count > 0 ? t.has(`${count}×`) : null;
}

/** There is something to remove: an award that counts. A trophy only while she holds it or has held it. */
export function removable(earned: readonly AchievementEarned[]): boolean {
  return earned.some((e) => e.count > 0);
}

/** There is something to reset: an award, or something counted on the way to the first star. */
export function resettable(choice: Pick<Choice, 'kind'>, earned: readonly AchievementEarned[]): boolean {
  return removable(earned) || (choice.kind === 'STARS' && earned.some((e) => (e.value ?? 0) > 0));
}

/** What the three actions do with this kind of achievement, in a sentence each. */
export function actionHints(choice: Pick<Choice, 'kind' | 'token'>): Record<Action, string> {
  const t = TEXTS.byHand.hints;
  if (choice.token) return t.TOKEN;
  return t[choice.kind];
}

// ------------------------------------------------------------------ What the team shows

/** An award with who got it and the banner it hangs as. */
export interface FeedItem {
  person: PersonSummary;
  award: GivenAward;
  shown: Shown;
}

/** The banner of an award as the team sees it: with the star it is, or as the trophy she holds. */
function bannerOf(a: Achievement, setting: AchievementSetting | undefined, award: GivenAward, titles: readonly OpponentTitle[]): Shown {
  const earned: Partial<AchievementEarned> = { subject: award.subject, count: award.level ?? 1, holding: award.trophy };
  return shown(a, setting, earned, null, titles);
}

/**
 * What the members of a team earned lately (ERR-82), newest first: the newest awards of everybody, in one list.
 * Nobody fills it alone: of one person it takes the newest few. The trophy of a token is told with its token and
 * left out here. A beaten opponent is told with its name, as the team calls that win (`titles`, ERR-35).
 */
export function feed(
  catalogue: readonly Achievement[],
  apply: Applying,
  members: readonly TeamMemberAwards[],
  most = 12,
  each = 3,
  titles: readonly OpponentTitle[] = [],
): FeedItem[] {
  return members
    .flatMap((m) =>
      m.recent
        .filter((award) => !(award.trophy && award.achievement.startsWith('TOKEN_')))
        .slice(0, each)
        .map((award) => ({ person: m.person, award })),
    )
    .sort((a, b) => b.award.earnedAt.localeCompare(a.award.earnedAt))
    .flatMap(({ person, award }) => {
      const a = catalogue.find((c) => c.id === award.achievement);
      return a ? [{ person, award, shown: bannerOf(a, apply.get(a.id), award, titles) }] : [];
    })
    .slice(0, most);
}

/** A challenge trophy of the team with who holds it. */
export interface TrophyRow {
  shown: Shown;
  holders: { person: PersonSummary; detail: string | null }[];
}

/**
 * The challenge trophies of a team that are switched on (ERR-82), with who holds each right now. For the trophy of
 * a token it says how many tokens of this season she holds it with (ERR-46).
 */
export function trophies(catalogue: readonly Achievement[], apply: Applying, members: readonly TeamMemberAwards[]): TrophyRow[] {
  return catalogue
    .filter((a) => a.kind === 'HOLDER' && apply.get(a.id)?.enabled)
    .map((a) => {
      const holders = members.flatMap((m) => {
        const mine = earnedOf(m, a.id).find((e) => e.holding);
        if (!mine) return [];
        return [{ person: m.person, detail: a.category === 'tokens' && mine.value ? TEXTS.shelf.season(mine.value) : null }];
      });
      return { shown: shown(a, apply.get(a.id), { count: holders.length ? 1 : 0, holding: holders.length > 0 }, null), holders };
    })
    .map((row) => ({ ...row, shown: { ...row.shown, hidden: false } }));
}

/** Something a member is on the way to. */
export interface Working {
  key: string;
  name: string;
  /** «42 von 50 Trainings bis zum nächsten Stern». */
  text: string;
  /** 0 to 1 on the way. */
  share: number;
}

/**
 * What a member works on (ERR-82): the next level of her series, and the stars she is closest to, the closest
 * first. What she has not started is left out.
 */
export function workingOn(catalogue: readonly Achievement[], apply: Applying, member: TeamMemberAwards, most = 3): Working[] {
  const list: Working[] = [];
  const series = member.series;
  if (series?.weeksToNext) {
    list.push({
      key: 'series',
      name: TEXTS.byHand.series(series.level + 1),
      text: TEXTS.byHand.weeks(series.weeks, series.weeksToNext),
      share: Math.min(1, series.weeks / series.weeksToNext),
    });
  }
  const stars = catalogue
    .filter((a) => a.kind === 'STARS' && apply.get(a.id)?.enabled)
    .map((a) => shown(a, apply.get(a.id), earnedOf(member, a.id)[0], null))
    .filter((s) => s.next && s.value > 0)
    .sort((a, b) => b.share - a.share)
    .slice(0, most);
  for (const s of stars) {
    list.push({
      key: s.a.id,
      name: s.stars > 0 ? `${s.name} ${'★'.repeat(s.stars)}` : s.name,
      text: TEXTS.byHand.toNext(s.next!.have, s.next!.at, s.next!.unit),
      share: s.share,
    });
  }
  return list;
}

// ------------------------------------------------------------------ The last four weeks

/** She stands out in her team: clearly more than usual, or clearly fewer. */
export type Mark = 'many' | 'few';

/** A member with what she got in the last four weeks. */
export interface LatelyRow {
  person: PersonSummary;
  count: number;
  /** How many of them a coach gave by hand. */
  byHand: number;
  /** What they were, the most frequent first: «4× Kampfsau, 2× Gegner besiegt»; empty for nothing. */
  what: string;
  /** 0 to 1 of the most anybody in the team got. */
  share: number;
  mark: Mark | null;
}

/** The last four weeks of a team: what is usual, and every member who takes part, who got the most first. */
export interface Lately {
  usual: number;
  rows: LatelyRow[];
}

/** What is usual in a team: the median, so that one person with very many or with none does not move it. */
export function usualOf(counts: readonly number[]): number {
  if (counts.length === 0) return 0;
  const sorted = [...counts].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.floor((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Who stands out (ERR-85): «many» with at least three more than usual and at least twice as many, «few» with at
 * least two fewer than usual and at most half as many. In a team of fewer than three nobody stands out.
 */
export function markOf(count: number, usual: number, members: number): Mark | null {
  if (members < 3) return null;
  if (count - usual >= Math.max(3, usual)) return 'many';
  if (usual - count >= Math.max(2, Math.ceil(usual / 2))) return 'few';
  return null;
}

/**
 * How many awards every member got in the last four weeks (ERR-85), who got the most first: so a coach sees who
 * comes off badly and who gets strikingly many. Who takes no part is left out and does not count for what is usual.
 */
export function lately(catalogue: readonly Achievement[], apply: Applying, members: readonly TeamMemberAwards[]): Lately {
  const taking = members.filter((m) => m.takesPart);
  const usual = usualOf(taking.map((m) => m.lately?.awards ?? 0));
  const most = Math.max(1, ...taking.map((m) => m.lately?.awards ?? 0));
  const rows = taking.map((m) => {
    const count = m.lately?.awards ?? 0;
    const what = (m.lately?.by ?? []).flatMap((of) => {
      const a = catalogue.find((c) => c.id === of.achievement);
      const setting = apply.get(of.achievement);
      return a ? [`${of.count}× ${choiceOf(a, setting?.look ?? 0, setting?.name).name}`] : [];
    });
    return {
      person: m.person,
      count,
      byHand: m.lately?.byHand ?? 0,
      what: what.join(', '),
      share: Math.max(0, count) / most,
      mark: markOf(count, usual, taking.length),
    };
  });
  return { usual, rows: rows.sort((a, b) => b.count - a.count) };
}
