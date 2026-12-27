import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MvpMarks } from './mvp';

describe('MVP marks of the lists (ERR-44, E-262)', () => {
  let backend: HttpTestingController;
  const failed = { status: 401, statusText: 'Unauthorized' };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    backend = TestBed.inject(HttpTestingController);
  });
  afterEach(() => backend.verify());

  it('are asked for again after a load that failed, and once while they are fresh', async () => {
    const marks = TestBed.inject(MvpMarks);
    marks.refresh();
    backend.expectOne('/api/achievements/mvps').flush(null, failed);
    await Promise.resolve();

    marks.refresh();
    backend.expectOne('/api/achievements/mvps').flush([{ teamId: 't1', person: { id: 'p1' } }]);
    await Promise.resolve();
    expect(marks.is('p1', 't1')).toBe(true);

    marks.refresh();
    backend.expectNone('/api/achievements/mvps');
  });
});
