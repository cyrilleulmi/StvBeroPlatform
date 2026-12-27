import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Mascots } from './mascots';

/**
 * The lists ask for pictures and mascots at most once a minute. What was not answered does not count as asked:
 * otherwise a read that a sign-out gave up (E-262), or one that failed, leaves the next page without pictures.
 */
describe('Pictures and mascots of the lists (ERR-81, E-262)', () => {
  let backend: HttpTestingController;
  const failed = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  it('are asked for once while they are fresh', async () => {
    const mascots = TestBed.inject(Mascots);
    mascots.refresh();
    backend.expectOne('/api/pictures').flush([]);
    backend.expectOne('/api/achievements/mascots').flush([{ personId: 'p1' }]);
    await Promise.resolve();
    expect(mascots.of('p1')).toBeDefined();
    expect(mascots.any()).toBe(true);

    mascots.refresh();
    backend.expectNone('/api/pictures');
    backend.expectNone('/api/achievements/mascots');
  });

  it('are asked for again after a load that failed', async () => {
    const mascots = TestBed.inject(Mascots);
    mascots.refresh();
    backend.expectOne('/api/pictures').flush(null, failed);
    backend.expectOne('/api/achievements/mascots').flush(null, failed);
    await Promise.resolve();
    expect(mascots.any()).toBe(false);

    mascots.refresh();
    backend.expectOne('/api/pictures').flush([{ personId: 'p1', picture: 'PHOTO' }]);
    backend.expectOne('/api/achievements/mascots').flush([{ personId: 'p2' }]);
    await Promise.resolve();
    expect(mascots.of('p2')).toBeDefined();
    expect(mascots.any()).toBe(true);
  });
});
