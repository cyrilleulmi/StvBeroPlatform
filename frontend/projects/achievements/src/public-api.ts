// The one entry into the achievements for the rest of the app (docs/architecture.md, «Micro frontends»). Only
// `frontends/achievements.ts` loads it, with `import()`. Everything heavy stays behind an `import()` of its own.
export { ACHIEVEMENT_ROUTES, PARTICIPATION_ROUTES } from './app/achievements.routes';
export { AchievementsStore } from './app/store';

/** What stands in the slots of other pages (`shared/slots.ts`). */
export const SLOTS = {
  mascot: () => import('./app/person-mascot').then((m) => m.PersonMascotDrawing),
  matchDayVote: () => import('./app/vote').then((m) => m.MatchDayVote),
  newsHost: () => import('./app/news').then((m) => m.AchievementNewsHost),
};
