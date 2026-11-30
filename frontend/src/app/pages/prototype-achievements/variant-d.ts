import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RANKS } from './catalogue';
import { PrototypeState, Shown } from './demo';
import { Confetti, Mascot } from './parts';

const LEFT = 22;
const RIGHT = 78;
const LINK_HEIGHT = 70;

/** Which side a station stands on: they alternate, so the way winds. */
function side(index: number): number {
  return index % 2 === 0 ? LEFT : RIGHT;
}

/**
 * PROTOTYPE (throwaway), variant D «Saisonweg»: a way from rank to rank. The mascot walks along it with every point,
 * and what leads on this week stands at the top, as small tasks. The achievements are tokens in a backpack. A new
 * one makes the mascot jump at the bottom of the screen, without covering the page.
 */
@Component({
  selector: 'app-proto-variant-d',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot, Confetti],
  template: `
    <section class="card quests">
      <h2>Diese Woche <span class="secondary-text">30. Nov. bis 6. Dez.</span></h2>
      <ul>
        @for (q of quests(); track q.title) {
          <li>
            <span class="q-emoji" aria-hidden="true">{{ q.emoji }}</span>
            <div class="q-text">
              <p class="q-title">{{ q.title }}</p>
              <div class="bar"><span [style.width.%]="(q.have / q.of) * 100"></span></div>
              <p class="secondary-text">{{ q.have }} von {{ q.of }} · {{ q.reward }}</p>
            </div>
          </li>
        }
      </ul>
    </section>

    <section class="card way">
      <h2>
        Dein Weg
        <span class="secondary-text">{{ state.points() }} Punkte</span>
      </h2>
      @if (state.toNextRank(); as next) {
        <p class="bubble">Löchli: «Noch {{ next.points }} Punkte bis {{ next.name }}. Das schaffen wir!»</p>
      }
      <ol class="path">
        @for (stop of stops(); track stop.rank.points; let i = $index) {
          <li [class.done]="stop.done" [class.now]="stop.now">
            @if (i > 0) {
              <div class="link">
                <svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true">
                  <path class="track" [attr.d]="stop.d" />
                </svg>
                @if (stop.walked > 0) {
                  <svg class="over" viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true" [style.--cut.%]="100 - stop.walked">
                    <path class="walked" [attr.d]="stop.d" />
                  </svg>
                }
                @if (stop.buddy; as at) {
                  <div class="buddy" [style.left.%]="at.x" [style.top.%]="at.y">
                    <app-proto-mascot [size]="58" [mood]="celebration() ? 'wow' : 'happy'" />
                  </div>
                }
              </div>
            }
            <div class="stop" [style.--x.%]="stop.x" [class.right]="stop.x > 50">
              <span class="node" aria-hidden="true">{{ stop.rank.emoji }}</span>
              <div class="label">
                <p class="rank-name">{{ state.rankName(stop.rank) }}</p>
                <p class="secondary-text">{{ stop.rank.points === 0 ? 'Start' : 'ab ' + stop.rank.points + ' Punkten' }}</p>
              </div>
            </div>
          </li>
        }
      </ol>
    </section>

    <section class="card bag">
      <h2>
        Dein Rucksack
        <span class="secondary-text">{{ state.earned().length }} von {{ state.visible().length }}</span>
      </h2>
      <ul class="tokens">
        @for (s of sorted(); track s.a.id) {
          <li>
            <button type="button" class="token" [class.earned]="s.earned" [style.--p]="s.share" (click)="pick.emit(s)">
              <span class="t-emoji" aria-hidden="true">{{ s.hidden ? '?' : s.a.emoji }}</span>
              <span class="visually-hidden">{{ s.hidden ? 'Geheim' : s.name }}</span>
              @if (s.badge) {
                <b>{{ s.badge }}</b>
              }
            </button>
          </li>
        }
      </ul>
    </section>

    @if (celebration(); as c) {
      <div class="cheer card" role="status">
        <app-proto-confetti />
        <app-proto-mascot [size]="78" mood="wow" />
        <div class="cheer-text">
          <p class="shout">+{{ gain(c) }} Punkte</p>
          <p>
            <strong>{{ c.a.emoji }} {{ c.name }}{{ c.badge ? ' ' + c.badge : '' }}</strong>
          </p>
          <p class="secondary-text">{{ c.a.how }}</p>
        </div>
        <button type="button" class="button button-primary button-small" (click)="celebrated.emit()">Weiter</button>
      </div>
    }
  `,
  styleUrl: './variant-d.css',
})
export class VariantD {
  protected readonly state = inject(PrototypeState);
  readonly celebration = input<Shown | null>(null);
  readonly pick = output<Shown>();
  readonly celebrated = output<void>();

  /** Earned first, then what is closest. */
  protected readonly sorted = computed(() =>
    [...this.state.visible()].sort(
      (a, b) => Number(b.earned) - Number(a.earned) || Number(a.hidden) - Number(b.hidden) || b.share - a.share,
    ),
  );

  protected readonly stops = computed(() => {
    const at = this.state.rankIndex();
    const share = this.state.rankShare();
    return RANKS.map((rank, i) => {
      const from = side(i - 1);
      const to = side(i);
      // The piece of the way that leads to this station; the current one is walked as far as the points go
      const walked = i <= at ? 100 : i === at + 1 ? share : 0;
      const t = Math.max(0.08, Math.min(0.92, share));
      const u = 1 - t;
      return {
        rank,
        x: to,
        done: i <= at,
        now: i === at,
        d: `M${from} 0C${from} 45 ${to} 25 ${to} ${LINK_HEIGHT}`,
        walked: i === at + 1 ? (this.y(share) / LINK_HEIGHT) * 100 : walked,
        buddy:
          i === at + 1
            ? { x: (u * u * u + 3 * u * u * t) * from + (3 * u * t * t + t * t * t) * to, y: (this.y(t) / LINK_HEIGHT) * 100 }
            : null,
      };
    });
  });

  protected readonly quests = computed(() => {
    const of = (id: string) => this.state.all().find((s) => s.a.id === id)!;
    const streak = of('streak');
    const task = (s: Shown, title: string) => ({
      emoji: s.a.emoji,
      title,
      have: s.next?.have ?? s.count,
      of: s.next?.at ?? s.count,
      reward: `dann gibt es «${s.name}»`,
    });
    return [
      {
        emoji: streak.a.emoji,
        title: 'Alle Termine dieser Woche pünktlich beantworten',
        have: 2,
        of: 3,
        reward: `Serie ×${streak.count + 1}, +5 Punkte`,
      },
      task(of('pre-training'), 'Am Donnerstag ins Vortraining'),
      task(of('planner'), 'Die Skiferien jetzt schon eintragen'),
    ];
  });

  /** What the new achievement added to the points. */
  protected gain(c: Shown): number {
    return c.a.kind === 'STACK' ? 5 : Math.max(10, Math.round(c.points / Math.max(1, c.tier)));
  }

  /** Height on the curve of a link at `t` (0 to 1). */
  private y(t: number): number {
    const u = 1 - t;
    return 3 * u * u * t * 45 + 3 * u * t * t * 25 + t * t * t * LINK_HEIGHT;
  }
}
