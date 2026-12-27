import { Routes } from '@angular/router';
import { TEXTS } from './core/texts';
import { frameRoutes } from './frame';
import { ACHIEVEMENTS } from './frontends/achievements';
import { SWISS_UNIHOCKEY } from './frontends/swissunihockey';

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
  ...SWISS_UNIHOCKEY.routes,
  {
    path: 'verwaltung',
    loadChildren: () =>
      import('./pages/administration/administration.routes').then(
        (m) => m.ADMINISTRATION_ROUTES,
      ),
  },
]);
