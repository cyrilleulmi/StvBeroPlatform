import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Shown } from './demo';
import { Glyph } from './parts';

/**
 * PROTOTYPE (throwaway), variant A: a medal on its ribbon. The ribbon has the colour of the category, the metal
 * tells the tier or the rarity; what is not earned yet is a grey disc with the progress as a ring around it.
 */
@Component({
  selector: 'app-proto-medal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph],
  host: { '[style.--s.px]': 'size()', '[attr.data-tag]': 'shown().category.tag' },
  template: `
    <span class="ribbon" [class.off]="!shown().earned"></span>
    <span class="ring" [class.open]="!shown().earned" [attr.data-metal]="shown().metal ?? 'locked'" [style.--p]="shown().share">
      <span class="disc">
        <app-proto-glyph
          [name]="shown().hidden ? 'circle-question-mark' : shown().a.icon"
          [size]="size() * 0.44"
          [stroke]="2.2"
        />
        @if (shown().earned) {
          <span class="shine"></span>
        }
      </span>
    </span>
    @if (shown().badge) {
      <span class="count">{{ shown().badge }}</span>
    }
  `,
  styles: `
    :host {
      --s: 76px;
      --tag: var(--primary);
      position: relative;
      display: inline-grid;
      justify-items: center;
      width: var(--s);
      padding-top: calc(var(--s) * 0.4);
    }
    :host([data-tag='blue']) { --tag: var(--tag-blue); }
    :host([data-tag='green']) { --tag: var(--tag-green); }
    :host([data-tag='teal']) { --tag: var(--tag-teal); }
    :host([data-tag='orange']) { --tag: var(--tag-orange); }
    :host([data-tag='violet']) { --tag: var(--tag-violet); }
    :host([data-tag='pink']) { --tag: var(--tag-pink); }
    :host([data-tag='yellow']) { --tag: var(--tag-yellow); }
    .ribbon {
      position: absolute;
      top: 0;
      left: 50%;
      width: calc(var(--s) * 0.5);
      height: calc(var(--s) * 0.62);
      transform: translateX(-50%);
      background: linear-gradient(90deg, var(--tag) 0 30%, var(--surface) 30% 40%, var(--tag) 40% 60%, var(--surface) 60% 70%, var(--tag) 70%);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
    }
    .ribbon.off {
      background: var(--border);
    }
    .ring {
      position: relative;
      width: var(--s);
      height: var(--s);
      padding: calc(var(--s) * 0.05);
      border-radius: 50%;
      background: var(--m3, var(--border));
    }
    .ring.open {
      background: conic-gradient(var(--primary) calc(var(--p) * 1turn), var(--border) 0);
    }
    .ring {
      --m1: var(--bg);
      --m2: var(--bg);
      --m3: var(--border);
      --ink: var(--muted);
    }
    .disc {
      position: relative;
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      overflow: hidden;
      color: var(--ink);
      background: radial-gradient(circle at 32% 26%, var(--m1), var(--m2) 58%, var(--m3) 130%);
      box-shadow:
        inset 0 0 0 calc(var(--s) * 0.035) rgb(255 255 255 / 0.4),
        inset 0 calc(var(--s) * -0.06) calc(var(--s) * 0.08) rgb(0 0 0 / 0.16);
    }
    [data-metal='locked'] .disc {
      box-shadow: inset 0 0 0 2px var(--surface);
      opacity: 0.9;
    }
    [data-metal='bronze'] { --m1: #f6cfa4; --m2: #c9803f; --m3: #8a4b1a; --ink: #55290a; }
    [data-metal='silver'] { --m1: #ffffff; --m2: #c3cad4; --m3: #7c8794; --ink: #39424d; }
    [data-metal='gold'] { --m1: #fff3b0; --m2: #f2b824; --m3: #a66d00; --ink: #6b4300; }
    [data-metal='platinum'] { --m1: #f4feff; --m2: #a6dbe6; --m3: #4f93a3; --ink: #1c505e; }
    [data-metal='diamond'] {
      --ink: #46398a;
      --m3: #9d8fe0;
    }
    [data-metal='diamond'] .disc {
      background: conic-gradient(from 20deg, #b8f0ff, #d9c7ff, #ffd0ea, #fff2b3, #b9f5d8, #b8f0ff);
    }
    [data-metal='comet'] {
      --ink: #ffe9a8;
      --m3: #1b1450;
    }
    [data-metal='comet'] .disc {
      background:
        radial-gradient(circle at 24% 30%, #fff 0 1.5px, transparent 2px),
        radial-gradient(circle at 74% 22%, #fff 0 1px, transparent 1.5px),
        radial-gradient(circle at 66% 76%, #fff 0 1.5px, transparent 2px),
        radial-gradient(circle at 30% 26%, #8f7cff, #4a2fb0 60%, #1b1450);
    }
    .shine {
      position: absolute;
      inset: -20%;
      background: linear-gradient(115deg, transparent 42%, rgb(255 255 255 / 0.75) 50%, transparent 58%);
      transform: translateX(-130%);
    }
    .count {
      position: absolute;
      right: calc(var(--s) * -0.08);
      bottom: calc(var(--s) * -0.04);
      padding: 1px 7px;
      border-radius: 999px;
      border: 2px solid var(--surface);
      background: var(--text);
      color: var(--surface);
      font: 700 calc(11px + var(--s) * 0.04) / 1.4 var(--font-display);
      font-variant-numeric: tabular-nums;
    }
    @media (prefers-reduced-motion: no-preference) {
      .shine {
        animation: shine 5s ease-in-out infinite;
        animation-delay: var(--shine-delay, 0s);
      }
      [data-metal='diamond'] .disc {
        animation: holo 6s linear infinite;
      }
    }
    @keyframes shine {
      0%,
      70% {
        transform: translateX(-130%);
      }
      100% {
        transform: translateX(130%);
      }
    }
    @keyframes holo {
      to {
        filter: hue-rotate(360deg);
      }
    }
  `,
})
export class Medal {
  readonly shown = input.required<Shown>();
  readonly size = input(76);
}
