import { Routes } from '@angular/router';
import { TEXTS } from '@stv/core/texts';

const page = TEXTS.pageTitles;
const title = page.of;

/** The pages under `/errungenschaften`. */
export const ACHIEVEMENT_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: title(page.achievements),
    loadComponent: () => import('./achievements-page').then((m) => m.AchievementsPage),
  },
  {
    path: 'person/:personId',
    title: title(page.achievements),
    loadComponent: () => import('./achievements-page').then((m) => m.AchievementsPage),
  },
  {
    path: 'maskottchen',
    title: title(page.achievementMascot),
    loadComponent: () => import('./wardrobe-page').then((m) => m.WardrobePage),
  },
  {
    path: 'team',
    title: title(page.achievementByHand),
    loadComponent: () => import('./by-hand-page').then((m) => m.ByHandPage),
  },
  // The page was «Belohnen und korrigieren» before it became the overview of the team (ERR-82)
  { path: 'von-hand', pathMatch: 'full', redirectTo: 'team' },
  {
    path: 'gadgets',
    title: title(page.achievementGallery),
    loadComponent: () => import('./gallery-page').then((m) => m.GalleryPage),
  },
  {
    path: 'belohnungen',
    title: title(page.achievementRewards),
    loadComponent: () => import('./rewards-page').then((m) => m.RewardsPage),
  },
  {
    path: 'teamfoto/:teamId',
    title: title(page.achievementTeamPhoto),
    loadComponent: () => import('./team-photo-page').then((m) => m.TeamPhotoPage),
  },
  {
    path: 'einstellungen',
    title: title(page.achievementSettings),
    loadComponent: () => import('./settings-page').then((m) => m.SettingsPage),
  },
];

/** `/profil/errungenschaften`. */
export const PARTICIPATION_ROUTES: Routes = [
  {
    path: '',
    title: title(page.achievements),
    loadComponent: () => import('./participation-page').then((m) => m.ParticipationPage),
  },
];
