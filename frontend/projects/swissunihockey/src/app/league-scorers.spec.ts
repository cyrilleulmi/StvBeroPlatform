import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { LeagueScorers } from '@stv/api/types';
import { LeagueScorersPage } from './league-scorers';

const URL = '/api/teams/t1/league/scorers';

function answer(over: Partial<LeagueScorers> = {}): LeagueScorers {
  return {
    teamId: 't1',
    teamName: 'Team 1',
    linked: true,
    loadedAt: '2026-11-22T10:20:00+01:00',
    complete: true,
    loading: false,
    reloadAfterSeconds: 120,
    matches: 1,
    withReport: 1,
    goals: 1,
    goalsNamed: 1,
    scorers: [{ rank: 1, name: 'A. Muster', team: 'Team 1', own: true, goals: 1, assists: 0, points: 1 }],
    ...over,
  };
}

describe('The open page of the scorers brings itself up to date (SUH-19)', () => {
  let backend: HttpTestingController;
  let page: ComponentFixture<LeagueScorersPage>;
  let visibility: DocumentVisibilityState;

  beforeEach(async () => {
    vi.useFakeTimers();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
    page = TestBed.createComponent(LeagueScorersPage);
    page.componentRef.setInput('teamId', 't1');
    page.detectChanges();
  });
  afterEach(() => {
    backend.verify();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function flush(data: LeagueScorers): Promise<void> {
    backend.expectOne(URL).flush(data);
    await settle();
  }
  async function settle(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
    page.detectChanges();
  }
  const text = () => (page.nativeElement as HTMLElement).textContent;

  it('asks again when the backend says so and keeps what is shown meanwhile', async () => {
    await flush(answer());
    expect(text()).toContain('Stand: So 22.11.2026, 10:20');
    expect(text()).toContain('Heute wird gespielt.');
    await vi.advanceTimersByTimeAsync(119_000);
    backend.expectNone(URL);
    await vi.advanceTimersByTimeAsync(1_000);
    page.detectChanges();
    expect(text()).toContain('A. Muster');
    await flush(answer({ loadedAt: '2026-11-22T10:30:00+01:00', reloadAfterSeconds: null }));
    expect(text()).toContain('10:30');
    expect(text()).not.toContain('Heute wird gespielt.');
    await vi.advanceTimersByTimeAsync(3_600_000);
  });

  it('says that the rest is still loading', async () => {
    await flush(answer({ complete: false, loading: true, reloadAfterSeconds: 10 }));
    expect(text()).toContain('Es werden noch Spielberichte gelesen.');
    expect(text()).not.toContain('nicht erreichbar');
    await vi.advanceTimersByTimeAsync(10_000);
    await flush(answer({ reloadAfterSeconds: null }));
    expect(text()).not.toContain('Es werden noch Spielberichte gelesen.');
  });

  it('asks nothing while it is hidden and catches up when it is visible again', async () => {
    await flush(answer());
    visibility = 'hidden';
    await vi.advanceTimersByTimeAsync(600_000);
    backend.expectNone(URL);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    await flush(answer({ reloadAfterSeconds: null }));
  });

  it('keeps the list when a reload fails, and stops when the page is left', async () => {
    await flush(answer());
    await vi.advanceTimersByTimeAsync(120_000);
    backend.expectOne(URL).flush(null, { status: 502, statusText: 'Bad Gateway' });
    await settle();
    expect(text()).toContain('A. Muster');
    await vi.advanceTimersByTimeAsync(120_000);
    await flush(answer());
    page.destroy();
    await vi.advanceTimersByTimeAsync(600_000);
  });
});
