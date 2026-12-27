import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Me } from '../api/types';
import { AuthService, safeTarget } from './auth.service';

describe('safeTarget', () => {
  it('keeps targets inside the app, with query and fragment', () => {
    expect(safeTarget('/termine/e1')).toBe('/termine/e1');
    expect(safeTarget('/termine?monat=2026-11#top')).toBe('/termine?monat=2026-11#top');
    expect(safeTarget('/')).toBe('/');
  });

  it('falls back to the start page without a target', () => {
    expect(safeTarget(null)).toBe('/');
    expect(safeTarget(undefined)).toBe('/');
    expect(safeTarget('')).toBe('/');
  });

  it('rejects other sites (open redirect)', () => {
    expect(safeTarget('https://evil.example/')).toBe('/');
    expect(safeTarget('//evil.example/')).toBe('/');
    expect(safeTarget('/\\evil.example')).toBe('/');
    expect(safeTarget('javascript:alert(1)')).toBe('/');
    expect(safeTarget('termine')).toBe('/');
  });
});

describe('AuthService.logout (E-135)', () => {
  it('forgets the admin without a current season, so the next person is no admin', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService);
    const ctrl = TestBed.inject(HttpTestingController);
    auth.adminWithoutSeason.set(true);
    expect(auth.isAdmin()).toBe(true);
    const done = auth.logout();
    await vi.waitFor(() => ctrl.expectOne('/api/logout').flush(null));
    await done;
    expect(auth.adminWithoutSeason()).toBe(false);
    expect(auth.isAdmin()).toBe(false);
  });
});

describe('AuthService.logout tells the requests of the page (E-262)', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService);
    const steps: string[] = [];
    auth.signOut$.subscribe((step) => steps.push(`${step}:${auth.me() ? 'signed in' : 'nobody'}:${auth.signingOut}`));
    auth.me.set({ id: 'p1' } as Me);
    return { auth, steps, ctrl: TestBed.inject(HttpTestingController) };
  }

  it('starts before the server is asked and is done when nobody is signed in any more', async () => {
    const { auth, steps, ctrl } = setup();
    const done = auth.logout();
    expect(steps).toEqual(['started:signed in:true']);
    await vi.waitFor(() => ctrl.expectOne('/api/logout').flush(null));
    await done;
    expect(steps).toEqual(['started:signed in:true', 'done:nobody:false']);
  });

  it('says that it failed and leaves the person signed in', async () => {
    const { auth, steps, ctrl } = setup();
    const done = auth.logout();
    await vi.waitFor(() => ctrl.expectOne('/api/logout').flush(null, { status: 500, statusText: 'x' }));
    await expect(done).rejects.toMatchObject({ status: 500 });
    expect(steps).toEqual(['started:signed in:true', 'failed:signed in:false']);
    expect(auth.signingOut).toBe(false);
  });
});
