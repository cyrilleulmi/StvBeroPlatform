import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { Particles } from './mascot-art';
import { dress, levelLook, Look } from './mascot-items';
import { STICK_HAND, STICK_TOP } from './mascot-stick';

export type Mood = 'happy' | 'wow' | 'sad';

/** The arms of one side, from the outside in; the other side is the mirror image. */
const ARMS = ['M30 64C16 68 12 82 5 85', 'M38 72C28 82 27 95 17 100', 'M47 77C43 89 42 100 33 106', 'M56 79C56 91 55 102 49 109'];
/** The outermost arm lifted to hold something: its end is the hand. */
const ARM_UP = 'M30 62C16 58 11 46 14 36';
/** The outermost arm lowered to the stick it grips. */
const ARM_HOLD = `M30 64C22 64 15 69 ${STICK_HAND.x} ${STICK_HAND.y}`;
/**
 * The picture is a square of this many units: the 144 around the octopus (60/48 is its middle) and, on the side of
 * the stick, room for the blade that points outwards. So the octopus stands a little off the middle, and the
 * octopus with its stick in the middle.
 */
const PICTURE = 164;
const STICK_ROOM = PICTURE - 144;
/** The round background: 140 units around the middle of the octopus. */
const DISC = 140;
/** Where the lifted hand is, and how much larger than the octopus what it holds is drawn. */
const HAND = { x: 14, y: 36, scale: 1.2 };

/** How long after the start a particle sets off, by the way it flies. */
const DELAYS: Record<Particles['kind'], (i: number) => number> = {
  rise: (i) => i * 110,
  fall: (i) => (i % 7) * 120,
  burst: (i) => (i % 3) * 190,
  shot: (i) => 240 + i * 520,
  cloud: (i) => i * 50,
  flash: () => 0,
};

/**
 * «Okti», an octopus with eight arms and a face (ERR-13, ERR-60). It wears a look: a colour or design, a
 * background, a hat, something in the face and round the neck. It always holds a floorball stick in one hand, on
 * the side the look says, and maybe a gadget in the other (ERR-69); a fishy friend may swim at its side (ERR-70).
 * Without a look of its own it wears what belongs to a level of the series. A level that was never reached shows as
 * an outline with a question mark. A tap makes it do its animation (ERR-71).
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
    '[attr.data-move]': 'dressed().move.css',
    // Standing still ends while it shows its animation
    '[attr.data-still]': 'still() && !tickled() ? "" : null',
  },
  templateUrl: './mascot.html',
  styleUrls: ['./mascot.css', './mascot-moves.css', './mascot-fx.css'],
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
  /** Counted up from outside to make it show its animation, e.g. where an animation is picked. */
  readonly replay = input(0);
  /** Without the background it picked: it stands in a picture of its own, e.g. the hall of the «Teamfoto». */
  readonly bare = input(false);
  readonly poked = output<void>();
  protected readonly tickled = signal(false);
  protected readonly sides = [false, true];
  protected readonly dressed = computed(() => dress(this.look() ?? levelLook(this.level())));
  protected readonly armHold = ARM_HOLD;
  protected readonly stickHand = STICK_HAND;
  protected readonly topper = `translate(${STICK_TOP.x} ${STICK_TOP.y})`;
  protected readonly mirror = 'translate(120 0) scale(-1 1)';
  /** Mirrors a friend around its own middle (116): on the mirrored side it is the right way round again. */
  protected readonly unmirror = 'translate(232 0) scale(-1 1)';
  /** The left edge of the picture: the room for the stick is on its side; an outline has none and stands in the middle. */
  private readonly left = computed(() => {
    if (this.secret()) return -12 - STICK_ROOM / 2;
    return this.dressed().stickRight ? -12 : -12 - STICK_ROOM;
  });
  protected readonly box = computed(() => `${this.left()} ${48 - PICTURE / 2} ${PICTURE} ${PICTURE}`);
  /** Where the round background is in the picture, in percent: behind the octopus, not behind the stick. */
  protected readonly disc = computed(() => ({
    left: ((60 - DISC / 2 - this.left()) / PICTURE) * 100,
    top: ((PICTURE - DISC) / 2 / PICTURE) * 100,
    size: (DISC / PICTURE) * 100,
  }));
  /** Where the free hand holds its gadget: on the side without the stick. */
  protected readonly handAt = computed(() =>
    this.dressed().stickRight
      ? `translate(${HAND.x} ${HAND.y}) scale(${HAND.scale})`
      : `translate(${120 - HAND.x} ${HAND.y}) scale(${-HAND.scale} ${HAND.scale})`,
  );
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      if (this.replay() > 0) untracked(() => this.play());
    });
  }

  /**
   * The arms of a side, without the one that holds the stick: that one is drawn with the stick. The outer arm of the
   * other side goes up to hold a gadget or to cheer.
   */
  protected arms(mirror: boolean): string[] {
    if (this.secret()) return ARMS;
    const dressed = this.dressed();
    if (mirror === dressed.stickRight) return ARMS.slice(1);
    return this.mood() === 'wow' || dressed.hand !== null ? [ARM_UP, ...ARMS.slice(1)] : ARMS;
  }

  /** The number of an arm for its wave; the arm at the stick is left out of the count. */
  protected armIndex(mirror: boolean, i: number): number {
    const first = !this.secret() && mirror === this.dressed().stickRight ? 1 : 0;
    return i + first + (mirror ? 0.5 : 0);
  }

  /** When a particle sets off, in milliseconds. */
  protected delay(kind: Particles['kind'], i: number): string {
    return `${DELAYS[kind](i)}ms`;
  }

  /** The direction a particle of a burst flies to. */
  protected angle(i: number, count: number): string {
    return `${Math.round((360 * i) / count + (i % 2) * 9)}deg`;
  }

  protected tickle(): void {
    this.poked.emit();
    this.play();
  }

  private play(): void {
    this.tickled.set(false);
    clearTimeout(this.timer);
    // Next frame, so that the animation starts again on every tap
    requestAnimationFrame(() => this.tickled.set(true));
    this.timer = setTimeout(() => this.tickled.set(false), this.dressed().move.ms + 60);
  }
}
