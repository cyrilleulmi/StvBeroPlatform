import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { freshText, Shown } from './model';
import { Glyph } from './parts';

/**
 * an achievement as a banner like the ones under the roof of a hall. Its colour is the one of
 * its category, the stripes under the hem its rarity. What counts stars shows them with a bar to the next one, a
 * challenge trophy wears a crown while it is held, and a «Löli» hangs crooked from one corner with a patch on it.
 */
@Component({
  selector: 'app-achievement-pennant',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph],
  host: {
    '[attr.data-tag]': 'shown().category.tag',
    '[attr.data-rarity]': 'shown().rarity',
    '[class.earned]': 'shown().earned',
    '[class.held]': 'shown().held',
    '[class.had]': 'had()',
    '[class.fresh]': 'shown().fresh > 0',
    '[class.big]': 'big()',
  },
  template: `
    @if (shown().held) {
      <span class="crown"><app-achievement-glyph name="crown" [size]="big() ? 20 : 13" [stroke]="2.4" /></span>
    }
    <span class="cloth">
      <span class="hem"></span>
      <app-achievement-glyph [name]="shown().hidden ? 'circle-question-mark' : shown().icon" [size]="big() ? 46 : 26" />
      @if (stars().length) {
        <span class="stars">
          @for (on of stars(); track $index) {
            <svg viewBox="0 0 24 24" [class.on]="on" aria-hidden="true">
              <path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" />
            </svg>
          }
        </span>
        @if (shown().next) {
          <span class="bar"><i [style.width.%]="shown().share * 100"></i></span>
        }
      }
      @if (shown().a.rarity === 'LOELI' && shown().earned) {
        <span class="patch"></span>
      }
    </span>
    @if (shown().badge) {
      <span class="count">{{ shown().badge }}</span>
    }
    @if (shown().fresh > 0) {
      <span class="new">{{ fresh() }}</span>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-block;
      --w: 68px;
      --h: 96px;
      --shape: polygon(0 0, 100% 0, 100% 100%, 50% 85%, 0 100%);
      --tag: var(--muted);
    }
    :host(.big) {
      --w: 132px;
      --h: 184px;
    }
    :host([data-tag='blue']) { --tag: var(--tag-blue); }
    :host([data-tag='green']) { --tag: var(--tag-green); }
    :host([data-tag='teal']) { --tag: var(--tag-teal); }
    :host([data-tag='orange']) { --tag: var(--tag-orange); }
    :host([data-tag='red']) { --tag: var(--tag-red); }
    :host([data-tag='violet']) { --tag: var(--tag-violet); }
    :host([data-tag='pink']) { --tag: var(--tag-pink); }
    :host([data-tag='yellow']) { --tag: var(--tag-yellow); }
    :host([data-tag='grey']) { --tag: var(--tag-grey); }

    /*
     * How rare it is (E-235), beside the colour of its category: the hem is cloth, bronze, silver or gold and
     * carries no, one, two or three dots; an epic and a legendary one also have a frame of that metal, and a
     * legendary one catches the light. With stars the banner climbs with every star.
     */
    :host {
      --metal: transparent;
      --pips: 0;
      --frame: 0px;
    }
    :host([data-rarity='RARE']) { --metal: var(--rarity-rare); --pips: 1; }
    :host([data-rarity='EPIC']) { --metal: var(--rarity-epic); --pips: 2; --frame: 3px; }
    :host([data-rarity='LEGENDARY']) { --metal: var(--rarity-legendary); --pips: 3; --frame: 3px; }
    :host(.big[data-rarity='EPIC']),
    :host(.big[data-rarity='LEGENDARY']) {
      --frame: 5px;
    }

    /* Earned since she last looked: a bubble, and the banner swings in (ERR-54) */
    .new {
      position: absolute;
      top: -7px;
      left: -8px;
      z-index: 1;
      padding: 1px 6px;
      border-radius: var(--radius-pill);
      background: var(--coral);
      color: var(--on-coral);
      font: 700 11px/1.4 var(--font);
    }
    :host(.big) .new {
      font-size: 13px;
    }
    @media (prefers-reduced-motion: no-preference) {
      :host(.fresh) .new {
        animation: pop 2.2s ease-in-out infinite;
      }
    }
    @keyframes pop {
      0%,
      70%,
      100% {
        transform: scale(1);
      }
      80% {
        transform: scale(1.18);
      }
    }
    .cloth {
      position: relative;
      display: grid;
      justify-items: center;
      align-content: start;
      gap: calc(var(--h) * 0.05);
      width: var(--w);
      height: var(--h);
      box-sizing: border-box;
      transform-origin: 50% 0;
      clip-path: var(--shape);
      background: var(--control-border);
      color: var(--muted);
    }
    /* Not earned yet: only the outline */
    .cloth::before {
      content: '';
      position: absolute;
      inset: 2px;
      clip-path: var(--shape);
      background: var(--surface);
    }
    .cloth > * {
      position: relative;
    }
    :host(.earned) .cloth {
      background: var(--tag);
      color: var(--surface);
    }
    :host(.earned) .cloth::before {
      display: none;
    }
    /* Not earned yet, but rare: the outline is of its metal */
    :host([data-rarity='RARE']) .cloth,
    :host([data-rarity='EPIC']) .cloth,
    :host([data-rarity='LEGENDARY']) .cloth {
      background: color-mix(in srgb, var(--metal) 75%, var(--control-border));
    }
    :host(.earned[data-rarity='RARE']) .cloth {
      background: var(--tag);
    }
    /* Epic and legendary: a frame of metal around the cloth */
    :host(.earned[data-rarity='EPIC']) .cloth,
    :host(.earned[data-rarity='LEGENDARY']) .cloth {
      background: var(--metal);
    }
    :host(.earned[data-rarity='EPIC']) .cloth::before,
    :host(.earned[data-rarity='LEGENDARY']) .cloth::before {
      display: block;
      inset: var(--frame);
      background: var(--tag);
    }
    /* A trophy that moved on: the banner stays, but paler */
    :host(.had) .cloth {
      background: color-mix(in srgb, var(--tag) 55%, var(--surface));
    }

    .hem {
      width: 100%;
      height: calc(var(--h) * 0.06);
      margin-bottom: calc(var(--h) * 0.06);
      background: currentColor;
      opacity: 0.3;
    }
    /* Rarity: a hem of metal with one, two or three dots */
    :host([data-rarity='RARE']) .hem,
    :host([data-rarity='EPIC']) .hem,
    :host([data-rarity='LEGENDARY']) .hem {
      height: calc(var(--h) * 0.085);
      margin-bottom: calc(var(--h) * 0.035);
      background: var(--metal);
      opacity: 1;
    }
    .hem::after {
      content: '';
      position: absolute;
      inset: 0;
      margin: auto;
      width: calc(var(--pips) * var(--h) * 0.075);
      background: radial-gradient(circle, var(--rarity-ink) 0 calc(var(--h) * 0.019), transparent calc(var(--h) * 0.024)) center / calc(var(--h) * 0.075) 100% repeat-x;
    }

    .stars {
      display: flex;
      gap: 1px;
    }
    .stars svg {
      width: calc(var(--w) * 0.15);
      height: calc(var(--w) * 0.15);
      fill: none;
      stroke: currentColor;
      stroke-width: 2.2;
      stroke-linejoin: round;
      opacity: 0.55;
    }
    .stars svg.on {
      fill: currentColor;
      opacity: 1;
    }
    .bar {
      width: 62%;
      height: calc(var(--h) * 0.04);
      border-radius: 99px;
      background: color-mix(in srgb, currentColor 28%, transparent);
      overflow: hidden;
    }
    .bar i {
      display: block;
      height: 100%;
      border-radius: 99px;
      background: currentColor;
      transition: width 700ms var(--ease-out, ease-out);
    }

    .crown {
      position: absolute;
      z-index: 1;
      top: calc(var(--w) * -0.14);
      left: 50%;
      translate: -50% 0;
      display: grid;
      place-items: center;
      width: calc(var(--w) * 0.34);
      height: calc(var(--w) * 0.34);
      border-radius: 50%;
      background: var(--surface);
      border: 2px solid var(--mustard);
      color: var(--mustard);
    }
    .count {
      position: absolute;
      right: -6px;
      bottom: 18%;
      padding: 0 6px;
      border-radius: var(--radius-chip);
      background: var(--surface);
      border: 1.5px solid var(--tag);
      color: var(--tag);
      font: 700 13px/1.5 var(--font-display);
      font-variant-numeric: tabular-nums;
    }
    :host(.big) .count {
      font-size: 20px;
      padding: 0 10px;
    }

    /* A «Löli» hangs from one corner and got a patch */
    :host([data-rarity='LOELI']) .cloth {
      transform-origin: 8% 0;
      rotate: 8deg;
    }
    .patch {
      position: absolute;
      left: 30%;
      bottom: 30%;
      width: 22%;
      aspect-ratio: 1;
      rotate: -14deg;
      border: 1.5px dashed currentColor;
      border-radius: 2px;
      background: color-mix(in srgb, currentColor 22%, transparent);
    }

    @media (prefers-reduced-motion: no-preference) {
      :host(.earned) .cloth {
        animation: sway 4.4s ease-in-out infinite;
        animation-delay: calc(var(--i, 0) * -0.53s);
      }
      :host(.earned[data-rarity='LOELI']) .cloth {
        animation: dangle 3.2s ease-in-out infinite;
      }
      /* A held trophy catches the light */
      :host(.earned[data-rarity='LEGENDARY']) .cloth::after,
      :host(.held) .cloth::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--surface) 55%, transparent) 50%, transparent 65%);
        background-size: 300% 100%;
        animation: glint 3.6s ease-in-out infinite;
      }
      :host(.held) .crown {
        animation: nod 2.4s ease-in-out infinite;
      }
    }
    @keyframes sway {
      0%,
      100% {
        transform: rotate(-2.2deg);
      }
      50% {
        transform: rotate(2.2deg);
      }
    }
    @keyframes dangle {
      0%,
      100% {
        transform: rotate(-4deg);
      }
      50% {
        transform: rotate(5deg);
      }
    }
    @keyframes glint {
      0%,
      55% {
        background-position: 100% 0;
      }
      100% {
        background-position: 0 0;
      }
    }
    @keyframes nod {
      50% {
        transform: translateY(-2px) rotate(-8deg);
      }
    }
  `,
})
export class Pennant {
  readonly shown = input.required<Shown>();
  /** The large one of the detail view. */
  readonly big = input(false);

  /** A star per threshold, lit as far as reached. None for a secret one that is not found. */
  protected readonly stars = computed(() => {
    const s = this.shown();
    return s.hidden || s.a.kind !== 'STARS' ? [] : (s.a.stars ?? []).map((_, i) => i < s.stars);
  });
  /** «Neu», or «3 neu» for what she earned several times since she last looked (ERR-54). */
  protected readonly fresh = computed(() => freshText(this.shown().fresh));
  /** A trophy Kim had, but does not hold now. */
  protected readonly had = computed(() => this.shown().a.kind === 'HOLDER' && this.shown().earned && !this.shown().held);
}
