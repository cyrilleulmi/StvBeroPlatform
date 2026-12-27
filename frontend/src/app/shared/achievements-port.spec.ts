import { Injectable, Provider, Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AchievementsApi, AchievementsPort, provideAchievementsApi } from './achievements-port';

const heard: string[] = [];

@Injectable({ providedIn: 'root' })
class Store implements AchievementsApi {
  readonly fresh = signal(3);
  forPerson(personId: string): void {
    heard.push(`person ${personId}`);
  }
  pageChanged(): void {
    heard.push('page');
  }
  somethingDone(): void {
    heard.push('done');
  }
}

describe('The port to the achievements (E-259)', () => {
  beforeEach(() => heard.splice(0));

  function port(...providers: Provider[]): AchievementsPort {
    TestBed.configureTestingModule({ providers });
    return TestBed.inject(AchievementsPort);
  }

  it('passes on what was said before the store had loaded', async () => {
    let loaded!: (store: Type<AchievementsApi>) => void;
    const achievements = port(provideAchievementsApi(() => new Promise((resolve) => (loaded = resolve))));
    achievements.forPerson('lea');
    achievements.pageChanged();
    achievements.somethingDone();
    // Somebody else signs in while it loads: only she counts
    achievements.forPerson('anna');
    expect(heard).toEqual([]);
    expect(achievements.fresh()).toBe(0);

    loaded(Store);
    await vi.waitFor(() => expect(achievements.fresh()).toBe(3));
    expect(heard).toEqual(['person anna', 'page', 'done']);

    achievements.somethingDone();
    achievements.forPerson('sara');
    expect(heard.slice(3)).toEqual(['done', 'person sara']);
  });

  it('loads nothing before a page shows to somebody', () => {
    const load = vi.fn(() => Promise.resolve(Store));
    port(provideAchievementsApi(load)).somethingDone();
    expect(load).not.toHaveBeenCalled();
  });

  it('works without achievements, and tries again with the next page when loading failed', async () => {
    const load = vi.fn<() => Promise<Type<AchievementsApi>>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(Store);
    const achievements = port(provideAchievementsApi(load));
    achievements.forPerson('anna');
    achievements.pageChanged();
    achievements.somethingDone();
    await new Promise((resolve) => setTimeout(resolve));
    expect(achievements.fresh()).toBe(0);

    achievements.pageChanged();
    await vi.waitFor(() => expect(achievements.fresh()).toBe(3));
    expect(heard).toEqual(['person anna', 'page', 'done']);
  });

  it('is quiet when nobody stands behind it', () => {
    const achievements = port();
    achievements.forPerson('anna');
    achievements.pageChanged();
    achievements.somethingDone();
    expect(achievements.fresh()).toBe(0);
  });
});
