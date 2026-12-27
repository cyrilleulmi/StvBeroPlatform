import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * The app reads nothing with a session that is about to end (E-262). A page that is still loading when the person
 * taps «Abmelden» has requests on their way; the server would answer those that arrive after the sign-out with 401.
 * This covers what the app asks through `HttpClient`, not what the browser loads by itself (a photo in an `<img>`).
 *
 * - When signing out starts, the reads in flight are cancelled, and a read that starts meanwhile is not sent.
 * - Signed out: they end as the server would have ended them, with 401, without having asked it.
 * - Signing out failed: the person is still signed in, so they are sent (again) and the page goes on loading.
 *
 * Writes are left alone: what the person saved a moment ago is not taken back and never sent twice. The requests
 * everybody may make (`/api/session`, test support) and the sign-out itself are no business of this.
 */
export const signOutInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  if (!readsWithSession(request)) return next(request);
  return new Observable<HttpEvent<unknown>>((subscriber) => {
    let running: Subscription | undefined;
    const send = () => {
      running = next(request).subscribe({
        next: (event) => subscriber.next(event),
        error: (error: unknown) => subscriber.error(error),
        complete: () => subscriber.complete(),
      });
    };
    const steps = auth.signOut$.subscribe((step) => {
      if (step === 'started') {
        running?.unsubscribe();
        running = undefined;
        return;
      }
      // Already on its way again: it gets its own answer
      if (running) return;
      if (step === 'failed') send();
      else subscriber.error(signedOut(request));
    });
    if (!auth.signingOut) send();
    return () => {
      steps.unsubscribe();
      running?.unsubscribe();
    };
  });
};

function readsWithSession(request: HttpRequest<unknown>): boolean {
  const path = request.url.split('?')[0];
  return (
    request.method === 'GET' &&
    path.includes('/api/') &&
    !path.endsWith('/api/session') &&
    !path.includes('/api/test/')
  );
}

/** What the server answers without a session, so every caller treats it as it treats that answer. */
function signedOut(request: HttpRequest<unknown>): HttpErrorResponse {
  return new HttpErrorResponse({ status: 401, statusText: 'Unauthorized', url: request.url });
}
