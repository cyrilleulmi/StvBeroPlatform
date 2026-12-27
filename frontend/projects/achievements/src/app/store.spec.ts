import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Me } from '@stv/api/types';
import { AuthService } from '@stv/core/auth.service';
import { AchievementsStore } from './store';

describe('The news of the achievements (ERR-51)', () => {
  let store: AchievementsStore;
  let auth: AuthService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(AchievementsStore);
    auth = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  it('are asked for when somebody is signed in, and say whether the club has achievements switched on', async () => {
    auth.me.set({ id: 'anna' } as Me);
    const enabled = store.isEnabled();
    backend.expectOne('/api/achievements/news').flush({ enabled: false, fresh: 0, news: [] });
    expect(await enabled).toBe(false);
  });

  it('are not asked for when nobody is signed in any more: a question planned before she signed out stays unasked', async () => {
    auth.me.set(null);
    await store.refreshNews();
    backend.expectNone('/api/achievements/news');
  });

  it('are asked for again on the next page when the question was not answered (E-262)', async () => {
    auth.me.set({ id: 'anna' } as Me);
    const first = store.refreshNews();
    backend.expectOne('/api/achievements/news').flush(null, { status: 401, statusText: 'Unauthorized' });
    await first;

    store.pageChanged();
    backend.expectOne('/api/achievements/news').flush({ enabled: true, fresh: 0, news: [] });
    await store.refreshNews();

    // Answered a moment ago: the next page does not ask
    store.pageChanged();
    backend.expectNone('/api/achievements/news');
  });
});
