import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Subject, firstValueFrom, throwError, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import type { LoginResult, Me, Session } from '../api/types';
import { logoutDevice } from './push';

/**
 * `GET /api/me` answers with 409 when no season is set as current (SAI-03).
 * The auth guard then redirects to `/keine-saison`.
 */
export class NoCurrentSeasonError extends Error {
  constructor() {
    super('No current season');
    this.name = 'NoCurrentSeasonError';
  }
}

/**
 * How long the server may take to answer the sign-out. After that it counts as failed, like a lost connection: the
 * reads that wait for it (sign-out.interceptor.ts) go on and the person can try again.
 */
export const SIGN_OUT_WAIT_MS = 15_000;

/**
 * Signing out, as the requests of the page see it (sign-out.interceptor.ts): it started, it is done (nobody is
 * signed in any more) or it failed (the person is still signed in).
 */
export type SignOutStep = 'started' | 'done' | 'failed';

/** Who is logged in. The source is always the backend (`GET /api/me`). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly me = signal<Me | null>(null);
  /**
   * Signed in as an admin while no season is current (409 from `GET /api/me`): she may still set one on
   * `/keine-saison` (E-135). From `GET /api/session`.
   */
  readonly adminWithoutSeason = signal(false);
  readonly isAdmin = computed(() => this.me()?.admin === true || this.adminWithoutSeason());
  /**
   * Admins and coaches (coach of at least one team in the current season) manage every team: people,
   * team memberships, lines, events, responses on behalf, call-ups (RR-03, E-69). Deleting, seasons,
   * swiss unihockey and the admin flag stay with the admins (RR-04, RR-08): use `isAdmin` for those.
   */
  readonly canManage = computed(() => this.me()?.admin === true || this.me()?.coach === true);

  private readonly signOutSteps = new Subject<SignOutStep>();
  /** Tells when signing out starts and how it ends (E-262). */
  readonly signOut$ = this.signOutSteps.asObservable();
  private leaving: Promise<void> | null = null;
  private busy = false;

  /** True from the start of signing out until it is done or failed. */
  get signingOut(): boolean {
    return this.busy;
  }

  /**
   * Loads the logged-in person. Returns `null` when nobody is logged in, and throws
   * `NoCurrentSeasonError` when no season is set as current (409).
   * First `GET /api/session` (always 200), so that without login no 401 ends up in the console.
   */
  async load(): Promise<Me | null> {
    const session = await firstValueFrom(this.http.get<Session>('/api/session'));
    // `adminWithoutSeason` changes only together with `me`: in between `isAdmin` would be false for a moment and
    // take the seasons off the notice `/keine-saison` while a season is being switched (E-135).
    if (!session.signedIn) {
      this.me.set(null);
      this.adminWithoutSeason.set(false);
      return null;
    }
    try {
      const me = await firstValueFrom(this.http.get<Me>('/api/me'));
      this.me.set(me);
      this.adminWithoutSeason.set(false);
      return me;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.me.set(null);
        this.adminWithoutSeason.set(false);
        return null;
      }
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.me.set(null);
        this.adminWithoutSeason.set(session.admin === true);
        throw new NoCurrentSeasonError();
      }
      throw error;
    }
  }

  async loginAsTestPerson(key: string): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/test/login', { loginKey: key }));
    try {
      await this.load();
    } catch (error) {
      // Without a current season the login is still valid; the guard shows the notice.
      if (!(error instanceof NoCurrentSeasonError)) {
        throw error;
      }
    }
  }

  /** Sends a code to the address (LGN-02). Answers the same whether somebody has it or not (LGN-04). */
  async requestLoginCode(email: string): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/login/code', { email }));
  }

  /**
   * Signs in with the code (LGN-03). With several people at the address and no `personId` yet, the answer names
   * them in `choices` and nobody is signed in (LGN-07).
   */
  async loginWithCode(email: string, code: string, personId?: string): Promise<LoginResult> {
    const result = await firstValueFrom(
      this.http.post<LoginResult>('/api/login', { email, code, ...(personId ? { personId } : {}) }),
    );
    if (result.signedIn) {
      try {
        await this.load();
      } catch (error) {
        // Without a current season the login is still valid; the guard shows the notice.
        if (!(error instanceof NoCurrentSeasonError)) {
          throw error;
        }
      }
    }
    return result;
  }

  /**
   * Also ends push on this device for the person who leaves (E-137). From the first moment on nothing is read with
   * her session any more (`signOut$`, E-262): what a page was still loading would otherwise be answered with 401
   * once the session is gone.
   */
  logout(): Promise<void> {
    // Asked again while it is running: the same sign-out, one request, one outcome for everybody
    return (this.leaving ??= this.signOut());
  }

  private async signOut(): Promise<void> {
    this.busy = true;
    this.signOutSteps.next('started');
    try {
      await logoutDevice((pushEndpoint) =>
        firstValueFrom(
          this.http.post<void>('/api/logout', { pushEndpoint }).pipe(
            timeout({
              first: SIGN_OUT_WAIT_MS,
              with: () => throwError(() => new HttpErrorResponse({ status: 0, url: '/api/logout' })),
            }),
          ),
        ),
      );
    } catch (error) {
      this.signedOut('failed');
      throw error;
    }
    this.me.set(null);
    // An admin who signs out while no season is current is no admin for the next person (E-135)
    this.adminWithoutSeason.set(false);
    this.signedOut('done');
  }

  private signedOut(step: 'done' | 'failed'): void {
    this.busy = false;
    this.leaving = null;
    this.signOutSteps.next(step);
  }

  /** Route of the login: /dev-login in test mode, otherwise /anmelden. */
  loginRoute(): string {
    return environment.testMode ? '/dev-login' : '/anmelden';
  }
}

/** Only allow targets inside the app (no open redirect). */
export function safeTarget(target: string | null | undefined): string {
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) {
    return '/';
  }
  return target;
}
