import { Routes } from '@angular/router';
import { TEXTS } from '../core/texts';

const page = TEXTS.pageTitles;
const title = page.of;

/** Attendance statistics under `/statistik` (STA), lazy loaded. */
export const STATISTICS_ROUTES: Routes = [
  {
    path: '',
    title: title(page.statistics),
    loadComponent: () => import('./team-statistics').then((m) => m.TeamStatisticsPage),
  },
  {
    path: ':personId',
    title: title(page.statistics),
    loadComponent: () => import('./person-statistics').then((m) => m.PersonStatisticsPage),
  },
];
