import { Injectable, InjectionToken, Injector, Provider, Signal, Type, computed, inject, signal } from '@angular/core';

/** What the rest of the app needs of the achievements without knowing them. Their store has it. */
export interface AchievementsApi {
  /** How many achievements she earned and has not looked at yet: the bubble on the tile (ERR-54). */
  readonly fresh: Signal<number>;
  forPerson(personId: string): void;
  pageChanged(): void;
  somethingDone(): void;
}

type LoadAchievements = () => Promise<Type<AchievementsApi>>;

const ACHIEVEMENTS_API = new InjectionToken<LoadAchievements>('achievements');

/** Who stands behind the port. It is loaded when somebody is logged in and a page shows. */
export function provideAchievementsApi(load: LoadAchievements): Provider {
  return { provide: ACHIEVEMENTS_API, useValue: load };
}

/**
 * The achievements as the rest of the app sees them (E-259): the frame says who is logged in and that the page
 * changed, the interceptor that something was done, the start page asks how much is new. Everybody can call it at
 * once; the store behind it loads later and then hears what was said meanwhile. Without achievements, or if they
 * cannot be loaded, nothing is new and the app works as before.
 */
@Injectable({ providedIn: 'root' })
export class AchievementsPort {
  private readonly load = inject(ACHIEVEMENTS_API, { optional: true });
  private readonly injector = inject(Injector);
  private readonly api = signal<AchievementsApi | null>(null);
  private loading = false;

  private person: string | null = null;
  /** What was said before the store was there. */
  private page = false;
  private done = false;

  readonly fresh = computed(() => this.api()?.fresh() ?? 0);

  /** The logged-in person: what belongs to somebody else goes away. */
  forPerson(personId: string): void {
    this.person = personId;
    this.api()?.forPerson(personId);
  }

  pageChanged(): void {
    const api = this.api();
    if (api) return api.pageChanged();
    this.page = true;
    void this.start();
  }

  /** Something was done that may have earned something. */
  somethingDone(): void {
    const api = this.api();
    if (api) return api.somethingDone();
    this.done = true;
  }

  private async start(): Promise<void> {
    if (!this.load || this.loading) return;
    this.loading = true;
    try {
      const api = this.injector.get(await this.load());
      if (this.person !== null) api.forPerson(this.person);
      if (this.page) api.pageChanged();
      if (this.done) api.somethingDone();
      this.api.set(api);
    } catch {
      // The next page tries again
    } finally {
      this.loading = false;
    }
  }
}
