import { provideAchievementsApi } from '../shared/achievements-port';
import { provideSlot } from '../shared/slot';
import { MASCOT, MATCH_DAY_VOTE, NEWS_HOST } from '../shared/slots';
import type { Frontend } from './frontend';

const load = () => import('../achievements/public-api');

/** The achievements («Errungenschaften»). */
export const ACHIEVEMENTS: Frontend = {
  home: '/errungenschaften',
  routes: [
    { path: 'errungenschaften', loadChildren: () => load().then((m) => m.ACHIEVEMENT_ROUTES) },
    { path: 'profil/errungenschaften', loadChildren: () => load().then((m) => m.PARTICIPATION_ROUTES) },
  ],
  providers: [
    provideAchievementsApi(() => load().then((m) => m.AchievementsStore)),
    provideSlot(MASCOT, () => load().then((m) => m.SLOTS.mascot())),
    provideSlot(MATCH_DAY_VOTE, () => load().then((m) => m.SLOTS.matchDayVote())),
    provideSlot(NEWS_HOST, () => load().then((m) => m.SLOTS.newsHost())),
  ],
};
