import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService, SignOutStep } from './auth.service';
import { signOutInterceptor } from './sign-out.interceptor';

function setup() {
  const steps = new Subject<SignOutStep>();
  const auth = { signOut$: steps.asObservable(), signingOut: false };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([signOutInterceptor])),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: auth },
    ],
  });
  const step = (next: SignOutStep) => {
    auth.signingOut = next === 'started';
    steps.next(next);
  };
  return { step, http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController) };
}

/** What became of a request: its answer, its error, or nothing yet. */
function outcome(result: Promise<unknown>): { value?: unknown; error?: unknown; settled: boolean } {
  const seen: { value?: unknown; error?: unknown; settled: boolean } = { settled: false };
  result.then(
    (value) => Object.assign(seen, { value, settled: true }),
    (error: unknown) => Object.assign(seen, { error, settled: true }),
  );
  return seen;
}

describe('signOutInterceptor (E-262)', () => {
  it('leaves a read alone while nobody signs out', async () => {
    const { http, ctrl } = setup();
    const result = http.get('/api/events').toPromise();
    ctrl.expectOne('/api/events').flush([{ id: 'e1' }]);
    await expect(result).resolves.toEqual([{ id: 'e1' }]);
  });

  it('cancels a read in flight when signing out starts, and ends it with 401 once signed out', async () => {
    const { step, http, ctrl } = setup();
    const result = http.get('/api/pictures/me').toPromise();
    const seen = outcome(result);
    const sent = ctrl.expectOne('/api/pictures/me');

    step('started');
    expect(sent.cancelled).toBe(true);
    await Promise.resolve();
    expect(seen.settled).toBe(false);

    step('done');
    await expect(result).rejects.toMatchObject({ status: 401, url: '/api/pictures/me' });
    ctrl.verify();
  });

  it('sends the read again when signing out failed, so the page goes on loading', async () => {
    const { step, http, ctrl } = setup();
    const result = http.get('/api/pictures/me').toPromise();
    ctrl.expectOne('/api/pictures/me');

    step('started');
    step('failed');
    ctrl.expectOne('/api/pictures/me').flush({ kind: 'MASCOT' });
    await expect(result).resolves.toEqual({ kind: 'MASCOT' });
  });

  it('does not send a read that starts while signing out', async () => {
    const { step, http, ctrl } = setup();
    step('started');
    const left = http.get('/api/achievements/mascots').toPromise();
    const stayed = http.get('/api/achievements/mascots?team=t1').toPromise();
    ctrl.expectNone((r) => r.url.includes('/api/achievements/mascots'));

    step('done');
    await expect(left).rejects.toMatchObject({ status: 401 });
    await expect(stayed).rejects.toMatchObject({ status: 401 });
    ctrl.verify();
  });

  it('sends a read that started while signing out once signing out failed', async () => {
    const { step, http, ctrl } = setup();
    step('started');
    const result = http.get('/api/me/absences').toPromise();
    ctrl.expectNone('/api/me/absences');

    step('failed');
    ctrl.expectOne('/api/me/absences').flush([]);
    await expect(result).resolves.toEqual([]);
  });

  it('asks only once more when two sign-outs fail one after the other', async () => {
    const { step, http, ctrl } = setup();
    const result = http.get('/api/me/absences').toPromise();
    ctrl.expectOne('/api/me/absences');

    step('started');
    step('failed');
    step('failed');
    ctrl.expectOne('/api/me/absences').flush([]);
    await expect(result).resolves.toEqual([]);
  });

  it('listens no longer once the read is answered or given up', () => {
    const { step, http, ctrl } = setup();
    const answered = http.get('/api/events').subscribe();
    ctrl.expectOne('/api/events').flush([]);
    const givenUp = http.get('/api/teams').subscribe();
    const sent = ctrl.expectOne('/api/teams');
    givenUp.unsubscribe();
    expect(sent.cancelled).toBe(true);

    step('started');
    step('failed');
    ctrl.verify();
    expect(answered.closed).toBe(true);
  });

  it('leaves writes, the sign-out itself and what everybody may ask alone', () => {
    const { step, http, ctrl } = setup();
    const save = http.put('/api/persons/p1', {}).subscribe();
    step('started');
    const logout = http.post('/api/logout', {}).subscribe();
    const session = http.get('/api/session').subscribe();
    const persons = http.get('/api/test/persons').subscribe();
    const asset = http.get('/assets/logo.svg').subscribe();

    expect(ctrl.expectOne('/api/persons/p1').cancelled).toBe(false);
    ctrl.expectOne('/api/logout');
    ctrl.expectOne('/api/session');
    ctrl.expectOne('/api/test/persons');
    ctrl.expectOne('/assets/logo.svg');
    [save, logout, session, persons, asset].forEach((s) => s.unsubscribe());
  });
});
