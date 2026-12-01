import type { AchievementId, AchievementSettings, TeamMemberAwards } from '../api/types';
import { Achievement, CATEGORIES, form, looks } from './catalogue';
import { pointsText } from './model';

/**
 * What a coach does by hand (ERR-73 to ERR-76), without the page: what can be given in a team and in which order
 * the members show. The backend decides the same again (`ByHandService`); this is what the page offers.
 */

export type Sort = 'name' | 'points';

/** An achievement a coach can give, under the name the team sees it by. */
export interface Choice {
  id: AchievementId;
  name: string;
  points: string;
}

/** The choices of one category. */
export interface ChoiceGroup {
  name: string;
  items: Choice[];
}

/** What can be given by hand: earned once or again and again; a beaten opponent needs a match (ERR-73). */
export function givable(a: Achievement): boolean {
  return (a.kind === 'ONCE' || a.kind === 'REPEAT') && a.id !== 'BEATEN';
}

/** An achievement under the name of the look the team picked, or under the name the team gave it. */
export function choiceOf(a: Achievement, look: number, own: string | undefined | null): Choice {
  const name = own || (looks(a)[look] ?? looks(a)[0]).name;
  return { id: a.id, name: form(name, null), points: pointsText(a.points) };
}

/**
 * What can be given in a team: what is earned once or again and again and is switched on (by the team, or by the
 * club for her kind of team), by category; what the team hands out itself («Vom Team») comes first.
 */
export function choicesFor(catalogue: readonly Achievement[], settings: AchievementSettings | null, teamId: string | null): ChoiceGroup[] {
  const team = settings?.teams.find((t) => t.team.id === teamId);
  if (!settings || !team) return [];
  const audience = team.junior ? 'JUNIOR' : 'ACTIVE';
  const club = settings.club.find((c) => c.audience === audience)?.settings ?? [];
  const items = catalogue.flatMap((a) => {
    const setting = (a.scope === 'TEAM' ? team.settings : club).find((s) => s.achievement === a.id);
    return setting?.enabled && givable(a) ? [{ a, choice: choiceOf(a, setting.look, setting.name) }] : [];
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
