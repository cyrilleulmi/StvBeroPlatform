import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { GLYPHS } from './glyphs';

/** PROTOTYPE (throwaway): small pieces the pages share: line icon, the mascot and confetti. */

@Component({
  selector: 'app-proto-glyph',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    [attr.stroke-width]="stroke()"
    [attr.width]="size()"
    [attr.height]="size()"
    [innerHTML]="content()"
  ></svg>`,
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
    }
  `,
})
export class Glyph {
  private readonly sanitizer = inject(DomSanitizer);
  readonly name = input.required<string>();
  readonly size = input(24);
  readonly stroke = input(2);
  /** Constants of this module (glyphs.ts), never data from outside. */
  protected readonly content = computed(() => this.sanitizer.bypassSecurityTrustHtml(GLYPHS[this.name()] ?? ''));
}

export type Mood = 'happy' | 'wow' | 'sad';

/** The arms of one side, from the outside in; the other side is the mirror image. */
const ARMS = ['M30 64C16 68 12 82 5 85', 'M38 72C28 82 27 95 17 100', 'M47 77C43 89 42 100 33 106', 'M56 79C56 91 55 102 49 109'];
/** The outermost arm thrown up. */
const ARM_UP = 'M30 60C15 54 12 38 17 26';

/** «Okti», an octopus with eight arms and a face. A tap tickles it. */
@Component({
  selector: 'app-proto-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-mood]': 'mood()', '[attr.data-tickled]': 'tickled() ? "" : null' },
  template: `
    <button type="button" (click)="tickle()" [style.width.px]="size()" [style.height.px]="size()">
      <span class="visually-hidden">Okti, das Maskottchen</span>
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <ellipse class="shadow" cx="60" cy="113" rx="30" ry="5" />
        <g class="body">
          @for (mirror of sides; track mirror) {
            <g [attr.transform]="mirror ? 'translate(120 0) scale(-1 1)' : null">
              @for (arm of arms(); track $index; let i = $index) {
                <g class="arm" [style.--i]="i + (mirror ? 0.5 : 0)">
                  <path class="edge" [attr.d]="arm" />
                  <path class="skin" [attr.d]="arm" />
                </g>
              }
            </g>
          }
          <path class="head" d="M22 60C22 30 39 12 60 12C81 12 98 30 98 60C98 76 84 84 60 84C36 84 22 76 22 60Z" />
          <ellipse class="shine" cx="45" cy="29" rx="12" ry="6" transform="rotate(-28 45 29)" />
          <circle class="spot" cx="79" cy="27" r="4" />
          <circle class="spot" cx="87" cy="39" r="2.6" />
          <circle class="spot" cx="70" cy="19" r="2.2" />
          <ellipse class="cheek" cx="35" cy="68" rx="6.5" ry="3.8" />
          <ellipse class="cheek" cx="85" cy="68" rx="6.5" ry="3.8" />
          <g class="eyes">
            <ellipse class="eye" cx="46" cy="56" rx="6.5" ry="8" />
            <ellipse class="eye" cx="74" cy="56" rx="6.5" ry="8" />
            <circle class="glint" cx="48.5" cy="52.5" r="2.5" />
            <circle class="glint" cx="76.5" cy="52.5" r="2.5" />
            <circle class="glint" cx="43.5" cy="59.5" r="1.1" />
            <circle class="glint" cx="71.5" cy="59.5" r="1.1" />
          </g>
          @switch (mood()) {
            @case ('wow') {
              <path class="mouth" d="M52 67h16q0 11-8 11t-8-11z" />
              <path class="tongue" d="M55.5 74q4.5-3.5 9 0q-4.5 4.5-9 0z" />
            }
            @case ('sad') {
              <path class="line" d="M37 47l11-4" />
              <path class="line" d="M83 47l-11-4" />
              <path class="line" d="M53 74q7-6 14 0" />
              <path class="tear" d="M84 62q4 6 0 8q-4-2 0-8z" />
            }
            @default {
              <path class="line" d="M53 68q7 7 14 0" />
            }
          }
        </g>
      </svg>
    </button>
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
      --skin: #ff7a59;
      --edge: #a8391f;
      --ink: #3b1a12;
    }
    button {
      all: unset;
      cursor: pointer;
      display: block;
      border-radius: 50%;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: 2px;
    }
    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    .head {
      fill: var(--skin);
      stroke: var(--edge);
      stroke-width: 3;
    }
    .arm path {
      fill: none;
      stroke-linecap: round;
    }
    .edge {
      stroke: var(--edge);
      stroke-width: 15;
    }
    .skin {
      stroke: var(--skin);
      stroke-width: 9.5;
    }
    .shine {
      fill: #ffb39e;
      opacity: 0.8;
    }
    .spot {
      fill: #ff9a80;
    }
    .line {
      fill: none;
      stroke: var(--ink);
      stroke-width: 3.2;
      stroke-linecap: round;
    }
    .eye,
    .mouth {
      fill: var(--ink);
    }
    .glint {
      fill: #fff;
    }
    .tongue {
      fill: #ff8fab;
    }
    .tear {
      fill: #74c0fc;
    }
    .cheek {
      fill: #ff3d6e;
      opacity: 0.4;
    }
    .shadow {
      fill: #000;
      opacity: var(--shadow, 0.14);
      transform-origin: 60px 113px;
    }
    .body {
      transform-origin: 60px 104px;
    }
    .arm {
      transform-origin: 60px 66px;
    }
    @media (prefers-reduced-motion: no-preference) {
      .body {
        animation: bob 2.6s ease-in-out infinite;
      }
      .shadow {
        animation: squash 2.6s ease-in-out infinite;
      }
      .arm {
        animation: wave 2.2s ease-in-out infinite alternate;
        animation-delay: calc(var(--i) * -0.42s);
      }
      .eyes {
        transform-origin: 60px 56px;
        animation: blink 4.6s infinite;
      }
      :host([data-mood='wow']) .body {
        animation: jump 0.62s cubic-bezier(0.3, 0, 0.3, 1) infinite;
      }
      :host([data-mood='wow']) .shadow {
        animation-duration: 0.62s;
      }
      :host([data-mood='wow']) .arm {
        animation-duration: 0.4s;
      }
      :host([data-mood='sad']) .body {
        animation: sigh 3.4s ease-in-out infinite;
      }
      :host([data-mood='sad']) .arm {
        animation-duration: 4s;
      }
      :host([data-tickled]) svg {
        animation: wiggle 0.45s ease-in-out;
      }
    }
    @keyframes bob {
      50% {
        transform: translateY(-5px);
      }
    }
    @keyframes wave {
      from {
        transform: rotate(-5deg);
      }
      to {
        transform: rotate(6deg);
      }
    }
    @keyframes jump {
      0%,
      100% {
        transform: translateY(0) scale(1.06, 0.92);
      }
      45% {
        transform: translateY(-20px) scale(0.96, 1.05);
      }
    }
    @keyframes sigh {
      50% {
        transform: translateY(2px) scale(1.02, 0.97);
      }
    }
    @keyframes squash {
      50% {
        transform: scaleX(0.84);
      }
    }
    @keyframes blink {
      0%,
      93%,
      100% {
        transform: scaleY(1);
      }
      96% {
        transform: scaleY(0.08);
      }
    }
    @keyframes wiggle {
      25% {
        transform: rotate(-11deg) scale(1.06);
      }
      60% {
        transform: rotate(9deg) scale(1.06);
      }
    }
  `,
})
export class Mascot {
  readonly mood = input<Mood>('happy');
  readonly size = input(96);
  readonly poked = output<void>();
  protected readonly tickled = signal(false);
  protected readonly sides = [false, true];
  protected readonly arms = computed(() => (this.mood() === 'wow' ? [ARM_UP, ...ARMS.slice(1)] : ARMS));
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected tickle(): void {
    this.poked.emit();
    this.tickled.set(false);
    clearTimeout(this.timer);
    // Next frame, so that the wiggle starts again on every tap
    requestAnimationFrame(() => this.tickled.set(true));
    this.timer = setTimeout(() => this.tickled.set(false), 500);
  }
}

interface Piece {
  x: number;
  y: number;
  r: number;
  d: number;
  t: number;
  c: string;
  round: boolean;
}

const CONFETTI = ['#ffc93c', '#ff6b6b', '#4dabf7', '#69db7c', '#b197fc', '#ff8fab', '#ffffff'];

/** A burst of confetti from the middle of its container. Nothing with reduced motion. */
@Component({
  selector: 'app-proto-confetti',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @for (p of pieces(); track $index) {
      <i
        [class.round]="p.round"
        [style.--x.px]="p.x"
        [style.--y.px]="p.y"
        [style.--r.deg]="p.r"
        [style.--d.ms]="p.d"
        [style.--t.ms]="p.t"
        [style.background]="p.c"
      ></i>
    }
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
    }
    i {
      position: absolute;
      left: 50%;
      top: 40%;
      width: 9px;
      height: 15px;
      border-radius: 2px;
      opacity: 0;
    }
    i.round {
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }
    @media (prefers-reduced-motion: no-preference) {
      i {
        animation: fly var(--t) cubic-bezier(0.12, 0.7, 0.3, 1) calc(var(--d) + var(--wait, 0ms)) both;
      }
    }
    @keyframes fly {
      0% {
        transform: translate(0, 0) rotate(0) scale(0.3);
        opacity: 1;
      }
      70% {
        opacity: 1;
      }
      100% {
        transform: translate(var(--x), var(--y)) rotate(var(--r)) scale(1);
        opacity: 0;
      }
    }
  `,
})
export class Confetti {
  /** How many pieces, and how far they fly (1: a whole screen). */
  readonly count = input(54);
  readonly reach = input(1);

  protected readonly pieces = computed<Piece[]>(() =>
    Array.from({ length: this.count() }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const far = (110 + Math.random() * 230) * this.reach();
      return {
        x: Math.cos(angle) * far,
        // Up first, then gravity: most pieces end below where they started
        y: Math.sin(angle) * far * 0.7 + (120 + Math.random() * 160) * this.reach(),
        r: (Math.random() - 0.5) * 1080,
        d: Math.random() * 180,
        t: 1300 + Math.random() * 900,
        c: CONFETTI[i % CONFETTI.length],
        round: i % 4 === 0,
      };
    }),
  );
}
