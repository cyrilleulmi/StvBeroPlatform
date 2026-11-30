import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FlipNumber } from '../../core/flip-number';
import { Gender, GENDER_NAMES, TEAMS } from './catalogue';
import { CELEBRATIONS, News, PrototypeState, Shown } from './demo';
import { Detail } from './detail';
import { Matchday } from './matchday';
import { Mascot } from './mascot';
import { Pennant } from './pennant';
import { LEVELS, TOP_LEVEL, weeksTo } from './series';
import { Toast } from './toast';

/** How long a banner stays, in milliseconds. */
const STAY = 6000;
/** One tap per arm. */
const POKES = 8;
/** What a match can bring at once. */
const AFTER_MATCH = ['hattrick', 'party-started', 'tenth-goal'];

/**
 * PROTOTYPE (throwaway): the achievements of a player in the design «Hallenwimpel», on `/prototyp/errungenschaften`.
 * Only in test mode. Nothing is stored in the backend; the demo person is made up. The box at the top is the tool of
 * the prototype: who the person is, where the banner comes from, and buttons that let things happen.
 */
@Component({
  selector: 'app-achievements-prototype',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FlipNumber, Mascot, Pennant, Detail, Toast, Matchday],
  host: { '(document:keydown.escape)': 'picked.set(null)' },
  templateUrl: './achievements-prototype.html',
  styleUrl: './achievements-prototype.css',
})
export class AchievementsPrototype {
  protected readonly state = inject(PrototypeState);
  protected readonly genders = Object.entries(GENDER_NAMES) as [Gender, string][];
  protected readonly teams = TEAMS;

  protected readonly picked = signal<Shown | null>(null);
  protected readonly place = signal<'top' | 'bottom'>('top');
  /** What waits to be announced; the first one shows. */
  protected readonly queue = signal<News[]>([]);
  protected readonly showing = computed(() => this.queue().slice(0, 1));
  /** The mascot is sad for a moment after a level was lost. */
  private readonly lost = signal(false);
  protected readonly mood = computed(() => (this.lost() ? 'sad' : this.queue().length ? 'wow' : 'happy'));

  protected readonly ladder = LEVELS.map((_, level) => ({ level, weeks: weeksTo(level) }));
  protected readonly top = TOP_LEVEL;

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');
  private turn = 0;
  private pokes = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // The row of levels keeps the current one in the middle
    effect(() => {
      this.state.level();
      const strip = this.strip()?.nativeElement;
      setTimeout(() => {
        const now = strip?.querySelector<HTMLElement>('.now');
        if (strip && now) strip.scrollTo({ left: now.offsetLeft - (strip.clientWidth - now.clientWidth) / 2, behavior: 'smooth' });
      });
    });
  }

  /** The next of the examples that this person can get. */
  protected celebrate(): void {
    const open = CELEBRATIONS.filter((id) => this.state.visible().some((s) => s.a.id === id));
    this.announce(open[this.turn++ % open.length]);
  }

  protected afterMatch(): void {
    this.announce(...AFTER_MATCH);
  }

  protected week(onTime: boolean): void {
    const news = this.state.week(onTime);
    this.lost.set(!onTime);
    if (!onTime) setTimeout(() => this.lost.set(false), 3500);
    if (news) this.show(news);
  }

  protected reset(): void {
    this.state.resetPlay();
    this.queue.set([]);
    this.lost.set(false);
    this.turn = 0;
    this.pokes = 0;
  }

  /** The easter egg: eight taps on the octopus. */
  protected poke(): void {
    if (++this.pokes === POKES) this.announce('mascot');
  }

  /** A tap on the banner opens what it announces. */
  protected open(news: News): void {
    if (news.kind === 'achievement') this.picked.set(news.shown);
    this.next();
  }

  protected next(): void {
    this.queue.update((queue) => queue.slice(1));
    this.arm();
  }

  private announce(...ids: string[]): void {
    this.picked.set(null);
    this.show(...ids.map((id): News => ({ kind: 'achievement', shown: this.state.earn(id) })));
  }

  private show(...news: News[]): void {
    const idle = this.queue().length === 0;
    this.queue.update((queue) => [...queue, ...news]);
    if (idle) this.arm();
  }

  /** Every banner leaves on its own. */
  private arm(): void {
    clearTimeout(this.timer);
    if (this.queue().length) this.timer = setTimeout(() => this.next(), STAY);
  }
}
