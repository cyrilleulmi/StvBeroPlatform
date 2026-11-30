import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { KIND_HINTS, KIND_NAMES, RARITY_NAMES, SCOPE_NAMES } from './catalogue';
import { Shown } from './demo';
import { Glyph } from './parts';

/** PROTOTYPE (throwaway): what a tap on an achievement shows, the same in every design variant. */
@Component({
  selector: 'app-proto-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph],
  template: `
    <button type="button" class="backdrop" tabindex="-1" aria-label="Schliessen" (click)="closed.emit()"></button>
    <div class="sheet card" role="dialog" aria-modal="true" [attr.aria-label]="title()" [attr.data-tag]="shown().category.tag">
      <button type="button" class="close" (click)="closed.emit()" aria-label="Schliessen">
        <app-proto-glyph name="x" [size]="20" />
      </button>
      <p class="art" [class.locked]="!shown().earned" aria-hidden="true">
        {{ shown().hidden ? '❓' : shown().a.emoji }}
      </p>
      <h2>{{ title() }}</h2>
      <p class="chips">
        <span class="chip">{{ shown().category.name }}</span>
        <span class="chip">{{ rarity[shown().a.rarity] }}</span>
        <span class="chip">{{ scope[shown().a.scope] }}</span>
      </p>
      @if (shown().hidden) {
        <p>Eine geheime Errungenschaft. Niemand verrät, wie man sie holt. Probier Dinge aus!</p>
      } @else {
        <p class="how">{{ shown().a.how }}</p>
        @if (shown().earned) {
          <p class="state">
            <app-proto-glyph name="check" [size]="18" />
            Geholt{{ shown().when ? ' am ' + shown().when : '' }}
            @if (shown().badge) {
              · {{ shown().badge }}
            }
            @if (shown().tierName) {
              · Stufe «{{ shown().tierName }}»
            }
          </p>
        }
        @if (shown().next; as next) {
          <div class="progress">
            <div class="bar"><span [style.width.%]="shown().share * 100"></span></div>
            <p class="secondary-text">{{ next.have }} von {{ next.at }} {{ next.unit }} bis zur nächsten Stufe</p>
          </div>
        }
        <p class="secondary-text">{{ kind[shown().a.kind] }}: {{ kindHint[shown().a.kind] }}</p>
      }
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 60;
      display: grid;
      align-items: end;
      justify-items: center;
    }
    .backdrop {
      all: unset;
      position: absolute;
      inset: 0;
      background: rgb(10 14 20 / 0.5);
    }
    .sheet {
      position: relative;
      width: min(100%, 460px);
      margin: 0 0 12px;
      display: grid;
      gap: 10px;
      justify-items: center;
      text-align: center;
      padding: 22px 20px 24px;
      border-top: 5px solid var(--tag, var(--primary));
    }
    .sheet[data-tag='blue'] { --tag: var(--tag-blue); }
    .sheet[data-tag='green'] { --tag: var(--tag-green); }
    .sheet[data-tag='teal'] { --tag: var(--tag-teal); }
    .sheet[data-tag='orange'] { --tag: var(--tag-orange); }
    .sheet[data-tag='violet'] { --tag: var(--tag-violet); }
    .sheet[data-tag='pink'] { --tag: var(--tag-pink); }
    .sheet[data-tag='yellow'] { --tag: var(--tag-yellow); }
    .close {
      all: unset;
      position: absolute;
      top: 6px;
      right: 6px;
      width: 44px;
      height: 44px;
      display: grid;
      place-items: center;
      cursor: pointer;
      color: var(--muted);
      border-radius: var(--radius-control);
    }
    .close:focus-visible {
      outline: 3px solid var(--primary);
    }
    .art {
      margin: 0;
      font-size: 56px;
      line-height: 1.1;
    }
    .art.locked {
      filter: grayscale(1);
      opacity: 0.45;
    }
    h2,
    p {
      margin: 0;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: center;
    }
    .how {
      font-size: 17px;
    }
    .state {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--primary);
      font-weight: 600;
    }
    .progress {
      width: 100%;
      display: grid;
      gap: 4px;
    }
    .bar {
      height: 10px;
      border-radius: 999px;
      background: var(--primary-soft);
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: var(--primary);
    }
    @media (prefers-reduced-motion: no-preference) {
      .sheet {
        animation: up 240ms var(--ease-out, ease-out);
      }
    }
    @keyframes up {
      from {
        transform: translateY(24px);
        opacity: 0;
      }
    }
  `,
})
export class Detail {
  readonly shown = input.required<Shown>();
  readonly closed = output<void>();
  protected readonly rarity = RARITY_NAMES;
  protected readonly scope = SCOPE_NAMES;
  protected readonly kind = KIND_NAMES;
  protected readonly kindHint = KIND_HINTS;

  protected title(): string {
    return this.shown().hidden ? '???' : this.shown().name;
  }
}
