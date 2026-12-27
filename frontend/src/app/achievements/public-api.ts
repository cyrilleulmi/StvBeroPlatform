// The one entry into the achievements for the rest of the app (docs/architecture.md, «Micro frontends»). Only
// `frontends/achievements.ts` loads it, with `import()`. Everything heavy stays behind an `import()` of its own.
export { ACHIEVEMENT_ROUTES, PARTICIPATION_ROUTES } from './achievements.routes';
export { AchievementsStore } from './store';

/** What stands in the slots of other pages (`shared/slots.ts`). */
export const SLOTS = {
  mascot: () => import('./person-mascot').then((m) => m.PersonMascotDrawing),
  matchDayVote: () => import('./vote').then((m) => m.MatchDayVote),
  newsHost: () => import('./news').then((m) => m.AchievementNewsHost),
};
