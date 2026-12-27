import type { Frontend } from '../shared/frontend';
import { provideSlot } from '../shared/slot';
import { SU_CONNECTION } from '../shared/slots';

const load = () => import('@stv/swissunihockey');

/** «swiss unihockey»: the league of a team, the team analysis and the links of the teams. */
export const SWISS_UNIHOCKEY: Frontend = {
  home: '/swissunihockey',
  routes: [
    { path: 'swissunihockey', loadChildren: () => load().then((m) => m.SWISS_UNIHOCKEY_ROUTES) },
    { path: 'teams/:teamId/liga', loadChildren: () => load().then((m) => m.LEAGUE_ROUTES) },
    { path: 'teamanalyse', loadChildren: () => load().then((m) => m.ANALYSIS_START_ROUTES) },
    { path: 'teams/:teamId/analyse', loadChildren: () => load().then((m) => m.ANALYSIS_ROUTES) },
  ],
  providers: [provideSlot(SU_CONNECTION, () => load().then((m) => m.SLOTS.suConnection()))],
};
