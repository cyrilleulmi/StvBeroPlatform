import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { FlipNumber } from '../core/flip-number';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';
import { PreTrainingDesigns } from './pre-training-designs';
import { durationText, preTrainingAttending, preTrainingView } from './pre-training-model';
import { timeBar, WithTimes } from './time-bar';

/**
 * When an event takes place, with its pre-training if it has one (TER-31): «Do 03.12. · 20:20–21:50», and for a
 * practice with a pre-training the order of the evening as stops on a line, «Ablauf» (E-121), or as a time bar,
 * «Zeitbalken» (PROTOTYPE, E-123: the two remain to compare, see `PreTrainingDesigns`). Proposal C draws the bar for
 * every event, also without a pre-training, and for match days their matches (E-124, `time-bar.ts`).
 *
 * `place="card"` stands in for the time line of a card of `/termine` and the start page; an event without a
 * pre-training reads exactly as before. `place="page"` is the block below the title of the event page; the host
 * mounts it only for an event with a pre-training. The element `data-testid="pre-training"` contains the title and
 * the start («Joggen», «20:00») and, in `pre-training-count` right after the title, how many players are at it
 * (ANM-18).
 */
@Component({
  selector: 'app-pre-training',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FlipNumber, Icon, NgTemplateOutlet],
  host: {
    '[attr.data-design]': "view() || (design() === 'c' && bar()) ? design() : null",
    '[attr.data-tag]': 'tag() ?? null',
    '[attr.data-patterns]': "design() === 'c' ? designs.patterns() : null",
  },
  templateUrl: './pre-training.html',
  styleUrl: './pre-training.css',
})
export class PreTrainingDisplay {
  protected readonly designs = inject(PreTrainingDesigns);
  protected readonly t = TEXTS.preTraining;
  protected readonly design = this.designs.design;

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
  /** Proposal C: every event as a bar to scale (E-124). */
  protected readonly bar = computed(() => timeBar(this.event()));
  /** From start to end, for the legend of an event without a pre-training: «1 Std. 30 Min.» */
  protected readonly duration = computed(() => {
    const e = this.event();
    return durationText(Math.round((Date.parse(e.end) - Date.parse(e.start)) / 60_000));
  });
  /** What the bar says, for screen readers. */
  protected readonly spoken = computed(() => {
    const v = this.view();
    if (v) return this.t.spoken(v.title, v.start, v.practiceStart, v.end);
    const b = this.bar();
    if (b?.kind !== 'match-day') return this.period();
    return this.t.spokenMatches(
      this.t.trip(b.departure, b.approximateReturn),
      b.opponents.map((o) => this.t.spokenMatch(o.time, o.name)),
    );
  });
  /** Players who are «dabei» at the pre-training; `null` where no count shows. */
  protected readonly count = computed(() => preTrainingAttending(this.event()));

  constructor() {
    // The switch bar of the proposals exists while a pre-training is on the page
    effect((onCleanup) => {
      if (this.view()) onCleanup(this.designs.show());
    });
  }
}
