import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { FlipNumber } from '../core/flip-number';
import { LoadError } from '../core/load-error';
import { Detail } from './detail';
import { Mascot } from './mascot';
import { byCategory, levelTitle, levelView, onShelf, Shown } from './model';
import { Pennant } from './pennant';
import { LEVELS, TOP_LEVEL, weeksTo } from './series';
import { TrophyShelf } from './shelf';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/** One tap per arm. */
const POKES = 8;

/**
 * «Meine Errungenschaften» (`/errungenschaften`, ERR-50): the series of answering on time with the mascot of the
 * level, her shelf of trophies, and the banners of the club and of one team by category. Who plays in several teams
 * picks the team (`?team=`). Everybody sees only her own.
 */
@Component({
  selector: 'app-achievements-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FlipNumber, Mascot, Pennant, Detail, LoadError, TrophyShelf],
  host: { '(document:keydown.escape)': 'picked.set(null)' },
  templateUrl: './achievements-page.html',
  styleUrl: './achievements-page.css',
})
export class AchievementsPage {
  protected readonly store = inject(AchievementsStore);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly t = TEXTS;

  /** The team whose banners show; without it the first team of the person. */
  readonly team = input<string>();

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** The club has achievements switched off (ERR-01). */
  protected readonly off = signal(false);
  protected readonly picked = signal<Shown | null>(null);

  protected readonly teams = computed(() => this.store.mine()?.teams ?? []);
  protected readonly teamId = computed(() => {
    const teams = this.teams();
    return teams.find((t) => t.team.id === this.team())?.team.id ?? teams[0]?.team.id ?? null;
  });
  private readonly banners = computed(() => this.store.banners(this.teamId()));
  /** What wanders stands on the shelf (ERR-64); everything else hangs as a banner. */
  protected readonly trophies = computed(() => onShelf(this.banners()));
  protected readonly groups = computed(() => byCategory(this.banners().filter((s) => !s.a.trophy)));
  protected readonly level = computed(() => {
    const mine = this.store.mine();
    return mine ? levelView(mine.series, this.store.gender()) : null;
  });
  protected readonly mood = computed(() => (this.store.queue().length ? 'wow' : 'happy'));

  protected readonly ladder = LEVELS.map((_, level) => ({ level, weeks: weeksTo(level) }));
  protected readonly top = TOP_LEVEL;

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  private pokes = 0;

  constructor() {
    void this.load();
    // The row of levels keeps the current one in the middle
    effect(() => {
      this.level();
      const strip = this.strip()?.nativeElement;
      setTimeout(() => {
        const now = strip?.querySelector<HTMLElement>('.now');
        if (strip && now) strip.scrollTo({ left: now.offsetLeft - (strip.clientWidth - now.clientWidth) / 2 });
      });
    });
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const enabled = await this.store.isEnabled();
      this.off.set(!enabled);
      if (enabled) await this.store.load();
    } catch (e) {
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected pick(teamId: string): void {
    void this.router.navigate([], { queryParams: { team: teamId }, replaceUrl: true });
  }

  protected title(level: number): string {
    return levelTitle(level, this.store.gender());
  }

  /** The easter egg: eight taps on the octopus (ERR-32). */
  protected poke(): void {
    if (++this.pokes === POKES) void this.store.mascotTapped().then(() => this.store.load());
  }
}
