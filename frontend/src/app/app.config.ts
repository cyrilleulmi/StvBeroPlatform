import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';
import { routes } from './app.routes';
import { handleNavigationError } from './core/navigation-error';
import { achievementNewsInterceptor } from './achievements/news-interceptor';
import { sessionInterceptor } from './core/session.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // A failed navigation never leaves a blank page or a dead tap (E-171)
      withNavigationErrorHandler(handleNavigationError),
    ),
    provideHttpClient(withFetch(), withInterceptors([sessionInterceptor, achievementNewsInterceptor])),
    { provide: LOCALE_ID, useValue: 'de-CH' },
  ],
};
