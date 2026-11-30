import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { GLYPHS } from './glyphs';

/** PROTOTYPE (throwaway): small pieces all design variants share: line icon, mascot, flame and confetti. */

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

export type Mood = 'happy' | 'wow' | 'sleepy';

/** «Löchli», a floorball with a face. A tap tickles it. */
@Component({
  selector: 'app-proto-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-mood]': 'mood()', '[attr.data-tickled]': 'tickled() ? "" : null' },
  template: `
    <button type="button" (click)="tickle()" [style.width.px]="size()" [style.height.px]="size()">
      <span class="visually-hidden">Löchli, das Maskottchen</span>
      <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <ellipse class="shadow" cx="60" cy="110" rx="26" ry="5" />
        <g class="body">
          <ellipse class="foot" cx="47" cy="99" rx="9" ry="5" />
          <ellipse class="foot" cx="73" cy="99" rx="9" ry="5" />
          @if (mood() === 'wow') {
            <path class="arm" d="M23 50q-10-6-9-17" />
            <path class="arm" d="M97 50q10-6 9-17" />
          } @else {
            <path class="arm" d="M21 60q-9 3-11-6" />
            <path class="arm" d="M99 60q9 3 11-6" />
          }
          <circle class="ball" cx="60" cy="56" r="40" />
          <g class="holes">
            <ellipse cx="60" cy="23" rx="6" ry="3.5" />
            <ellipse cx="36" cy="31" rx="5.5" ry="3.8" transform="rotate(-38 36 31)" />
            <ellipse cx="84" cy="31" rx="5.5" ry="3.8" transform="rotate(38 84 31)" />
            <ellipse cx="26" cy="76" rx="3.6" ry="5.4" transform="rotate(-28 26 76)" />
            <ellipse cx="94" cy="76" rx="3.6" ry="5.4" transform="rotate(28 94 76)" />
            <ellipse cx="45" cy="89" rx="5" ry="3.2" transform="rotate(18 45 89)" />
            <ellipse cx="75" cy="89" rx="5" ry="3.2" transform="rotate(-18 75 89)" />
          </g>
          <ellipse class="cheek" cx="38" cy="64" rx="6.5" ry="4" />
          <ellipse class="cheek" cx="82" cy="64" rx="6.5" ry="4" />
          @if (mood() === 'sleepy') {
            <path class="line" d="M42 54q5 4 10 0" />
            <path class="line" d="M68 54q5 4 10 0" />
            <ellipse class="mouth" cx="60" cy="68" rx="3" ry="3.5" />
          } @else {
            <g class="eyes">
              <ellipse class="eye" cx="47" cy="52" rx="5" ry="6" />
              <ellipse class="eye" cx="73" cy="52" rx="5" ry="6" />
              <circle class="glint" cx="49" cy="49.5" r="1.9" />
              <circle class="glint" cx="75" cy="49.5" r="1.9" />
            </g>
            @if (mood() === 'wow') {
              <path class="mouth" d="M51 64h18q0 12-9 12t-9-12z" />
              <path class="tongue" d="M55 72q5-4 10 0q-5 5-10 0z" />
            } @else {
              <path class="line" d="M52 65q8 8 16 0" />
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
    .ball {
      fill: #fff;
      stroke: #1f2a37;
      stroke-width: 3;
    }
    .holes {
      fill: #c3cedd;
    }
    .foot {
      fill: var(--primary);
    }
    .arm,
    .line {
      fill: none;
      stroke: #1f2a37;
      stroke-width: 3.2;
      stroke-linecap: round;
    }
    .eye,
    .mouth {
      fill: #1f2a37;
    }
    .glint {
      fill: #fff;
    }
    .tongue {
      fill: #ff8fab;
    }
    .cheek {
      fill: #ff9db5;
      opacity: 0.75;
    }
    .shadow {
      fill: #000;
      opacity: 0.14;
      transform-origin: 60px 110px;
    }
    .body {
      transform-origin: 60px 100px;
    }
    @media (prefers-reduced-motion: no-preference) {
      .body {
        animation: hop 1.5s ease-in-out infinite;
      }
      .shadow {
        animation: squash 1.5s ease-in-out infinite;
      }
      .eyes {
        transform-origin: 60px 52px;
        animation: blink 4.2s infinite;
      }
      :host([data-mood='wow']) .body {
        animation: jump 0.62s cubic-bezier(0.3, 0, 0.3, 1) infinite;
      }
      :host([data-mood='wow']) .shadow {
        animation-duration: 0.62s;
      }
      :host([data-mood='sleepy']) .body {
        animation: breathe 3s ease-in-out infinite;
      }
      :host([data-tickled]) svg {
        animation: wiggle 0.45s ease-in-out;
      }
    }
    @keyframes hop {
      50% {
        transform: translateY(-5px) scaleY(1.02);
      }
    }
    @keyframes jump {
      0%,
      100% {
        transform: translateY(0) scale(1.06, 0.92);
      }
      45% {
        transform: translateY(-22px) scale(0.96, 1.05);
      }
    }
    @keyframes breathe {
      50% {
        transform: scale(1.03, 0.97);
      }
    }
    @keyframes squash {
      50% {
        transform: scaleX(0.82);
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

/** The flame of the series: it has a face and flickers. */
@Component({
  selector: 'app-proto-flame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 100 110" aria-hidden="true" focusable="false" [attr.width]="size()" [attr.height]="size() * 1.1">
      <path class="outer" d="M50 4c8 20 34 32 34 62a34 34 0 0 1-68 0c0-17 10-25 14-38 6 11 13 10 15 0 1-9 0-17 5-24z" />
      <path class="inner" d="M50 42c6 11 18 17 18 30a18 18 0 0 1-36 0c0-11 11-17 18-30z" />
      <circle class="eye" cx="43" cy="72" r="3.2" />
      <circle class="eye" cx="57" cy="72" r="3.2" />
      <path class="smile" d="M44 80q6 5 12 0" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    svg {
      overflow: visible;
    }
    .outer {
      fill: #ff7a1a;
      stroke: #c2410c;
      stroke-width: 3;
      stroke-linejoin: round;
      transform-origin: 50px 100px;
    }
    .inner {
      fill: #ffd43b;
      transform-origin: 50px 90px;
    }
    .eye {
      fill: #5b2a06;
    }
    .smile {
      fill: none;
      stroke: #5b2a06;
      stroke-width: 3;
      stroke-linecap: round;
    }
    @media (prefers-reduced-motion: no-preference) {
      .outer {
        animation: flicker 1.1s ease-in-out infinite alternate;
      }
      .inner {
        animation: flicker 0.8s ease-in-out infinite alternate-reverse;
      }
    }
    @keyframes flicker {
      0% {
        transform: scale(1, 1) skewX(0deg);
      }
      50% {
        transform: scale(0.97, 1.04) skewX(-2deg);
      }
      100% {
        transform: scale(1.02, 0.98) skewX(2deg);
      }
    }
  `,
})
export class Flame {
  readonly size = input(64);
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
    @for (p of pieces; track $index) {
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
  protected readonly pieces: Piece[] = Array.from({ length: 54 }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const far = 110 + Math.random() * 230;
    return {
      x: Math.cos(angle) * far,
      // Up first, then gravity: most pieces end below where they started
      y: Math.sin(angle) * far * 0.7 + 120 + Math.random() * 160,
      r: (Math.random() - 0.5) * 1080,
      d: Math.random() * 180,
      t: 1300 + Math.random() * 900,
      c: CONFETTI[i % CONFETTI.length],
      round: i % 4 === 0,
    };
  });
}
