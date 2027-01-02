import { Routes } from '@angular/router';
import { TEXTS } from '@stv/core/texts';
import { analysisStartGuard } from './analysis-start.guard';

const page = TEXTS.pageTitles;
const title = page.of;

/** `/swissunihockey` (SUH-16). */
export const SWISS_UNIHOCKEY_ROUTES: Routes = [
  {
    path: '',
    title: title(page.swissUnihockey),
    loadComponent: () => import('./swiss-unihockey').then((m) => m.SwissUnihockeyPage),
  },
];

/** `/teams/:teamId/liga` (F-17) and `/teams/:teamId/liga/skorer` (SUH-18). */
export const LEAGUE_ROUTES: Routes = [
  {
    path: 'skorer',
    title: title(page.leagueScorers),
    loadComponent: () => import('./league-scorers').then((m) => m.LeagueScorersPage),
  },
  {
    path: '',
    pathMatch: 'full',
    title: title(page.league),
    loadComponent: () => import('./league').then((m) => m.League),
  },
];

/** `/teamanalyse`, the tile «Teamanalyse»: on to the analysis of the current team (SUH-17, E-198). */
export const ANALYSIS_START_ROUTES: Routes = [{ path: '', canActivate: [analysisStartGuard], children: [] }];

/** `/teams/:teamId/analyse` (SUH-17). */
export const ANALYSIS_ROUTES: Routes = [
  {
    // Without a team: the page asks for one
    path: '',
    pathMatch: 'full',
    title: title(page.analysis),
    loadComponent: () => import('./team-analysis').then((m) => m.TeamAnalysisPage),
  },
  {
    path: ':suTeamId',
    title: title(page.analysis),
    loadComponent: () => import('./team-analysis').then((m) => m.TeamAnalysisPage),
  },
];
