import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Rarity } from './catalogue';
import { PrototypeState, Shown } from './demo';
import { Confetti } from './parts';

const SHAPES: Record<Rarity, string> = { COMMON: 'round', RARE: 'square', EPIC: 'burst', LEGENDARY: 'burst' };

/**
 * PROTOTYPE (throwaway), variant B «Stickerheft»: a sticker album. Every achievement has its numbered field; what
 * is earned is glued in, a little crooked. The series is a stamp card. A new sticker comes out of a foil pack.
 */
@Component({
  selector: 'app-proto-variant-b',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Confetti],
  template: `
    <section class="cover card">
      <p class="tape" data-tag="pink">Kims Stickerheft · Saison 2026/27</p>
      <p class="big">
        <strong>{{ state.earned().length }}</strong> von {{ state.visible().length }} Stickern eingeklebt
      </p>
      <p class="secondary-text">
        {{ state.rank().emoji }} {{ state.rankName(state.rank()) }} · {{ state.points() }} Punkte
        @if (state.toNextRank(); as next) {
          · noch {{ next.points }} bis «{{ next.name }}»
        }
      </p>
    </section>

    <section class="stamps card">
      <h2>Stempelkarte «{{ streak().name }}»</h2>
      <p class="secondary-text">
        Ein Stempel für jede Woche, in der alles pünktlich beantwortet ist. Eine verpasste Frist, und die Karte ist
        wieder leer.
      </p>
      <ol class="stamp-grid" [attr.aria-label]="streak().count + ' Stempel'">
        @for (slot of slots(); track slot.n) {
          <li [class.goal]="slot.goal" [class.fresh]="slot.n === streak().count">
            @if (slot.done) {
              <span class="ink" [style.rotate.deg]="slot.tilt">{{ slot.goal ? '★' : '✓' }}</span>
            } @else if (slot.goal) {
              {{ slot.n }}
            }
          </li>
        }
      </ol>
      <p>
        <strong>{{ streak().count }} Wochen in Serie</strong>
        @if (streak().next; as next) {
          · nächstes Ziel bei {{ next.at }}
        }
      </p>
    </section>

    @for (group of state.byCategory(); track group.category.id; let g = $index) {
      <section class="page card" [attr.data-tag]="group.category.tag">
        <h2>
          <span class="tape" [attr.data-tag]="group.category.tag">{{ group.category.emoji }} {{ group.category.name }}</span>
          <span class="secondary-text">{{ group.earned }}/{{ group.items.length }}</span>
        </h2>
        <ul class="slots">
          @for (s of group.items; track s.a.id; let i = $index) {
            <li>
              <button type="button" (click)="pick.emit(s)">
                @if (s.earned) {
                  <span class="sticker" [attr.data-shape]="shape(s)" [attr.data-metal]="s.metal" [style.rotate.deg]="tilt(g, i)">
                    <span class="emoji">{{ s.a.emoji }}</span>
                  </span>
                  @if (s.badge) {
                    <span class="count">{{ s.badge }}</span>
                  }
                } @else {
                  <span class="slot" [attr.data-shape]="shape(s)">{{ s.hidden ? '?' : number(g, i) }}</span>
                }
                <span class="name" [class.open]="!s.earned">{{ s.hidden ? '???' : s.label }}</span>
                @if (!s.earned && s.next && s.next.have > 0) {
                  <span class="todo">{{ s.next.have }}/{{ s.next.at }}</span>
                }
              </button>
            </li>
          }
        </ul>
      </section>
    }

    @if (celebration(); as c) {
      <div class="party" role="dialog" aria-modal="true" aria-label="Neuer Sticker">
        <app-proto-confetti />
        <div class="stage">
          <div class="pack" aria-hidden="true">
            <span class="pack-top"></span>
            <span class="pack-body"><span>?</span></span>
          </div>
          <span class="sticker huge" [attr.data-shape]="shape(c)" [attr.data-metal]="c.metal">
            <span class="emoji">{{ c.a.emoji }}</span>
          </span>
        </div>
        <p class="shout">{{ c.a.secret ? 'Geheimer Sticker!' : 'Neuer Sticker!' }}</p>
        <p class="party-name">{{ c.name }}{{ c.badge ? ' ' + c.badge : '' }}</p>
        <p class="party-how">{{ c.a.how }}</p>
        <button type="button" class="button button-primary" (click)="celebrated.emit()">Einkleben</button>
      </div>
    }
  `,
  styleUrl: './variant-b.css',
})
export class VariantB {
  protected readonly state = inject(PrototypeState);
  readonly celebration = input<Shown | null>(null);
  readonly pick = output<Shown>();
  readonly celebrated = output<void>();

  protected readonly streak = computed(() => this.state.all().find((s) => s.a.id === 'streak')!);

  /** The card up to the next goal: 12 stamps of 25. */
  protected readonly slots = computed(() => {
    const streak = this.streak();
    const tiers = streak.a.tiers ?? [];
    const size = streak.next?.at ?? tiers[tiers.length - 1] ?? 10;
    return Array.from({ length: size }, (_, i) => ({
      n: i + 1,
      done: i < streak.count,
      goal: tiers.includes(i + 1),
      tilt: ((i * 37) % 31) - 15,
    }));
  });

  protected shape(s: Shown): string {
    return SHAPES[s.a.rarity];
  }

  /** Glued in by hand: never quite straight, but always the same for a field. */
  protected tilt(group: number, index: number): number {
    return ((group * 7 + index * 13) % 15) - 7;
  }

  protected number(group: number, index: number): string {
    return String(group * 10 + index + 1).padStart(2, '0');
  }
}
