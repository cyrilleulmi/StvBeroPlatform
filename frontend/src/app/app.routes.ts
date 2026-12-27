import { Routes } from '@angular/router';
import { analysisStartGuard } from './swissunihockey/analysis-start.guard';
import { TEXTS } from './core/texts';
import { frameRoutes } from './frame';
import { ACHIEVEMENTS } from './frontends/achievements';

const page = TEXTS.pageTitles;
const title = page.of;

/** Routes according to docs/ui/navigation.md, in the frame of the app (`frame.ts`). */
export const routes: Routes = frameRoutes([
  {
    path: '',
    pathMatch: 'full',
    title: title(page.start),
    loadComponent: () => import('./pages/start/start').then((m) => m.Start),
  },
  {
    path: 'termine/ueberarbeiten',
    title: title(page.reworkEvents),
    loadComponent: () =>
      import('./pages/administration/events-rework').then((m) => m.EventsRework),
  },
  {
    path: 'termine',
    loadChildren: () =>
      import('./attendance/attendance.routes').then((m) => m.ATTENDANCE_ROUTES),
  },
  {
    path: 'serien',
    loadChildren: () => import('./attendance/attendance.routes').then((m) => m.SERIES_ROUTES),
  },
  {
    path: 'statistik',
    loadChildren: () =>
      import('./statistics/statistics.routes').then((m) => m.STATISTICS_ROUTES),
  },
  {
    path: 'fahrten',
    title: title(page.trips),
    loadComponent: () => import('./drivers/trips').then((m) => m.TripsPage),
  },
  {
    path: 'fahrerliste',
    title: title(page.driverPlan),
    loadComponent: () => import('./drivers/driver-plan-entry').then((m) => m.DriverPlanEntry),
  },
  {
    path: 'swissunihockey',
    title: title(page.swissUnihockey),
    loadComponent: () =>
      import('./swissunihockey/swiss-unihockey').then((m) => m.SwissUnihockeyPage),
  },
  {
    path: 'teams',
    title: title(page.teams),
    loadComponent: () => import('./pages/teams/teams').then((m) => m.Teams),
  },
  {
    path: 'teams/:teamId',
    title: title(page.team),
    loadComponent: () => import('./pages/teams/team').then((m) => m.Team),
  },
  {
    path: 'teams/:teamId/linien',
    title: title(page.lines),
    loadComponent: () => import('./pages/teams/lines').then((m) => m.Lines),
  },
  {
    path: 'teams/:teamId/fahrerliste',
    title: title(page.driverPlan),
    loadComponent: () => import('./drivers/driver-plan').then((m) => m.DriverPlanPage),
  },
  {
    path: 'teams/:teamId/liga',
    title: title(page.league),
    loadComponent: () => import('./swissunihockey/league').then((m) => m.League),
  },
  {
    // The tile «Teamanalyse»: on to the analysis of the current team (SUH-17, E-198)
    path: 'teamanalyse',
    canActivate: [analysisStartGuard],
    children: [],
  },
  {
    // Without a team: the page asks for one (SUH-17)
    path: 'teams/:teamId/analyse',
    title: title(page.analysis),
    loadComponent: () => import('./swissunihockey/team-analysis').then((m) => m.TeamAnalysisPage),
  },
  {
    path: 'teams/:teamId/analyse/:suTeamId',
    title: title(page.analysis),
    loadComponent: () => import('./swissunihockey/team-analysis').then((m) => m.TeamAnalysisPage),
  },
  {
    path: 'benachrichtigungen',
    title: title(page.notifications),
    loadComponent: () => import('./notifications/notifications').then((m) => m.Notifications),
  },
  {
    path: 'profil',
    title: title(page.profile),
    loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'profil/abwesenheiten',
    title: title(page.absences),
    loadComponent: () => import('./attendance/absences').then((m) => m.AbsencesPage),
  },
  {
    path: 'profil/benachrichtigungen',
    title: title(page.notifications),
    loadComponent: () =>
      import('./pages/profile/profile-notifications').then((m) => m.ProfileNotificationsPage),
  },
  {
    path: 'profil/kalender',
    title: title(page.calendarSubscription),
    loadComponent: () =>
      import('./pages/profile/profile-calendar').then((m) => m.ProfileCalendarPage),
  },
  {
    path: 'profil/bild',
    title: title(page.myPicture),
    loadComponent: () => import('./pages/profile/profile-picture').then((m) => m.ProfilePicturePage),
  },
  {
    path: 'profil/fahren',
    title: title(page.driving),
    loadComponent: () =>
      import('./pages/profile/profile-driving').then((m) => m.ProfileDrivingPage),
  },
  {
    path: 'profil/statistik',
    title: title(page.myStatistics),
    loadComponent: () =>
      import('./statistics/person-statistics').then((m) => m.PersonStatisticsPage),
  },
  ...ACHIEVEMENTS.routes,
  {
    path: 'verwaltung',
    loadChildren: () =>
      import('./pages/administration/administration.routes').then(
        (m) => m.ADMINISTRATION_ROUTES,
      ),
  },
]);
