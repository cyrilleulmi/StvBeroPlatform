import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Me } from '../api/types';
import { AuthService } from './auth.service';

/** After this long `GET /api/me` is asked again on the next page change or while the app stays open (E-132). */
export const ME_MAX_AGE_MS = 5 * 60 * 1000;
/** Coming back to a hidden app (other tab, phone locked) asks again after this long. */
export const ME_MAX_AGE_VISIBLE_AGAIN_MS = 60 * 1000;

/** Whether what was loaded at `loadedAt` is older than `maxAge` at `now` (all in milliseconds). */
export function isStale(loadedAt: number | null, now: number, maxAge: number): boolean {
  return loadedAt === null || now - loadedAt >= maxAge;
}

/**
 * Keeps the signed-in person fresh in an app that stays open for hours (E-132): «now» of the backend clock, her
 * role, her teams and the current season come from `GET /api/me`. They are asked again on a page change and every
 * few minutes while the app is visible, and when the app becomes visible again. «now» stays the backend's (offset
 * and test clock included), it is never counted on in the browser.
 */
@Injectable({ providedIn: 'root' })
export class MeRefresh {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private loadedAt: number | null = null;
  private loadedFor: Me | null = null;
  private running: Promise<void> | null = null;

  /** Starts watching for as long as `destroyRef` lives (the frame of the signed-in app). */
  watch(destroyRef: DestroyRef): void {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.ifStale(ME_MAX_AGE_VISIBLE_AGAIN_MS);
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void this.ifStale();
    }, ME_MAX_AGE_VISIBLE_AGAIN_MS);
    destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    });
  }

  /** Asks `GET /api/me` again if what is shown is older than `maxAge`. Failures keep what is shown. */
  ifStale(maxAge = ME_MAX_AGE_MS): Promise<void> {
    const me = this.auth.me();
    if (!me) return Promise.resolve();
    // Loaded by someone else (sign-in, guard, season switch): count from when this service first saw it
    if (me !== this.loadedFor) {
      this.loadedFor = me;
      this.loadedAt = Date.now();
      return Promise.resolve();
    }
    if (this.running || !isStale(this.loadedAt, Date.now(), maxAge)) return this.running ?? Promise.resolve();
    this.running = this.reload().finally(() => (this.running = null));
    return this.running;
  }

  private async reload(): Promise<void> {
    try {
      const fresh = await firstValueFrom(this.http.get<Me>('/api/me'));
      // Signed out meanwhile: stay signed out
      if (!this.auth.me()) return;
      this.loadedFor = fresh;
      this.loadedAt = Date.now();
      this.auth.me.set(fresh);
    } catch {
      // Offline or the session ended: the next request shows it (session interceptor); count again from now
      this.loadedAt = Date.now();
    }
  }
}
