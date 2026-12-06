import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { authGuard } from './core/auth.guard';
import { analysisStartGuard } from './swissunihockey/analysis-start.guard';
import { noSeasonGuard } from './core/no-season.guard';
import { Unreachable } from './pages/unreachable/unreachable';
import { Shell } from './shell/shell';
import { TEXTS } from './core/texts';

const page = TEXTS.pageTitles;
const title = page.of;

/** Routes according to docs/ui/navigation.md. */
export const routes: Routes = [
  {
    path: 'anmelden',
    title: title(page.login),
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'keine-saison',
    title: title(page.noSeason),
    canActivate: [noSeasonGuard],
    loadComponent: () => import('./pages/no-season/no-season').then((m) => m.NoSeason),
  },
  {
    // Eager, not lazy: it must open when the backend or a part of the app cannot be loaded (E-171)
    path: 'nicht-erreichbar',
    title: title(page.unreachable),
    component: Unreachable,
  },
  ...(environment.testMode
    ? [
        {
          path: 'dev-login',
          title: title(page.testMode),
          loadComponent: () => import('./pages/dev-login/dev-login').then((m) => m.DevLogin),
        },
      ]
    : []),
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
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
        path: 'profil/errungenschaften',
        title: title(page.achievements),
        loadComponent: () => import('./pages/profile/profile-achievements').then((m) => m.ProfileAchievementsPage),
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
      {
        path: 'errungenschaften',
        title: title(page.achievements),
        loadComponent: () =>
          import('./achievements/achievements-page').then((m) => m.AchievementsPage),
      },
      {
        path: 'errungenschaften/person/:personId',
        title: title(page.achievements),
        loadComponent: () =>
          import('./achievements/achievements-page').then((m) => m.AchievementsPage),
      },
      {
        path: 'errungenschaften/maskottchen',
        title: title(page.achievementMascot),
        loadComponent: () => import('./achievements/wardrobe-page').then((m) => m.WardrobePage),
      },
      {
        path: 'errungenschaften/team',
        title: title(page.achievementByHand),
        loadComponent: () => import('./achievements/by-hand-page').then((m) => m.ByHandPage),
      },
      // The page was «Belohnen und korrigieren» before it became the overview of the team (ERR-82)
      { path: 'errungenschaften/von-hand', pathMatch: 'full', redirectTo: 'errungenschaften/team' },
      {
        path: 'errungenschaften/gadgets',
        title: title(page.achievementGallery),
        loadComponent: () => import('./achievements/gallery-page').then((m) => m.GalleryPage),
      },
      {
        path: 'errungenschaften/belohnungen',
        title: title(page.achievementRewards),
        loadComponent: () => import('./achievements/rewards-page').then((m) => m.RewardsPage),
      },
      {
        path: 'errungenschaften/teamfoto/:teamId',
        title: title(page.achievementTeamPhoto),
        loadComponent: () => import('./achievements/team-photo-page').then((m) => m.TeamPhotoPage),
      },
      {
        path: 'errungenschaften/einstellungen',
        title: title(page.achievementSettings),
        loadComponent: () => import('./achievements/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'verwaltung',
        loadChildren: () =>
          import('./pages/administration/administration.routes').then(
            (m) => m.ADMINISTRATION_ROUTES,
          ),
      },
      {
        path: '**',
        title: title(page.notFound),
        loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
