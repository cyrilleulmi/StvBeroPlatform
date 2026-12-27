import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, Provider, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  Routes,
  provideRouter,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';
import { environment } from '../environments/environment';
import { authGuard } from './core/auth.guard';
import { handleNavigationError } from './core/navigation-error';
import { noSeasonGuard } from './core/no-season.guard';
import { sessionInterceptor } from './core/session.interceptor';
import { signOutInterceptor } from './core/sign-out.interceptor';
import { TEXTS } from './core/texts';
import { Unreachable } from './pages/unreachable/unreachable';
import { achievementNewsInterceptor } from './shared/achievement-news.interceptor';
import { Shell } from './shell/shell';

const page = TEXTS.pageTitles;
const title = page.of;

/**
 * The frame around the pages: login, notices, navigation, «Seite nicht gefunden». The app and every frontend that
 * runs on its own (`frontends/alone.ts`) have the same one.
 */
export function frameRoutes(pages: Routes): Routes {
  return [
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
        ...pages,
        {
          path: '**',
          title: title(page.notFound),
          loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
        },
      ],
    },
  ];
}

/** The configuration of the app, or of a frontend on its own, with what the frontends provide. */
export function frameConfig(routes: Routes, frontends: Provider[]): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideRouter(
        routes,
        withComponentInputBinding(),
        // A failed navigation never leaves a blank page or a dead tap (E-171)
        withNavigationErrorHandler(handleNavigationError),
      ),
      provideHttpClient(withFetch(), withInterceptors([signOutInterceptor, sessionInterceptor, achievementNewsInterceptor])),
      { provide: LOCALE_ID, useValue: 'de-CH' },
      ...frontends,
    ],
  };
}
