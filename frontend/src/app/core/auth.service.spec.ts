import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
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
