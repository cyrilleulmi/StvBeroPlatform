import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { MyAchievements } from '../api/types';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { FlipNumber } from '../core/flip-number';
import { LoadError } from '../core/load-error';
import { Detail } from './detail';
import { Mascot } from './mascot';
import { wornLook } from './mascot-levels';
import { byCategory, levelTitle, levelView, onShelf, shelfCount, Shown } from './model';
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
 * picks the team (`?team=`). Everybody sees only her own; coaches and admins also open those of somebody else
 * (`/errungenschaften/person/:personId`, ERR-55), to look at, not to change. What she earned since her last visit is
 * marked as new, and opening the page takes the mark away for the next time (ERR-54).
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
  /** Somebody else whose achievements a coach or admin looks at; without it the logged-in person. */
  readonly personId = input<string>();

  /** The achievements of somebody else. */
  private readonly other = signal<MyAchievements | null>(null);
  /** She looks at somebody else: nothing to tap, to dress or to arrange. */
  protected readonly foreign = computed(() => {
    const id = this.personId();
    return id !== undefined && id !== this.auth.me()?.id;
  });
  protected readonly mine = computed(() => (this.foreign() ? this.other() : this.store.mine()));
  /** The forms of the names: hers; both forms for somebody else, whose gender the page does not know. */
  private readonly gender = computed(() => (this.foreign() ? null : this.store.gender()));
  protected readonly look = computed(() => {
    const mine = this.other();
    if (!this.foreign()) return this.store.look();
    return mine ? wornLook(mine.outfit ?? null, mine.forced ?? {}, mine.series.level) : null;
  });
  protected readonly shelf = computed(() => (this.foreign() ? (this.other()?.shelf ?? {}) : this.store.shelf()));
  protected readonly heading = computed(() => {
    const person = this.other()?.person;
    if (!this.foreign()) return this.t.page.title;
    return person ? this.t.page.titleOf(`${person.firstName} ${person.lastName}`) : this.t.page.plain;
  });

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** The club has achievements switched off (ERR-01). */
  protected readonly off = signal(false);
  protected readonly picked = signal<Shown | null>(null);

  protected readonly teams = computed(() => this.mine()?.teams ?? []);
  protected readonly teamId = computed(() => {
    const teams = this.teams();
    return teams.find((t) => t.team.id === this.team())?.team.id ?? teams[0]?.team.id ?? null;
  });
  private readonly banners = computed(() => {
    const banners = this.store.bannersOf(this.mine(), this.teamId(), this.gender());
    // «New» is hers alone: who looks at somebody else sees what there is, not what she has not seen yet
    return this.foreign() ? banners.map((s) => ({ ...s, fresh: 0 })) : banners;
  });
  /** What wanders stands on the shelf (ERR-64); everything else hangs as a banner. */
  protected readonly trophies = computed(() => onShelf(this.banners()));
  protected readonly shelfCount = computed(() => shelfCount(this.trophies()));
  protected readonly groups = computed(() => byCategory(this.banners().filter((s) => !s.a.trophy)));
  protected readonly level = computed(() => {
    const mine = this.mine();
    return mine ? levelView(mine.series, this.gender()) : null;
  });
  protected readonly mood = computed(() => (!this.foreign() && this.store.queue().length ? 'wow' : 'happy'));

  protected readonly ladder = LEVELS.map((_, level) => ({ level, weeks: weeksTo(level) }));
  protected readonly top = TOP_LEVEL;

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  private pokes = 0;

  constructor() {
    // Again when the person changes: from somebody else back to her own
    effect(() => {
      this.personId();
      untracked(() => void this.load());
    });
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
      const id = this.personId();
      if (!enabled) return;
      if (this.foreign() && id) {
        this.other.set(await this.store.loadPerson(id));
      } else {
        await this.loadOwn();
      }
    } catch (e) {
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Her own, brought up to date. What is marked as new stays marked on this visit and is not new the next time. */
  private async loadOwn(): Promise<void> {
    await this.store.load();
    void this.store.lookedAt();
  }

  protected pick(teamId: string): void {
    void this.router.navigate([], { queryParams: { team: teamId }, replaceUrl: true });
  }

  protected title(level: number): string {
    return levelTitle(level, this.gender());
  }

  /** The easter egg: eight taps on the octopus (ERR-32). */
  protected poke(): void {
    if (++this.pokes === POKES) void this.store.mascotTapped().then(() => this.loadOwn());
  }
}
