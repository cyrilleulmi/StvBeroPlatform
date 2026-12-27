import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  AchievementCatalogueEntry,
  AchievementNewsList,
  MascotItemId,
  MascotWardrobe,
  MyAchievements,
  TrophyShelf,
} from '@stv/api/types';
import { AuthService } from '@stv/core/auth.service';
import { Achievement, achievements, Gender } from './catalogue';
import { INFOS } from './catalogue-list';
import type { Shelf } from './mascot-items';
import { Look, wornLook } from './mascot-levels';
import { board, idsOf, News, Shown, toNews, toTell } from './model';
import { Mascots } from '@stv/shared/mascots';

/** How long the news are not asked for again when only the page changed. */
const QUIET = 60_000;
/** After something was done, the news are asked for once things have settled. */
const SETTLE = 1200;

/**
 * The achievements of the logged-in person (ERR-50, ERR-51): the catalogue, what she has, and what is new. The
 * news are asked for when the app opens, when the page changes (at most once a minute) and after something was
 * done; while the club has achievements switched off, they are not asked for again. More than three achievements
 * at once are told as one banner. What she has not looked at yet counts as new (ERR-54).
 */
@Injectable({ providedIn: 'root' })
export class AchievementsStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly mascots = inject(Mascots);

  readonly catalogue = signal<Achievement[]>([]);
  readonly mine = signal<MyAchievements | null>(null);
  /** `null`: not asked yet. */
  readonly enabled = signal<boolean | null>(null);
  /** What waits to be announced; the first one shows. */
  readonly queue = signal<News[]>([]);
  /** How many achievements she earned and has not looked at yet: the bubble on the tile (ERR-54). */
  readonly fresh = signal(0);
  readonly gender = computed<Gender>(() => this.auth.me()?.gender ?? null);
  /** The points, the gadgets and the shop (ERR-60 to ERR-62); `null`: not asked yet. */
  readonly wardrobe = signal<MascotWardrobe | null>(null);
  /** What the person dressed the mascot in; `null`: it wears what belongs to her level. */
  readonly outfit = signal<Look | null>(null);
  /** What the mascot wears by itself over that: the design of the MVP while she is one (ERR-66). */
  readonly forced = signal<Look>({});
  /** How her shelf of trophies is arranged (ERR-65). */
  readonly shelf = signal<Shelf>({});
  /** What the mascot wears in the end; `null`: what belongs to her level. */
  readonly look = computed<Look | null>(() => wornLook(this.outfit(), this.forced(), this.mine()?.series.level));

  private person: string | null = null;
  private asked = 0;
  /** When she last looked at her achievements: news asked for before that say nothing about what is new. */
  private looked = 0;
  private running: Promise<void> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  async loadCatalogue(): Promise<Achievement[]> {
    if (this.catalogue().length === 0) {
      const entries = await firstValueFrom(this.http.get<AchievementCatalogueEntry[]>('/api/achievements/catalogue'));
      this.catalogue.set(achievements(INFOS, entries));
    }
    return this.catalogue();
  }

  /** The series and the banners, brought up to date by the backend. */
  async load(): Promise<void> {
    await this.loadCatalogue();
    const mine = await firstValueFrom(this.http.get<MyAchievements>('/api/achievements/me'));
    this.mine.set(mine);
    this.outfit.set(mine.outfit ?? null);
    this.forced.set(mine.forced ?? {});
    this.shelf.set(mine.shelf);
  }

  /** The gadgets, what they cost and what the mascot wears. */
  async loadWardrobe(): Promise<void> {
    this.dressed(await firstValueFrom(this.http.get<MascotWardrobe>('/api/achievements/mascot')));
  }

  /** Dresses the mascot; what the look leaves out is taken off. */
  async wear(look: Look): Promise<void> {
    this.dressed(await firstValueFrom(this.http.put<MascotWardrobe>('/api/achievements/mascot/outfit', look)));
  }

  /** The mascot wears what belongs to the level again. */
  async wearLevel(): Promise<void> {
    this.dressed(await firstValueFrom(this.http.delete<MascotWardrobe>('/api/achievements/mascot/outfit')));
  }

  /** Arranges the shelf of trophies; what the shelf leaves out is taken away. */
  async arrange(shelf: TrophyShelf): Promise<void> {
    this.dressed(await firstValueFrom(this.http.put<MascotWardrobe>('/api/achievements/mascot/shelf', shelf)));
  }

  /** Buys a gadget of the shop with points. */
  async buy(item: MascotItemId): Promise<void> {
    this.dressed(await firstValueFrom(this.http.post<MascotWardrobe>(`/api/achievements/mascot/items/${item}`, null)));
  }

  private dressed(wardrobe: MascotWardrobe): void {
    // The lists show her mascot too: they ask again
    if (this.wardrobe() !== null) this.mascots.forget();
    this.wardrobe.set(wardrobe);
    this.outfit.set(wardrobe.outfit ?? null);
    this.forced.set(wardrobe.forced ?? {});
    this.shelf.set(wardrobe.shelf);
  }

  /** The achievements of somebody else, for coaches and admins (ERR-55). */
  async loadPerson(personId: string): Promise<MyAchievements> {
    await this.loadCatalogue();
    return firstValueFrom(this.http.get<MyAchievements>(`/api/achievements/persons/${personId}`));
  }

  /** She has opened her achievements: nothing is new any more (ERR-54). What shows keeps its mark for this visit. */
  async lookedAt(): Promise<void> {
    this.looked = Date.now();
    if (this.fresh() === 0 && !this.hasFresh()) return;
    this.fresh.set(0);
    try {
      await firstValueFrom(this.http.post('/api/achievements/viewed', null));
    } catch {
      // It stays new until the next visit
    }
  }

  private hasFresh(): boolean {
    const mine = this.mine();
    return !!mine && [mine.club.earned, ...mine.teams.map((t) => t.earned)].some((list) => list.some((e) => e.fresh > 0));
  }

  /** The banners of the club and of this team, as the logged-in person sees them. */
  banners(teamId: string | null): Shown[] {
    return this.bannersOf(this.mine(), teamId, this.gender());
  }

  /** The banners of the club and of a team of somebody, in the forms of that gender. */
  bannersOf(mine: MyAchievements | null, teamId: string | null, gender: Gender): Shown[] {
    if (!mine) return [];
    const team = mine.teams.find((t) => t.team.id === teamId);
    const club = board(this.catalogue(), 'CLUB', mine.club.settings, mine.club.earned, gender);
    const own = team ? board(this.catalogue(), 'TEAM', team.settings, team.earned, gender, team.opponents, team.role) : [];
    // In the order of the catalogue, whoever they belong to
    const order = new Map(this.catalogue().map((a, i) => [a.id, i]));
    return [...club, ...own].sort((x, y) => order.get(x.a.id)! - order.get(y.a.id)!);
  }

  /** Somebody else is logged in now: nothing of the person before stays. */
  forPerson(personId: string): void {
    if (this.person === personId) return;
    this.person = personId;
    this.mine.set(null);
    this.wardrobe.set(null);
    this.outfit.set(null);
    this.forced.set({});
    this.shelf.set({});
    this.queue.set([]);
    this.fresh.set(0);
    this.looked = 0;
    this.enabled.set(null);
    this.asked = 0;
  }

  /** The page changed: ask for news, unless that was done a moment ago. */
  pageChanged(): void {
    if (this.enabled() === false || Date.now() - this.asked < QUIET) return;
    void this.refreshNews();
  }

  /** Something was done that may have earned something. */
  somethingDone(): void {
    if (this.enabled() === false) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refreshNews(), SETTLE);
  }

  /** Asks for the news; several callers at the same moment share one request. */
  refreshNews(): Promise<void> {
    this.running ??= this.askForNews().finally(() => (this.running = undefined));
    return this.running;
  }

  /** Whether the club has achievements switched on (ERR-01); asks once if that is not known yet. */
  async isEnabled(): Promise<boolean> {
    if (this.enabled() === null) await this.refreshNews();
    return this.enabled() === true;
  }

  private async askForNews(): Promise<void> {
    // Nobody is signed in (any more): a question that was planned before she signed out is not asked
    if (!this.auth.me()) return;
    const started = Date.now();
    this.asked = started;
    try {
      const list = await firstValueFrom(this.http.get<AchievementNewsList>('/api/achievements/news'));
      this.enabled.set(list.enabled);
      // An answer that was on its way while she opened her achievements counts what she has seen by now
      this.fresh.set(list.enabled && this.looked < started ? list.fresh : 0);
      if (!list.enabled || list.news.length === 0) return;
      const catalogue = await this.loadCatalogue();
      const known = new Set(this.queue().flatMap(idsOf));
      const fresh = list.news
        .filter((item) => !known.has(item.id))
        .map((item) =>
          toNews(item, catalogue, this.gender(), item.subject && item.name ? [{ opponent: item.subject, title: item.name }] : []),
        )
        .filter((n): n is News => n !== null);
      // Much at once (the first visit after a long time): one banner says so, the page marks what is new
      this.queue.update((queue) => [...queue, ...toTell(fresh)]);
    } catch {
      // News are a nicety: without them the app works as before. Not answered is not asked: the next page asks
      // again, also after a sign-out gave the question up (E-262)
      if (this.asked === started) this.asked = 0;
    }
  }

  /** The first banner was shown: the next one, and the backend knows she has seen it. */
  async shown(news: News): Promise<void> {
    this.queue.update((queue) => queue.filter((n) => n.id !== news.id));
    try {
      await firstValueFrom(this.http.post('/api/achievements/news/seen', { ids: idsOf(news) }));
    } catch {
      // It is told again the next time
    }
  }

  /** The easter egg: the octopus was tapped eight times. */
  async mascotTapped(): Promise<void> {
    await firstValueFrom(this.http.post('/api/achievements/mascot', null));
    await this.refreshNews();
  }
}
