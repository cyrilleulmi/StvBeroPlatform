import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FlipNumber } from '../core/flip-number';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';
import { durationText, preTrainingAttending, preTrainingView } from './pre-training-model';
import { DEFAULT_ROOM, LabelRoom, labelRoom, timeBar, WithTimes } from './time-bar';

/**
 * When an event takes place, as a bar to scale, «Zeitbalken» (TER-31, E-124, E-127): a practice with a pre-training
 * hatched before the practice, every other event filled from start to end, a match day from the departure to the
 * approximate return with its matches numbered (`time-bar.ts`).
 *
 * `place="card"` stands in for the time line of a card of `/termine` and the start page. `place="page"` is the block
 * below the title of the event page. The bar of a practice with a pre-training is `data-testid="pre-training"`; it
 * contains the title and the start («Joggen», «20:00») and, in `pre-training-count` right after the title, how many
 * players are at it (ANM-18). Every other bar is `data-testid="time-bar"`.
 */
@Component({
  selector: 'app-pre-training',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FlipNumber, Icon, NgTemplateOutlet],
  host: { '[attr.data-tag]': 'tag() ?? null' },
  templateUrl: './pre-training.html',
  styleUrl: './pre-training.css',
})
export class PreTrainingDisplay {
  protected readonly t = TEXTS.preTraining;

  readonly event = input.required<WithTimes & { title?: string }>();
  /** «Do 03.12.» */
  readonly day = input('');
  /** «20:20–21:50» */
  readonly period = input('');
  readonly place = input<'card' | 'page'>('card');
  /** Colour of the kind of event (VAR-04) where no card around sets it. */
  readonly tag = input<string | null>();

  protected readonly view = computed(() => preTrainingView(this.event()));
  protected readonly name = computed(() => this.event().title || this.t.practice);
  protected readonly lead = computed(() => durationText(this.view()?.leadMinutes ?? 0));
  protected readonly practice = computed(() => durationText(this.view()?.practiceMinutes ?? 0));
  /**
   * The room a time takes at the width the bar has now (E-200): measured, so that the times stand upright exactly
   * when they would overlap, on a phone as in a wide window, and again when the width changes.
   */
  private readonly room = signal<LabelRoom>(DEFAULT_ROOM);
  /** Every event as a bar to scale (E-124). */
  protected readonly bar = computed(() => timeBar(this.event(), this.room()));
  /** From start to end, for the legend of an event without a pre-training: «1 Std. 30 Min.» */
  protected readonly duration = computed(() => {
    const e = this.event();
    return durationText(Math.round((Date.parse(e.end) - Date.parse(e.start)) / 60_000));
  });
  /**
   * What the bar says, for screen readers: «· 20:20–21:50» right after the day, as the line read before the bar
   * (so the name of a card link stays «Training Do 03.12. · 20:20–21:50 …»), then the pre-training or the matches.
   */
  protected readonly spoken = computed(() => {
    const when = `· ${this.period()}`;
    const v = this.view();
    if (v) return `${when}, ${this.t.spoken(v.title, v.start, v.practiceStart, v.end)}`;
    const b = this.bar();
    if (b?.kind !== 'match-day') return when;
    return [
      when,
      this.t.spokenMatches(
        this.t.trip(b.departure, b.approximateReturn),
        b.opponents.map((o) => this.t.spokenMatch(o.time, o.name)),
      ),
    ].join(', ');
  });
  /** Players who are «dabei» at the pre-training; `null` where no count shows. */
  protected readonly count = computed(() => preTrainingAttending(this.event()));

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  constructor() {
    // Other times: measure again once they are drawn
    afterRenderEffect(() => {
      this.event();
      this.measure();
    });
    // Another width: the card, the window or the phone turned
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.host.nativeElement);
      destroyed.onDestroy(() => observer.disconnect());
    });
  }

  /**
   * The widest time against the width of the bar. `offsetWidth` is the width before the turn, and the block of the
   * bar is as wide upright as flat, so the answer does not flip back and forth.
   */
  private measure(): void {
    const drawing = this.host.nativeElement.querySelector<HTMLElement>('.tb');
    if (!drawing) return;
    const labels = Array.from(drawing.querySelectorAll<HTMLElement>('.tb-time'));
    const widest = Math.max(0, ...labels.map((l) => l.offsetWidth));
    const next = labelRoom(widest, drawing.offsetWidth);
    const now = this.room();
    if (next.label !== now.label || next.gap !== now.gap) this.room.set(next);
  }
}
