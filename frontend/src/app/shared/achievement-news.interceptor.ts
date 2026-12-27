import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { AchievementsPort } from './achievements-port';

/**
 * After something was changed through the API the news are asked for: an answer, a vote or a result may have
 * earned something. Reading, the test endpoints, the login, the achievements themselves and signing out change nothing
 * here (who signed out has no session to ask with). It only knows the port: the app starts without the store, the banner
 * and the drawings of the mascot.
 */
export const achievementNewsInterceptor: HttpInterceptorFn = (request, next) => {
  const achievements = inject(AchievementsPort);
  const counts =
    request.method !== 'GET' &&
    request.url.includes('/api/') &&
    !request.url.includes('/api/test/') &&
    !request.url.includes('/api/achievements/news') &&
    !request.url.includes('/api/achievements/mascot/') &&
    !request.url.includes('/api/session') &&
    !request.url.includes('/api/logout') &&
    // Before the login nobody may ask (401); after it the start page asks anyway (LGN)
    !request.url.includes('/api/login');
  return next(request).pipe(
    tap((event) => {
      if (counts && event instanceof HttpResponse && event.ok) achievements.somethingDone();
    }),
  );
};
