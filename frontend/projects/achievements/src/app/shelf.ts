import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { MascotItemId } from '@stv/api/types';
import { Shape } from './mascot-art';
import { Mascot } from './mascot';
import { BASE_BLADE, BASE_GRIP, boardOf, Item, ITEMS, Look, PLACES, Shelf } from './mascot-items';
import { trophyOf } from './mascot-shelf';
import { STICK_TOP } from './mascot-stick';
import { byState, freshText, Shown } from './model';
import { TEXTS } from './texts';

/** A cut of a canvas with drawings in it, one layer over the other. */
export interface Picture {
  /** The cut, as a `viewBox`. */
  box: string;
  layers: { shapes: Shape[]; t?: string }[];
}

/** The canvas of what stands on the shelf: 48 wide and 64 high (mascot-shelf.ts). */
const STANDING = '0 0 48 64';

/** The picture of something that stands on the shelf. */
export function standing(shapes: Shape[]): Picture {
  return { box: STANDING, layers: [{ shapes }] };
}

/**
 * A picture by itself: something that stands on the shelf, or a cut of the canvas of the octopus (a part of the
 * stick, a friend). It moves as its shapes say (mascot-fx.css) unless it stands still.
 */
@Component({
  selector: 'app-achievement-thing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-still]': 'still() ? "" : null' },
  template: `
    <svg [attr.viewBox]="picture().box" aria-hidden="true" focusable="false" [attr.width]="width()" [attr.height]="size()" [class.cut]="cut()">
      @for (layer of picture().layers; track $index) {
        <g [attr.transform]="layer.t ?? null">
          @for (s of layer.shapes; track $index) {
            <path
              [attr.d]="s.d"
              [style.fill]="s.f ?? 'none'"
              [style.stroke]="s.s ?? null"
              [attr.stroke-width]="s.w ?? null"
              [attr.opacity]="s.op ?? null"
              [attr.stroke-dasharray]="s.dash ?? null"
              [attr.transform]="s.t ?? null"
              [style.transform-origin]="s.at ?? null"
              [style.--wait]="s.wait === undefined ? null : s.wait + 's'"
              [class.o]="s.o"
              [attr.data-fx]="s.fx ?? null"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          }
        </g>
      }
    </svg>
  `,
  styleUrl: './mascot-fx.css',
  styles: `
    :host {
      display: inline-flex;
      line-height: 0;
    }
    svg {
      overflow: visible;
    }
    /* A cut of a larger canvas ends at its edge */
    .cut {
      overflow: hidden;
    }
    .o {
      stroke: #3b1a12;
      stroke-width: 2.1;
    }
  `,
})
export class Thing {
  readonly picture = input.required<Picture>();
  /** Its height in pixels; the width follows from the cut. */
  readonly size = input(64);
  /** Does not move: a memory of something, or many on one page. */
  readonly still = input(false);
  protected readonly cut = computed(() => this.picture().box !== STANDING);
  protected readonly width = computed(() => {
    const [, , width, height] = this.picture().box.split(' ').map(Number);
    return (this.size() * width) / height;
  });
}

/**
 * The picture of a gadget: the mascot wearing it; a part of the stick or a friend by itself, so that it shows
 * large; or the thing itself if it belongs on the shelf.
 */
@Component({
  selector: 'app-achievement-gadget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot, Thing],
  host: { '[class.move]': 'item().slot === "ANIMATION" && !secret()' },
  template: `
    @if (look(); as worn) {
      <app-achievement-mascot [size]="size()" [look]="worn" [secret]="secret()" [decor]="!playable()" [still]="true" />
    } @else if (picture(); as p) {
      <app-achievement-thing [class.secret]="secret()" [picture]="p" [size]="size()" [still]="secret()" />
    } @else {
      <span class="stand" [style.height.px]="size()" [class.secret]="secret()">
        <app-achievement-thing [picture]="stood()" [size]="size() * 0.86" [still]="secret()" />
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      position: relative;
      line-height: 0;
    }
    .stand {
      display: grid;
      place-items: center;
    }
    .secret {
      filter: grayscale(1) contrast(0);
      opacity: 0.3;
    }
    /* An animation is something to play */
    :host(.move)::after {
      content: '';
      position: absolute;
      right: 2px;
      bottom: 2px;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--primary);
      box-shadow: 0 0 0 2px var(--surface);
      pointer-events: none;
    }
    :host(.move)::before {
      content: '';
      position: absolute;
      z-index: 1;
      right: 8px;
      bottom: 8px;
      border-style: solid;
      border-width: 5px 0 5px 8px;
      border-color: transparent transparent transparent var(--on-primary, #fff);
      pointer-events: none;
    }
  `,
})
export class Gadget {
  readonly item = input.required<Item>();
  /** The colour of the mascot that wears it. */
  readonly skin = input<MascotItemId | undefined>(undefined);
  readonly secret = input(false);
  readonly size = input(72);
  /** A tap on the mascot shows its animation: where the gadget is not inside a button already. */
  readonly playable = input(false);

  /** The mascot with this gadget; `null` for what shows by itself. */
  protected readonly look = computed<Look | null>(() => {
    const item = this.item();
    if (item.slot === 'SKIN') return { skin: item.id };
    if (this.alone(item)) return null;
    const place = PLACES.find((p) => p.slot === item.slot)!.place;
    // An animation carries a mark at the lower right: the stick stands on the other side, so that its blade shows
    if (item.slot === 'ANIMATION') return { skin: this.skin(), stick: 'LEFT', [place]: item.id };
    return { skin: this.skin(), [place]: item.id };
  });

  /** A part of the stick or a friend by itself; `null` for what stands on the shelf. */
  protected readonly picture = computed<Picture | null>(() => {
    const item = this.item();
    const shapes = item.shapes ?? [];
    const grip = ITEMS[BASE_GRIP].shapes ?? [];
    switch (item.slot) {
      case 'BLADE':
        return { box: '-38 70 58 48', layers: [{ shapes: grip }, { shapes }] };
      case 'GRIP':
        return { box: '-51 14 100 100', layers: [{ shapes }, { shapes: ITEMS[BASE_BLADE].shapes ?? [] }] };
      case 'TOPPER':
        return { box: `${STICK_TOP.x - 24} ${STICK_TOP.y - 36} 48 48`, layers: [{ shapes: grip }, { shapes, t: `translate(${STICK_TOP.x} ${STICK_TOP.y})` }] };
      case 'FRIEND':
        return { box: '88 66 50 50', layers: [{ shapes }] };
      default:
        return null;
    }
  });

  /** What stands on the shelf, as a picture. */
  protected readonly stood = computed(() => standing(this.item().shapes ?? []));

  /** Shown without the mascot: what stands on the shelf, the parts of the stick, and a friend that fits a picture. */
  private alone(item: Item): boolean {
    if (item.slot === 'FRIEND') return (item.back ?? []).length === 0;
    return ['SHELF', 'BLADE', 'GRIP', 'TOPPER'].includes(item.slot);
  }
}

/**
 * The shelf of trophies (ERR-64, ERR-65, ERR-72): a cabinet with as many boards as its trophies need. The challenge
 * trophies stand on it, as many beside each other as the width takes; a further board comes by itself. A trophy she
 * holds stands in the light and in colour, one she held before as a grey memory of it, one she never had as a faint
 * shadow. What she holds stands first. What she decorated the shelf with stands at its two ends, and the cabinet is
 * made of the wood she picked. Under every board runs a rail with the name plates.
 */
@Component({
  selector: 'app-achievement-shelf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Thing],
  template: `
    <div class="cabinet" [style.--wood]="board().wood" [style.--shade]="board().shade" [attr.data-shine]="board().shine ? '' : null">
      <ul class="boards">
        <!-- What the look of the shelf brings stands at its two ends (E-242) -->
        @if (left(); as picture) {
          <li class="end" data-testid="shelf-deco-left" aria-hidden="true">
            <app-achievement-thing [picture]="picture" />
          </li>
        }
        @for (s of sorted(); track s.key) {
          <li>
            <button
              type="button"
              (click)="picked.emit(s)"
              [attr.data-testid]="'achievement-' + s.key"
              [attr.data-earned]="s.earned"
              [attr.data-held]="s.held"
              [attr.data-new]="s.fresh > 0 ? '' : null"
            >
              <span class="spot" [class.held]="s.held" [class.had]="s.earned && !s.held" [class.never]="!s.earned">
                <app-achievement-thing [picture]="drawing(s)" [still]="!s.held" />
              </span>
              @if (s.fresh > 0) {
                <span class="new">{{ fresh(s) }}</span>
              }
              <span class="plate">
                <span class="name">{{ s.hidden ? '???' : s.label }}</span>
                <span class="state" [attr.data-testid]="'shelf-days-' + s.key">{{ days(s) }}</span>
              </span>
            </button>
          </li>
        }
        @if (right(); as picture) {
          <li class="end" data-testid="shelf-deco-right" aria-hidden="true">
            <app-achievement-thing [picture]="picture" />
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    :host {
      display: block;
      /* A compartment: room for what stands (70), the board (12), the rail with the name plates: a name of three
         lines and the days below it have room (E-242) */
      --room: 70px;
      --plank: 12px;
      --rail: 72px;
      --row: calc(var(--room) + var(--plank) + var(--rail));
    }
    /* The cabinet: side walls and a top of the wood she picked, a back wall in its lightest shade */
    .cabinet {
      position: relative;
      border: 7px solid var(--wood);
      border-top-width: 10px;
      border-bottom: 9px solid var(--shade);
      border-radius: 12px 12px 8px 8px;
      overflow: hidden;
      background-color: color-mix(in srgb, var(--wood) 14%, var(--surface));
      box-shadow:
        inset 0 0 0 1.5px var(--shade),
        0 3px 8px rgb(0 0 0 / 0.14);
    }
    /* One board per row, from wall to wall: shade under the board above, the board with a light upper edge, the rail */
    .boards {
      list-style: none;
      margin: 0;
      padding: 0 2px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-evenly;
      /* One board per row, and behind it the planks of the back wall */
      background-image:
        linear-gradient(
          to bottom,
          rgb(0 0 0 / 0.13) 0,
          transparent 16px,
          transparent var(--room),
          color-mix(in srgb, var(--wood) 70%, #fff) var(--room),
          color-mix(in srgb, var(--wood) 70%, #fff) calc(var(--room) + 3px),
          var(--wood) calc(var(--room) + 3px),
          var(--wood) calc(var(--room) + var(--plank) - 2px),
          var(--shade) calc(var(--room) + var(--plank) - 2px),
          var(--shade) calc(var(--room) + var(--plank)),
          color-mix(in srgb, var(--wood) 34%, var(--surface)) calc(var(--room) + var(--plank))
        ),
        repeating-linear-gradient(to right, transparent 0 33px, color-mix(in srgb, var(--shade) 18%, transparent) 33px 34px);
      background-size:
        100% var(--row),
        auto;
    }
    li {
      flex: 0 1 98px;
      height: var(--row);
      display: grid;
      justify-items: center;
      min-width: 0;
    }
    /* What the look brings stands on the board like a trophy, in a narrower place */
    .end {
      flex-basis: 52px;
      grid-template-rows: var(--room);
      align-items: end;
    }
    button {
      all: unset;
      position: relative;
      cursor: pointer;
      box-sizing: border-box;
      width: 100%;
      height: var(--row);
      display: grid;
      grid-template-rows: var(--room) var(--plank) var(--rail);
      justify-items: center;
      -webkit-tap-highlight-color: transparent;
    }
    button:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: -3px;
      border-radius: var(--radius-control);
    }
    .spot {
      align-self: end;
      height: 64px;
      line-height: 0;
      position: relative;
    }
    /* What is hers right now stands in the light */
    .held::before {
      content: '';
      position: absolute;
      inset: -6px -22px 0;
      background: radial-gradient(ellipse at 50% 100%, rgb(255 224 102 / 0.75), transparent 68%);
    }
    .held app-achievement-thing {
      position: relative;
    }
    /* Held before: a grey memory. Never held: a shadow of what could stand here. */
    .had {
      filter: grayscale(1);
      opacity: 0.6;
    }
    .never {
      filter: grayscale(1) contrast(0);
      opacity: 0.22;
    }
    .new {
      position: absolute;
      top: 2px;
      right: 4px;
      padding: 1px 6px;
      border-radius: var(--radius-pill);
      background: var(--coral);
      color: var(--on-coral);
      font: 700 11px/1.4 var(--font);
    }
    /* The name plate on the rail under the board */
    .plate {
      grid-row: 3;
      align-self: center;
      display: grid;
      justify-items: center;
      gap: 1px;
      width: calc(100% - 6px);
      box-sizing: border-box;
      padding: 3px 4px;
      border-radius: 5px;
      background: var(--surface);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--shade) 55%, transparent);
    }
    .name {
      max-width: 100%;
      font: 700 11.5px/1.2 var(--font);
      text-align: center;
      /* The names carry their own breaking points (soft hyphens) */
      hyphens: manual;
      overflow-wrap: break-word;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .state {
      font: 400 11px/1.2 var(--font);
      color: var(--muted);
      text-align: center;
      white-space: nowrap;
    }
    @media (prefers-reduced-motion: no-preference) {
      .held app-achievement-thing {
        display: inline-flex;
        animation: stand 2.8s ease-in-out infinite;
        transform-origin: 50% 100%;
      }
      /* Glass and gold: now and then a light wanders over the cabinet */
      .cabinet[data-shine]::after {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: linear-gradient(105deg, transparent 42%, rgb(255 255 255 / 0.24) 50%, transparent 58%) no-repeat;
        background-size: 300% 100%;
        animation: shine 7s ease-in-out infinite;
      }
    }
    @keyframes stand {
      50% {
        transform: scale(1.05);
      }
    }
    @keyframes shine {
      0%,
      55% {
        background-position: 150% 0;
      }
      100% {
        background-position: -50% 0;
      }
    }
  `,
})
export class TrophyShelf {
  /** What wanders, as the person has it in the team that is picked. */
  readonly trophies = input<Shown[]>([]);
  readonly shelf = input<Shelf>({});
  readonly picked = output<Shown>();
  private readonly t = TEXTS.shelf;

  protected readonly board = computed(() => boardOf(this.shelf()));
  /** What the look brings to stand at the ends; a plain look brings nothing. */
  protected readonly left = computed(() => (this.board().left ? standing(this.board().left!) : null));
  protected readonly right = computed(() => (this.board().right ? standing(this.board().right!) : null));
  /** What she holds first, then what she held before, then what she never had; else as the catalogue has them. */
  protected readonly sorted = computed(() => byState(this.trophies()));

  protected drawing(s: Shown): Picture {
    return standing(trophyOf(s.a.id));
  }

  protected fresh(s: Shown): string {
    return freshText(s.fresh);
  }

  /** «12 Tage»: how many days she has had it in the current season (ERR-64). */
  protected days(s: Shown): string {
    return this.t.days(s.days);
  }
}
