import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { AchievementsStore } from './store';

/**
 * After something was changed through the API the news are asked for: an answer, a vote or a result may have
 * earned something. Reading, the test endpoints, the login and the achievements themselves change nothing here. In a file of
 * its own, so that the app starts without the banner and the drawings of the mascot (they load when idle).
 */
export const achievementNewsInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(AchievementsStore);
  const counts =
    request.method !== 'GET' &&
    request.url.includes('/api/') &&
    !request.url.includes('/api/test/') &&
    !request.url.includes('/api/achievements/news') &&
    !request.url.includes('/api/achievements/mascot/') &&
    !request.url.includes('/api/session') &&
    // Before the login nobody may ask (401); after it the start page asks anyway (LGN)
    !request.url.includes('/api/login');
  return next(request).pipe(
    tap((event) => {
      if (counts && event instanceof HttpResponse && event.ok) store.somethingDone();
    }),
  );
};
