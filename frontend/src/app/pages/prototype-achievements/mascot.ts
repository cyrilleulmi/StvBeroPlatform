import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

export type Mood = 'happy' | 'wow' | 'sad';

/** The arms of one side, from the outside in; the other side is the mirror image. */
const ARMS = ['M30 64C16 68 12 82 5 85', 'M38 72C28 82 27 95 17 100', 'M47 77C43 89 42 100 33 106', 'M56 79C56 91 55 102 49 109'];
/** The outermost arm thrown up. */
const ARM_UP = 'M30 60C15 54 12 38 17 26';
/** The levels whose mascot holds something up: pencil, alarm clock, calendar, crystal ball. */
const HOLDING = [1, 5, 6, 14];

/**
 * PROTOTYPE (throwaway): «Okti», an octopus with eight arms and a face. Every level of the series has its own: it
 * wears or holds what fits the title. A level that was never reached shows as an outline with a question mark.
 * A tap tickles it.
 */
@Component({
  selector: 'app-proto-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  host: {
    '[attr.data-mood]': 'mood()',
    '[attr.data-level]': 'level()',
    '[attr.data-secret]': 'secret() ? "" : null',
    '[attr.data-tickled]': 'tickled() ? "" : null',
  },
  templateUrl: './mascot.html',
  styleUrl: './mascot.css',
})
export class Mascot {
  readonly mood = input<Mood>('happy');
  readonly size = input(96);
  /** The level of the series it is dressed for; `null`: as it comes. */
  readonly level = input<number | null>(null);
  readonly secret = input(false);
  /** Only a picture: nothing to tap. */
  readonly decor = input(false);
  readonly poked = output<void>();
  protected readonly tickled = signal(false);
  protected readonly sides = [false, true];
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** The arms of a side. The left outer arm goes up to hold something, both go up to cheer. */
  protected arms(mirror: boolean): string[] {
    const holding = !mirror && !this.secret() && HOLDING.includes(this.level() ?? -1);
    return this.mood() === 'wow' || holding ? [ARM_UP, ...ARMS.slice(1)] : ARMS;
  }

  protected tickle(): void {
    this.poked.emit();
    this.tickled.set(false);
    clearTimeout(this.timer);
    // Next frame, so that the wiggle starts again on every tap
    requestAnimationFrame(() => this.tickled.set(true));
    this.timer = setTimeout(() => this.tickled.set(false), 500);
  }
}
