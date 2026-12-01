import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { dress, levelLook, Look } from './mascot-items';

export type Mood = 'happy' | 'wow' | 'sad';

/** The arms of one side, from the outside in; the other side is the mirror image. */
const ARMS = ['M30 64C16 68 12 82 5 85', 'M38 72C28 82 27 95 17 100', 'M47 77C43 89 42 100 33 106', 'M56 79C56 91 55 102 49 109'];
/** The outermost arm thrown up: its end is the hand. */
const ARM_UP = 'M30 60C15 54 12 38 17 26';

/**
 * «Okti», an octopus with eight arms and a face (ERR-13, ERR-60). It wears a look: a colour or design, a
 * background, a hat, something in the face, round the neck and in each hand. Without a look of its own it wears
 * what belongs to a level of the series. A level that was never reached shows as an outline with a question mark.
 * A tap tickles it.
 */
@Component({
  selector: 'app-achievement-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  host: {
    '[attr.data-mood]': 'mood()',
    '[attr.data-fx]': 'secret() ? null : (dressed().skin.fx ?? null)',
    '[attr.data-secret]': 'secret() ? "" : null',
    '[attr.data-tickled]': 'tickled() ? "" : null',
    '[attr.data-still]': 'still() ? "" : null',
  },
  templateUrl: './mascot.html',
  styleUrl: './mascot.css',
})
export class Mascot {
  readonly mood = input<Mood>('happy');
  readonly size = input(96);
  /** What it wears. Without it: what belongs to `level`. */
  readonly look = input<Look | null>(null);
  /** The level of the series it is dressed for when it has no look of its own. */
  readonly level = input<number | null>(null);
  readonly secret = input(false);
  /** Only a picture: nothing to tap. */
  readonly decor = input(false);
  /** Does not move: for many of them on one page. */
  readonly still = input(false);
  readonly poked = output<void>();
  protected readonly tickled = signal(false);
  protected readonly sides = [false, true];
  protected readonly dressed = computed(() => dress(this.look() ?? levelLook(this.level())));
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** The arms of a side. The outer arm goes up to hold something, both go up to cheer. */
  protected arms(mirror: boolean): string[] {
    const dressed = this.dressed();
    const holding = !this.secret() && (mirror ? dressed.right : dressed.left) !== null;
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
