import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { GLYPHS } from './glyphs';

/** PROTOTYPE (throwaway): small pieces the pages share: line icon and confetti. */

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
