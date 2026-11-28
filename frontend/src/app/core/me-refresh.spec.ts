import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { ME_MAX_AGE_MS, MeRefresh, isStale } from './me-refresh';

describe('isStale', () => {
  it('is stale when never loaded or older than the limit', () => {
    expect(isStale(null, 1000, 500)).toBe(true);
    expect(isStale(1000, 1499, 500)).toBe(false);
    expect(isStale(1000, 1500, 500)).toBe(true);
  });
});

describe('MeRefresh (E-132)', () => {
  function setup() {
    const me = signal<{ id: string; now: string } | null>({ id: 'p1', now: '2026-11-16T06:00:00+01:00' });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { me } }],
    });
    return { me, refresh: TestBed.inject(MeRefresh), ctrl: TestBed.inject(HttpTestingController) };
  }

  afterEach(() => vi.useRealTimers());

  it('asks the backend again only when what is shown is old, and keeps its «now»', async () => {
    vi.useFakeTimers({ now: 0 });
    const { me, refresh, ctrl } = setup();
    await refresh.ifStale();
    ctrl.expectNone('/api/me');

    vi.setSystemTime(ME_MAX_AGE_MS - 1);
    await refresh.ifStale();
    ctrl.expectNone('/api/me');

    vi.setSystemTime(ME_MAX_AGE_MS);
    const done = refresh.ifStale();
    // A second call while the first runs asks only once
    void refresh.ifStale();
    ctrl.expectOne('/api/me').flush({ id: 'p1', now: '2026-11-16T06:05:00+01:00' });
    await done;
    expect(me()?.now).toBe('2026-11-16T06:05:00+01:00');
    ctrl.verify();
  });

  it('keeps what is shown when the request fails, and stays signed out after a logout', async () => {
    vi.useFakeTimers({ now: 0 });
    const { me, refresh, ctrl } = setup();
    await refresh.ifStale();
    vi.setSystemTime(ME_MAX_AGE_MS);
    const failed = refresh.ifStale();
    ctrl.expectOne('/api/me').flush(null, { status: 500, statusText: 'Error' });
    await failed;
    expect(me()?.now).toBe('2026-11-16T06:00:00+01:00');

    vi.setSystemTime(2 * ME_MAX_AGE_MS);
    const late = refresh.ifStale();
    me.set(null);
    ctrl.expectOne('/api/me').flush({ id: 'p1', now: '2026-11-16T06:10:00+01:00' });
    await late;
    expect(me()).toBeNull();
  });
});
