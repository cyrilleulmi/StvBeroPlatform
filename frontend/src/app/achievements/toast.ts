import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Mascot } from './mascot';
import { levelGadgets, Look } from './mascot-items';
import { News, pointsText } from './model';
import { Confetti } from './parts';

/**
 * how the app says that something was earned: a banner at the upper or lower edge of the
 * screen. It covers nothing that is needed, the page below stays usable, and it leaves on its own. A tap opens the
 * achievement. Several at once queue up («+2 weitere»); more than three achievements at once are one banner.
 */
@Component({
  selector: 'app-achievement-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot, Confetti],
  host: { role: 'status', '[attr.data-place]': 'place()', '[attr.data-tag]': 'tag()' },
  template: `
    <div class="ribbon">
      @if (cheer()) {
        <app-achievement-confetti [count]="22" [reach]="0.42" />
      }
      <app-achievement-mascot [size]="52" [mood]="sad() ? 'sad' : 'wow'" [level]="dressed()" [look]="worn()" [decor]="true" />
      <button type="button" class="text" (click)="opened.emit()" data-testid="achievement-toast">
        <span class="shout">{{ shout() }}</span>
        <span class="name">{{ name() }}</span>
        @if (gain(); as text) {
          <span class="more" data-testid="achievement-toast-gain">{{ text }}</span>
        }
        @if (more() > 0) {
          <span class="more">+{{ more() }} weitere</span>
        }
      </button>
      <button type="button" class="close" (click)="closed.emit()" aria-label="Schliessen">×</button>
      <i class="timer"></i>
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      z-index: 55;
      left: 50%;
      width: min(440px, calc(100vw - 20px));
      translate: -50% 0;
      top: calc(env(safe-area-inset-top) + 8px);
      --tag: var(--primary);
      pointer-events: none;
    }
    :host([data-place='bottom']) {
      top: auto;
      bottom: calc(72px + env(safe-area-inset-bottom) + 8px);
    }
    @media (min-width: 1024px) {
      :host([data-place='bottom']) {
        bottom: 16px;
      }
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

    .ribbon {
      position: relative;
      pointer-events: auto;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px;
      padding: 14px 20px 10px 22px;
      /* A banner with a notch at both ends */
      clip-path: polygon(0 0, 100% 0, calc(100% - 12px) 50%, 100% 100%, 0 100%, 12px 50%);
      background: var(--tag);
      color: var(--surface);
      transform-origin: 50% 0;
      filter: drop-shadow(0 6px 10px rgb(0 0 0 / 0.25));
    }
    :host([data-place='bottom']) .ribbon {
      transform-origin: 50% 100%;
    }
    app-achievement-mascot {
      --shadow: 0;
      position: relative;
      border-radius: 50%;
      background: color-mix(in srgb, var(--surface) 86%, transparent);
    }
    .text {
      all: unset;
      cursor: pointer;
      position: relative;
      display: grid;
      gap: 1px;
      min-height: 44px;
      align-content: center;
    }
    .text:focus-visible,
    .close:focus-visible {
      outline: 3px solid var(--surface);
      outline-offset: 1px;
    }
    .shout {
      font: 600 13px/1.2 var(--font);
      opacity: 0.88;
    }
    .name {
      font: 700 19px/1.1 var(--font-display);
      font-stretch: var(--display-stretch);
      text-wrap: balance;
    }
    /* What comes with it and how many wait: plain lines, so that they read on every colour of a banner */
    .more {
      justify-self: start;
      font: 600 13px/1.3 var(--font);
    }
    .close {
      all: unset;
      cursor: pointer;
      width: 40px;
      height: 44px;
      display: grid;
      place-items: center;
      font: 400 26px/1 var(--font);
    }
    .timer {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 3px;
      background: color-mix(in srgb, var(--surface) 60%, transparent);
      transform-origin: 0 50%;
    }
    @media (prefers-reduced-motion: no-preference) {
      .ribbon {
        animation: unroll 620ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
      }
      .timer {
        animation: drain var(--stay, 6s) linear both;
      }
    }
    @keyframes unroll {
      from {
        transform: scaleY(0) rotate(-2deg);
        opacity: 0;
      }
    }
    @keyframes drain {
      to {
        transform: scaleX(0);
      }
    }
  `,
})
export class Toast {
  readonly news = input.required<News>();
  /** How many more wait behind this one. */
  readonly more = input(0);
  readonly place = input<'top' | 'bottom'>('top');
  /** The level of the series the person stands at: the mascot wears it unless she dressed it herself. */
  readonly level = input<number | null>(null);
  /** What the person dressed the mascot in. */
  readonly look = input<Look | null>(null);
  readonly opened = output<void>();
  readonly closed = output<void>();

  protected readonly loeli = computed(() => {
    const n = this.news();
    return n.kind === 'achievement' && n.shown.a.rarity === 'LOELI';
  });
  protected readonly sad = computed(() => {
    const n = this.news();
    return this.loeli() || (n.kind === 'level' && n.change !== 'up') || (n.kind === 'points' && n.points < 0);
  });
  protected readonly cheer = computed(() => !this.sad());
  /** A new level shows its own mascot. */
  protected readonly dressed = computed(() => {
    const n = this.news();
    return n.kind === 'level' ? n.level : this.level();
  });
  protected readonly worn = computed(() => (this.news().kind === 'level' ? null : this.look()));

  /** What comes with it: the points of an achievement, the gadgets of a new level. */
  protected readonly gain = computed(() => {
    const n = this.news();
    if (n.kind === 'achievement') return pointsText(n.shown.points);
    if (n.kind === 'many') return n.points === 0 ? null : pointsText(n.points);
    if (n.kind === 'points') return pointsText(n.points);
    return n.change === 'up' ? `Neu für Okti: ${levelGadgets(n.level).join(', ')}` : null;
  });

  protected readonly tag = computed(() => {
    const n = this.news();
    if (n.kind === 'achievement') return n.shown.category.tag;
    if (n.kind === 'points') return n.points > 0 ? null : 'grey';
    return n.kind === 'many' || n.change === 'up' ? null : 'grey';
  });

  protected readonly shout = computed(() => {
    const n = this.news();
    if (n.kind === 'many') return 'Da ist einiges dazugekommen';
    if (n.kind === 'points') return n.points > 0 ? 'Punkte vom Coach' : 'Punkte abgezogen';
    if (n.kind === 'level') {
      if (n.change === 'up') return `Serie: Level ${n.level} erreicht`;
      return n.change === 'down' ? `Frist verpasst: zurück auf Level ${n.level}` : 'Frist verpasst: 5 Wochen zurück';
    }
    if (this.loeli()) return 'Ou, ein Löli!';
    if (n.shown.a.secret) return 'Geheimes Banner gefunden';
    if (n.shown.held) return 'Der Wanderpokal ist bei dir';
    if (n.shown.a.category === 'tokens') return 'Vom Team für dich';
    return n.shown.a.kind === 'STARS' ? 'Neuer Stern' : 'Neue Errungenschaft';
  });

  protected readonly name = computed(() => {
    const n = this.news();
    if (n.kind === 'many') return `${n.count} neue Errungenschaften`;
    if (n.kind === 'points') return n.note ? `«${n.note}»` : n.points > 0 ? 'Einfach so, weil du es verdienst' : 'Vom Coach';
    return n.kind === 'level' ? n.title : n.shown.name + (n.shown.badge ? ' ' + n.shown.badge : '');
  });
}
