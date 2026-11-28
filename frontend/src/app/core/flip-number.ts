import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';

/** How long one flip takes: the old half leaves, then the new half arrives (styles.css, `.flip`). */
const FLIP_MS = 420;

interface Flip {
  old: string;
  /** `up`: the number grew, the card flips down; `down`: it shrank, the card flips up. */
  direction: 'up' | 'down';
}

/**
 * A number that flips like a card of a hall scoreboard when it changes (E-122). Counting up, the upper half of the
 * old number falls forward and the lower half of the new one lands; counting down the other way round, the lower
 * half of the old number swings up and the upper half of the new one comes down. Not on the first render, and not
 * with reduced motion.
 *
 * The number is in the text once (screen readers and tests read «8»); the flaps draw it from `data-value` with
 * CSS and are hidden from screen readers. Styles: `.flip` in styles.css.
 */
@Component({
  selector: 'app-flip-number',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flip',
    '[attr.data-flipping]': 'flip() ? flip()!.direction : null',
  },
  template: `{{ value() }}@if (flip(); as f) {<span class="flip-flap" data-role="stay" aria-hidden="true" [attr.data-value]="f.old"></span
      ><span class="flip-flap" data-role="leave" aria-hidden="true" [attr.data-value]="f.old"></span
      ><span class="flip-flap" data-role="arrive" aria-hidden="true" [attr.data-value]="value()"></span>}`,
})
export class FlipNumber {
  readonly value = input.required<number>();

  /** The number before the change and the direction while the flip runs, otherwise `null`. */
  protected readonly flip = signal<Flip | null>(null);
  private shown: number | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const value = this.value();
      untracked(() => {
        if (this.shown !== null && this.shown !== value) {
          this.start({ old: String(this.shown), direction: value > this.shown ? 'up' : 'down' });
        }
        this.shown = value;
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  private start(flip: Flip): void {
    clearTimeout(this.timer);
    // A new flip starts from the number that was just shown
    this.flip.set(null);
    queueMicrotask(() => {
      this.flip.set(flip);
      this.timer = setTimeout(() => this.flip.set(null), FLIP_MS);
    });
  }
}
