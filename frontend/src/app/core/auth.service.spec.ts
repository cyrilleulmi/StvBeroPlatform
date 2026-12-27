import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Me } from '../api/types';
import { AuthService, SIGN_OUT_WAIT_MS, safeTarget } from './auth.service';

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

  it('is one sign-out when it is asked for again while it runs: one request, one outcome', async () => {
    const { auth, steps, ctrl } = setup();
    const first = auth.logout();
    const second = auth.logout();
    await vi.waitFor(() => ctrl.expectOne('/api/logout').flush(null));
    await Promise.all([first, second]);
    expect(steps).toEqual(['started:signed in:true', 'done:nobody:false']);
    ctrl.verify();
  });

  it('can be tried again after it failed', async () => {
    const { auth, steps, ctrl } = setup();
    const failed = auth.logout();
    await vi.waitFor(() => ctrl.expectOne('/api/logout').flush(null, { status: 500, statusText: 'x' }));
    await expect(failed).rejects.toBeDefined();
    const done = auth.logout();
    await vi.waitFor(() => ctrl.expectOne('/api/logout').flush(null));
    await done;
    expect(steps.slice(2)).toEqual(['started:signed in:true', 'done:nobody:false']);
  });

  it('counts as failed when the server does not answer in time, like a lost connection', async () => {
    vi.useFakeTimers();
    try {
      const { auth, steps, ctrl } = setup();
      const done = auth.logout();
      const outcome = expect(done).rejects.toMatchObject({ status: 0 });
      await vi.waitFor(() => ctrl.expectOne('/api/logout'));
      await vi.advanceTimersByTimeAsync(SIGN_OUT_WAIT_MS);
      await outcome;
      expect(steps).toEqual(['started:signed in:true', 'failed:signed in:false']);
    } finally {
      vi.useRealTimers();
    }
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
