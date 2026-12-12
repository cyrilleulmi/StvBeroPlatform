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

describe('AuthService.loginWithCode (LGN)', () => {
  function setUp() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { auth: TestBed.inject(AuthService), ctrl: TestBed.inject(HttpTestingController) };
  }

  it('LGN-03: signed in, it loads the person', async () => {
    const { auth, ctrl } = setUp();
    const done = auth.loginWithCode('anna@example.ch', '123456');
    await vi.waitFor(() => {
      const req = ctrl.expectOne('/api/login');
      expect(req.request.body).toEqual({ email: 'anna@example.ch', code: '123456' });
      req.flush({ signedIn: true });
    });
    await vi.waitFor(() => ctrl.expectOne('/api/session').flush({ signedIn: true, admin: false }));
    await vi.waitFor(() => ctrl.expectOne('/api/me').flush({ id: 'p5', firstName: 'Anna' }));
    expect((await done).signedIn).toBe(true);
    expect(auth.me()?.id).toBe('p5');
  });

  it('LGN-07: with several people it returns them and loads nobody', async () => {
    const { auth, ctrl } = setUp();
    const done = auth.loginWithCode('lea@example.ch', '123456');
    await vi.waitFor(() =>
      ctrl.expectOne('/api/login').flush({ signedIn: false, choices: [{ id: 'p6', firstName: 'Lea', lastName: 'Graf' }] }),
    );
    const result = await done;
    expect(result.choices?.map((c) => c.firstName)).toEqual(['Lea']);
    ctrl.expectNone('/api/session');
    expect(auth.me()).toBeNull();
  });

  it('LGN-07: the chosen person goes along', async () => {
    const { auth, ctrl } = setUp();
    void auth.loginWithCode('lea@example.ch', '123456', 'p6');
    await vi.waitFor(() => {
      const req = ctrl.expectOne('/api/login');
      expect(req.request.body).toEqual({ email: 'lea@example.ch', code: '123456', personId: 'p6' });
      req.flush({ signedIn: false });
    });
  });
});
