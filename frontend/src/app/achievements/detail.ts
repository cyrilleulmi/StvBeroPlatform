import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LIMIT_NAMES, RARITY_NAMES, SCOPE_NAMES } from './catalogue';
import { gadgetsFor, nextStarGadget, nextWinGadgets } from './gadgets';
import { Mascot } from './mascot';
import { ITEMS, Look, PLACES } from './mascot-items';
import { pointsText, Shown } from './model';
import { latestSeason, seasonName } from './opponents';
import { Glyph } from './parts';
import { Pennant } from './pennant';

/** what a tap on a banner shows. */
@Component({
  selector: 'app-achievement-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Glyph, Pennant, Mascot],
  template: `
    <button type="button" class="backdrop" tabindex="-1" aria-label="Schliessen" (click)="closed.emit()"></button>
    <div class="sheet card" role="dialog" aria-modal="true" [attr.aria-label]="title()" data-testid="achievement-detail">
      <button type="button" class="close" (click)="closed.emit()" aria-label="Schliessen">
        <app-achievement-glyph name="x" [size]="20" />
      </button>
      <app-achievement-pennant [shown]="shown()" [big]="true" />
      <h2>{{ title() }}</h2>
      <p class="chips">
        <span class="chip">{{ shown().category.name }}</span>
        @if (shown().rarity !== 'LOELI') {
          <span class="chip rarity" [attr.data-rarity]="shown().rarity" data-testid="achievement-rarity">{{ rarity[shown().rarity] }}</span>
        }
        <span class="chip">{{ scope[shown().a.scope] }}</span>
        @if (season(); as text) {
          <span class="chip" data-testid="achievement-season">{{ text }}</span>
        }
        @if (!shown().hidden) {
          <span class="chip" data-testid="achievement-points">{{ points() }}</span>
        }
      </p>
      @if (shown().hidden) {
        <p>Ein geheimes Banner. Niemand verrät, wie man es holt. Probier Dinge aus!</p>
      } @else {
        <p class="how">{{ shown().a.how }}</p>
        @if (state(); as text) {
          <p class="state"><app-achievement-glyph name="check" [size]="18" /> {{ text }}</p>
        }
        @if (steps().length) {
          <ol class="steps">
            @for (step of steps(); track step.at) {
              <li [class.on]="step.on">
                <span aria-hidden="true">{{ step.stars }}</span>
                <span>{{ step.at }} {{ shown().a.unit }}</span>
                <span class="chip rarity" [attr.data-rarity]="step.rarity">{{ rarity[step.rarity] }}</span>
                <span class="secondary-text">{{ step.points }}</span>
              </li>
            }
          </ol>
        }
        @if (shown().next; as next) {
          <div class="progress">
            <div class="bar"><span [style.width.%]="shown().share * 100"></span></div>
            <p class="secondary-text">{{ next.have }} von {{ next.at }} {{ next.unit }} bis zum nächsten Stern</p>
          </div>
        }
        <p class="secondary-text">{{ rule() }}</p>
        <p class="gadget" data-testid="achievement-gadget">
          <app-achievement-mascot [size]="56" [look]="gadgetLook()" [decor]="true" />
          <span>
            <strong>{{ gadgetNames() }}</strong><br />
            <span class="secondary-text">{{ gadgetText() }}</span>
            @if (nextGadget(); as next) {
              <br />
              <span class="secondary-text" data-testid="achievement-gadget-next">{{ next }}</span>
            }
          </span>
        </p>
        @if (shown().a.rarity === 'LOELI') {
          <p class="secondary-text">Einen Löli sieht nur dein Team. Nimm ihn mit Humor.</p>
        }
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
      max-height: calc(100dvh - 24px);
      overflow-y: auto;
      margin: 0 0 12px;
      display: grid;
      gap: 10px;
      justify-items: center;
      text-align: center;
      /* Room above the banner: the sheet scrolls and so cuts off what sticks out of it, the bubble «Neu», the crown
         of a held trophy and the corners of the swaying cloth */
      padding: 28px 20px 24px;
    }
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
    h2,
    p {
      margin: 0;
    }
    h2 {
      text-wrap: balance;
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
    .steps {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 2px;
      justify-items: start;
      text-align: left;
      color: var(--muted);
    }
    .steps li {
      display: grid;
      grid-template-columns: 76px auto;
      gap: 8px;
    }
    .steps li.on {
      color: var(--text);
      font-weight: 600;
    }
    .gadget {
      display: flex;
      align-items: center;
      gap: 10px;
      text-align: left;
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

  protected readonly title = computed(() => (this.shown().hidden ? '???' : this.shown().name));
  protected readonly points = computed(() => pointsText(this.shown().points));
  /** The gadget of the mascot this achievement gives (ERR-61), and the mascot wearing it. */
  protected readonly gadgets = computed(() => {
    const s = this.shown();
    return gadgetsFor(s.a, s.stars, s.subject, s.season, s.count).map((id) => ITEMS[id]);
  });
  /** «Saison 2026/27» for the banner of a beaten opponent: its wins count per season (ERR-35). */
  protected readonly season = computed(() => {
    const season = this.shown().season;
    return season ? `Saison ${seasonName(season)}` : null;
  });
  /** Every star gives a bigger one, the second win of a season against an opponent another one: what comes next. */
  protected readonly nextGadget = computed(() => {
    const s = this.shown();
    // Only while that season can still be the running one: the newest that is set up
    const win = s.season && s.season === latestSeason(s.a) ? nextWinGadgets(s.a, s.subject, s.season, s.count) : [];
    if (win.length > 0) {
      return `Der ${s.count + 1}. Sieg der Saison gegen dieses Team gibt: ${win.map((id) => ITEMS[id].name).join(' und ')}`;
    }
    const next = nextStarGadget(s.a, s.stars);
    if (next) return `Mit dem nächsten Stern kommt: ${ITEMS[next].name}`;
    return s.a.kind === 'STARS' && s.stars === 0 && s.a.items.some((g) => g.star) ? 'Jeder weitere Stern gibt ein grösseres.' : null;
  });
  protected readonly gadgetNames = computed(() => this.gadgets().map((item) => item.name).join(' und '));
  protected readonly gadgetText = computed(() => {
    const many = this.gadgets().length > 1;
    if (this.shown().earned) return many ? 'Das hast du für Okti.' : 'Dieses Gadget für Okti hast du.';
    return many ? 'Das gibt es für Okti dazu.' : 'Dieses Gadget für Okti gibt es dazu.';
  });
  /** The first gadget of every place: of two things for the hand the mascot shows one. */
  protected readonly gadgetLook = computed<Look>(() => {
    const look: Look = {};
    for (const item of this.gadgets()) {
      const place = PLACES.find((p) => p.slot === item.slot)!.place;
      look[place] ??= item.id;
    }
    return look;
  });

  /** What Kim has of it, in a sentence. */
  protected readonly state = computed(() => {
    const s = this.shown();
    if (!s.earned) return null;
    const when = s.when ? `, zuletzt ${s.when === 'heute' ? 'heute' : 'am ' + s.when}` : '';
    if (s.a.id === 'MVP') {
      const times = s.count === 1 ? 'einmal' : `${s.count}×`;
      return s.held ? `Du bist gerade MVP, bis der nächste Spieltag seinen hat. Gewählt: ${times}.` : `${times} gewählt${when}`;
    }
    if (s.a.category === 'tokens') {
      // The tokens of this season decide who holds the trophy (ERR-46)
      const all = s.count === 1 ? 'einmal' : `${s.count}×`;
      const got = s.value === 0 ? `Bisher ${all} bekommen, in dieser Saison noch nie` : `In dieser Saison ${s.value === 1 ? 'einmal' : `${s.value}×`} bekommen`;
      return s.held ? `${got}: der Wanderpokal steht bei dir.` : `${got}. Der Wanderpokal steht im Moment bei jemand anderem.`;
    }
    if (s.a.kind === 'HOLDER') {
      const days = s.count === 1 ? 'an einem Spieltag' : `an ${s.count} Spieltagen`;
      return s.held ? `Du hast ihn gerade. Bei dir war er schon ${days}.` : `Im Moment bei jemand anderem. Bei dir war er ${days}.`;
    }
    if (s.a.kind === 'STARS') {
      return `${s.stars} von ${s.a.stars?.length} Sternen${when}`;
    }
    return s.a.kind === 'ONCE' || s.count === 1 ? `Geholt${when.replace(', zuletzt', '')}` : `${s.count}× geholt${when}`;
  });

  /** How often it can be earned, in a sentence. */
  protected readonly rule = computed(() => {
    const a = this.shown().a;
    if (a.kind === 'ONCE') return 'Das gibt es nur einmal.';
    if (a.category === 'tokens') {
      return 'Dein Team vergibt es nach einem Spieltag, du kannst es immer wieder bekommen. Der Wanderpokal steht bei der Person im Team, die es in dieser Saison am häufigsten bekommen hat.';
    }
    if (a.kind === 'HOLDER') return 'Ein Wanderpokal: er ist immer bei der Person im Team, die gerade vorne liegt.';
    const often = a.limit ? `, höchstens ${LIMIT_NAMES[a.limit]}` : '';
    if (a.rarity === 'LOELI') return `Das kann immer wieder passieren${often}.`;
    return a.kind === 'STARS'
      ? `Bei jeder Schwelle kommt ein Stern dazu${often}. Mit jedem Stern wird das Banner seltener, mit allen ist es legendär.`
      : `Du kannst es immer wieder holen${often}.`;
  });

  /** The thresholds of the stars. */
  protected readonly steps = computed(() => {
    const s = this.shown();
    if (s.a.kind !== 'STARS') return [];
    return (s.a.stars ?? []).map((at, i) => ({
      at,
      stars: '★'.repeat(i + 1),
      on: i < s.stars,
      rarity: s.a.starRarities[i] ?? s.a.rarity,
      points: pointsText(s.a.starPoints[i] ?? s.a.points),
    }));
  });
}
