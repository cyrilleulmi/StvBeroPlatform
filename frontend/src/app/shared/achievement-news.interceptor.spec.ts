import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { achievementNewsInterceptor } from './achievement-news.interceptor';
import { AchievementsPort } from './achievements-port';

describe('The news of the achievements after a change through the API (ERR-51)', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let done: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([achievementNewsInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    done = vi.spyOn(TestBed.inject(AchievementsPort), 'somethingDone');
  });
  afterEach(() => backend.verify());

  it('are asked for after something was changed', () => {
    http.put('/api/events/1/responses/me', { status: 'ATTENDING' }).subscribe();
    backend.expectOne('/api/events/1/responses/me').flush({});
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('are not asked for after reading, a failed change, the test endpoints or the news themselves', () => {
    http.get('/api/events').subscribe();
    backend.expectOne('/api/events').flush([]);
    http.post('/api/events', {}).subscribe({ error: () => undefined });
    backend.expectOne('/api/events').flush(null, { status: 422, statusText: 'Unprocessable' });
    http.post('/api/test/reset', null).subscribe();
    backend.expectOne('/api/test/reset').flush(null);
    http.post('/api/achievements/news/seen', { ids: [] }).subscribe();
    backend.expectOne('/api/achievements/news/seen').flush(null);
    expect(done).not.toHaveBeenCalled();
  });

  it('are not asked for after signing out: there is no session left to ask with', () => {
    http.post('/api/logout', { pushEndpoint: null }).subscribe();
    backend.expectOne('/api/logout').flush(null);
    expect(done).not.toHaveBeenCalled();
  });
});
