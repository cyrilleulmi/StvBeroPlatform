import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { FlipNumber } from '../../core/flip-number';
import { RANKS } from './catalogue';
import { PrototypeState, Shown } from './demo';
import { Glyph } from './parts';

/**
 * PROTOTYPE (throwaway), variant C «Hallenwimpel»: in the language of the app («Sporthalle»). The numbers stand on
 * the scoreboard and flip, the achievements are pennants on a cord like under the roof of a hall, with the line
 * icons of the app. What is not earned yet fills up from below. A new pennant unrolls from the top.
 */
@Component({
  selector: 'app-proto-variant-c',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FlipNumber, Glyph],
  template: `
    <section class="card board">
      <dl class="scores">
        <div>
          <dd><app-flip-number [value]="state.streak()" /></dd>
          <dt>Wochen in Serie</dt>
        </div>
        <div>
          <dd><app-flip-number [value]="state.earned().length" /></dd>
          <dt>Wimpel</dt>
        </div>
        <div>
          <dd><app-flip-number [value]="state.points()" /></dd>
          <dt>Punkte</dt>
        </div>
      </dl>
      <div class="ladder">
        <p>
          <strong>{{ state.rankName(state.rank()) }}</strong>
          <span class="secondary-text"> · Rang {{ state.rankIndex() + 1 }} von {{ ranks.length }}</span>
        </p>
        <div class="court" aria-hidden="true">
          <span class="walked" [style.width.%]="walked()"></span>
          @for (rank of ranks; track rank.points; let i = $index) {
            <i [class.done]="i <= state.rankIndex()" [style.left.%]="(i / (ranks.length - 1)) * 100"></i>
          }
        </div>
        @if (state.toNextRank(); as next) {
          <p class="secondary-text">Noch {{ next.points }} Punkte bis «{{ next.name }}»</p>
        }
      </div>
    </section>

    @for (group of state.byCategory(); track group.category.id) {
      <section class="card" [attr.data-tag]="group.category.tag">
        <h2>
          {{ group.category.name }}
          <span class="secondary-text">{{ group.earned }} von {{ group.items.length }}</span>
        </h2>
        <ul class="cord">
          @for (s of group.items; track s.a.id; let i = $index) {
            <li [style.--i]="i">
              <button type="button" (click)="pick.emit(s)">
                <span class="pennant" [class.earned]="s.earned" [style.--p]="s.earned ? 1 : s.share">
                  <app-proto-glyph [name]="s.hidden ? 'circle-question-mark' : s.a.icon" [size]="26" />
                  @if (s.earned && s.a.tiers) {
                    <span class="dots">
                      @for (t of s.a.tiers; track t; let n = $index) {
                        <i [class.on]="n < s.tier"></i>
                      }
                    </span>
                  }
                </span>
                @if (s.badge) {
                  <span class="count">{{ s.badge }}</span>
                }
                <span class="name" [class.open]="!s.earned">{{ s.hidden ? '???' : s.label }}</span>
              </button>
            </li>
          }
        </ul>
      </section>
    }

    @if (celebration(); as c) {
      <div class="party" role="dialog" aria-modal="true" aria-label="Neuer Wimpel" [attr.data-tag]="c.category.tag">
        <div class="banner">
          <app-proto-glyph [name]="c.a.icon" [size]="60" [stroke]="1.8" />
          <p class="shout">{{ c.a.secret ? 'Geheimer Wimpel' : 'Neuer Wimpel' }}</p>
          <p class="party-name">{{ c.name }}{{ c.badge ? ' ' + c.badge : '' }}</p>
          <p class="party-how">{{ c.a.how }}</p>
        </div>
        <button type="button" class="button button-primary" (click)="celebrated.emit()">Weiter</button>
      </div>
    }
  `,
  styleUrl: './variant-c.css',
})
export class VariantC {
  protected readonly state = inject(PrototypeState);
  protected readonly ranks = RANKS;
  readonly celebration = input<Shown | null>(null);
  readonly pick = output<Shown>();
  readonly celebrated = output<void>();

  /** How far along the line of ranks, in percent. */
  protected readonly walked = computed(
    () => ((this.state.rankIndex() + this.state.rankShare()) / (RANKS.length - 1)) * 100,
  );
}
