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
} from '../api/types';
import { AuthService } from '../core/auth.service';
import { Achievement, achievements, Gender } from './catalogue';
import { INFOS } from './catalogue-list';
import type { Shelf } from './mascot-items';
import { Look, wornLook } from './mascot-levels';
import { board, News, Shown, toNews } from './model';

/** How long the news are not asked for again when only the page changed. */
const QUIET = 60_000;
/** How many banners are announced in a row at most. */
const MOST_AT_ONCE = 3;
/** After something was done, the news are asked for once things have settled. */
const SETTLE = 1200;

/**
 * The achievements of the logged-in person (ERR-50, ERR-51): the catalogue, what she has, and what is new. The
 * news are asked for when the app opens, when the page changes (at most once a minute) and after something was
 * done; while the club has achievements switched off, they are not asked for again. Of many news at once only the
 * three newest are announced.
 */
@Injectable({ providedIn: 'root' })
export class AchievementsStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly catalogue = signal<Achievement[]>([]);
  readonly mine = signal<MyAchievements | null>(null);
  /** `null`: not asked yet. */
  readonly enabled = signal<boolean | null>(null);
  /** What waits to be announced; the first one shows. */
  readonly queue = signal<News[]>([]);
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
    this.wardrobe.set(wardrobe);
    this.outfit.set(wardrobe.outfit ?? null);
    this.forced.set(wardrobe.forced ?? {});
    this.shelf.set(wardrobe.shelf);
  }

  /** The banners of the club and of this team, as the person sees them. */
  banners(teamId: string | null): Shown[] {
    const mine = this.mine();
    if (!mine) return [];
    const team = mine.teams.find((t) => t.team.id === teamId);
    const club = board(this.catalogue(), 'CLUB', mine.club.settings, mine.club.earned, this.gender());
    const own = team ? board(this.catalogue(), 'TEAM', team.settings, team.earned, this.gender(), team.opponents) : [];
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
    this.asked = Date.now();
    try {
      const list = await firstValueFrom(this.http.get<AchievementNewsList>('/api/achievements/news'));
      this.enabled.set(list.enabled);
      if (!list.enabled || list.news.length === 0) return;
      const catalogue = await this.loadCatalogue();
      const known = new Set(this.queue().map((n) => n.id));
      const fresh = list.news
        .filter((item) => !known.has(item.id))
        .map((item) =>
          toNews(item, catalogue, this.gender(), item.subject && item.name ? [{ opponent: item.subject, title: item.name }] : []),
        )
        .filter((n): n is News => n !== null);
      // Much at once (the first visit after a long time): the newest are announced, the banners show the rest
      const told = fresh.slice(-MOST_AT_ONCE);
      const silent = fresh.slice(0, -MOST_AT_ONCE).map((n) => n.id);
      if (silent.length > 0) void firstValueFrom(this.http.post('/api/achievements/news/seen', { ids: silent }));
      this.queue.update((queue) => [...queue, ...told]);
    } catch {
      // News are a nicety: without them the app works as before
    }
  }

  /** The first banner was shown: the next one, and the backend knows she has seen it. */
  async shown(news: News): Promise<void> {
    this.queue.update((queue) => queue.filter((n) => n.id !== news.id));
    try {
      await firstValueFrom(this.http.post('/api/achievements/news/seen', { ids: [news.id] }));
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
