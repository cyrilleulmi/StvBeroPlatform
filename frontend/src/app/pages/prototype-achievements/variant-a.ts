import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FlipNumber } from '../../core/flip-number';
import { PrototypeState, Shown } from './demo';
import { Medal } from './medal';
import { Confetti, Flame } from './parts';

/**
 * PROTOTYPE (throwaway), variant A «Vitrine»: the trophy cabinet of a club. Shiny medals on ribbons stand on
 * shelves, one shelf per category; a new medal drops in on its ribbon with rays and confetti.
 */
@Component({
  selector: 'app-proto-variant-a',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Medal, Flame, Confetti, FlipNumber],
  template: `
    <section class="hero card board">
      <div class="rank">
        <span class="shield" aria-hidden="true">{{ state.rank().emoji }}</span>
        <div class="rank-text">
          <p class="secondary-text">Dein Rang</p>
          <p class="rank-name">{{ state.rankName(state.rank()) }}</p>
          <div class="bar"><span [style.width.%]="state.rankShare() * 100"></span></div>
          <p class="secondary-text">
            {{ state.points() }} Punkte
            @if (state.toNextRank(); as next) {
              · noch {{ next.points }} bis «{{ next.name }}»
            }
          </p>
        </div>
      </div>
      <div class="streak">
        <app-proto-flame [size]="54" />
        <p class="streak-count">×<app-flip-number [value]="state.streak()" /></p>
        <p class="secondary-text">Wochen in Serie</p>
      </div>
    </section>

    @for (group of state.byCategory(); track group.category.id) {
      <section class="cabinet card">
        <h2>
          {{ group.category.name }}
          <span class="secondary-text">{{ group.earned }} von {{ group.items.length }}</span>
        </h2>
        <ul class="shelf">
          @for (s of group.items; track s.a.id; let i = $index) {
            <li>
              <button type="button" (click)="pick.emit(s)" [style.--shine-delay.s]="(i % 5) * 0.9">
                <app-proto-medal [shown]="s" [size]="68" />
                <span class="name" [class.open]="!s.earned">{{ s.hidden ? '???' : s.label }}</span>
              </button>
            </li>
          }
        </ul>
      </section>
    }

    @if (celebration(); as c) {
      <div class="party" role="dialog" aria-modal="true" aria-label="Neue Medaille">
        <div class="rays"></div>
        <app-proto-confetti />
        <div class="drop"><app-proto-medal [shown]="c" [size]="148" /></div>
        <p class="shout">{{ c.a.secret ? 'Geheime Medaille gefunden!' : 'Neue Medaille!' }}</p>
        <p class="party-name">{{ c.name }}{{ c.tierName ? ' · ' + c.tierName : '' }}</p>
        <p class="party-how">{{ c.a.how }}</p>
        <button type="button" class="button button-primary" (click)="celebrated.emit()">Weiter</button>
      </div>
    }
  `,
  styleUrl: './variant-a.css',
})
export class VariantA {
  protected readonly state = inject(PrototypeState);
  readonly celebration = input<Shown | null>(null);
  readonly pick = output<Shown>();
  readonly celebrated = output<void>();
}
