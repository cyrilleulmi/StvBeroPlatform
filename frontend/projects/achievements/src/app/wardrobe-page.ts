import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MascotItemId } from '@stv/api/types';
import { errorStatus, errorText } from '@stv/core/error-text';
import { LoadError } from '@stv/core/load-error';
import { Mascot } from './mascot';
import { BASE_SIDE, levelLook, put, Setup, Side, Spot, SPOTS } from './mascot-items';
import { onShelf } from './model';
import { Gadget, TrophyShelf } from './shelf';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';
import { canBeEmpty, groups, Tile } from './wardrobe';

/**
 * «Okti einkleiden» (`/errungenschaften/maskottchen`, ERR-60 to ERR-66): the person dresses her mascot and arranges
 * her shelf of trophies. For every spot it shows the gadgets she has, the ones the shop sells for points, and the
 * ones still to be earned. A tap on a gadget she has puts it there or takes it away, and that is saved at once; a
 * tap on another one tries it on. `?platz=` opens a spot, e.g. the shelf.
 */
@Component({
  selector: 'app-achievement-wardrobe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Mascot, TrophyShelf, Gadget, LoadError],
  templateUrl: './wardrobe-page.html',
  styleUrl: './wardrobe-page.css',
})
export class WardrobePage {
  protected readonly store = inject(AchievementsStore);
  protected readonly t = TEXTS.mascot;
  protected readonly spots = SPOTS;
  protected readonly sides: Side[] = ['LEFT', 'RIGHT'];

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** The club has achievements switched off (ERR-01). */
  protected readonly off = signal(false);
  /** What failed to save or to buy. */
  protected readonly failed = signal<string | null>(null);
  protected readonly busy = signal(false);
  /** The spot to open (`?platz=board` for the shelf); the hat without it. */
  readonly platz = input<string>();
  protected readonly spot = signal<Spot>(SPOTS.find((s) => s.id === 'hat')!);
  /** A gadget she does not have and looks at: it is tried on. */
  protected readonly focus = signal<MascotItemId | null>(null);
  /** Counted up to make the mascot of the stage show its animation. */
  protected readonly replay = signal(0);

  protected readonly automatic = computed(() => this.store.outfit() === null);
  /** What she picked: her own look, or what belongs to her level, and her shelf. */
  private readonly picked = computed<Setup>(() => ({
    look: this.store.outfit() ?? levelLook(this.store.mine()?.series.level),
    shelf: this.store.shelf(),
  }));
  /** What shows: over what she picked, what the mascot wears by itself (the design of the MVP, ERR-66). */
  protected readonly current = computed<Setup>(() => {
    const picked = this.picked();
    return { look: { ...picked.look, ...this.store.forced() }, shelf: picked.shelf };
  });
  /** The spot is not hers to change right now: the mascot wears a design by itself there. */
  protected readonly forced = computed(() => {
    const place = this.spot().place;
    return place !== undefined && this.store.forced()[place] !== undefined;
  });
  protected readonly groups = computed(() => {
    const wardrobe = this.store.wardrobe();
    return wardrobe ? groups(wardrobe, this.spot(), this.current(), this.store.catalogue(), this.store.gender()) : [];
  });
  protected readonly focused = computed<Tile | null>(() => {
    const id = this.focus();
    return id ? (this.groups().flatMap((g) => g.tiles).find((tile) => tile.item.id === id) ?? null) : null;
  });
  /** What the stage shows: with the gadget she looks at, unless that one is secret. */
  protected readonly preview = computed<Setup>(() => {
    const tile = this.focused();
    return tile && !tile.secret ? put(this.current(), this.spot(), tile.item.id) : this.current();
  });
  /** Points that are missing for the gadget she looks at; 0 if she can buy it. */
  protected readonly missing = computed(() => {
    const price = this.focused()?.entry.price ?? 0;
    return Math.max(0, price - (this.store.wardrobe()?.balance ?? 0));
  });
  /** The trophies of her first team, so that the shelf of the stage looks like hers. */
  protected readonly trophies = computed(() => onShelf(this.store.banners(this.store.mine()?.teams[0]?.team.id ?? null)));
  protected readonly canBeEmpty = computed(() => canBeEmpty(this.spot()));
  protected readonly empty = computed(() => {
    const spot = this.spot();
    const { look, shelf } = this.current();
    return spot.place ? !look[spot.place] : spot.shelf ? !shelf[spot.shelf] : true;
  });
  protected readonly skin = computed(() => this.current().look.skin);
  /** The side of the picture on which the mascot holds its stick (ERR-69). */
  protected readonly side = computed<Side>(() => this.current().look.stick ?? BASE_SIDE);
  /** The spot has to do with the hands: there the side of the stick is picked too. */
  protected readonly handed = computed(() => ['HAND', 'BLADE', 'GRIP', 'TOPPER', 'FRIEND'].includes(this.spot().slot));

  constructor() {
    effect(() => {
      const spot = SPOTS.find((s) => s.id === this.platz());
      if (spot) this.spot.set(spot);
    });
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const enabled = await this.store.isEnabled();
      this.off.set(!enabled);
      if (enabled) {
        await this.store.load();
        await this.store.loadWardrobe();
      }
    } catch (e) {
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  protected choose(spot: Spot): void {
    this.spot.set(spot);
    this.focus.set(null);
  }

  /** A gadget she has goes to the spot, or away if it is there; another one is tried on. */
  protected pick(tile: Tile): Promise<void> {
    if (!tile.owned) {
      this.focus.set(this.focus() === tile.item.id ? null : tile.item.id);
      this.show();
      return Promise.resolve();
    }
    this.focus.set(null);
    // A colour, a board, a part of the stick and the animation are never taken away, only changed
    if (tile.worn && !this.canBeEmpty()) {
      this.show();
      return Promise.resolve();
    }
    return this.save(tile.worn ? null : tile.item.id).then(() => this.show());
  }

  /** Okti holds the stick on this side of the picture; the free hand and the friend change sides with it. */
  protected hold(side: Side): Promise<void> {
    if (side === this.side()) return Promise.resolve();
    return this.run(() => this.store.wear({ ...this.picked().look, stick: side }));
  }

  /** An animation that is picked or tried on is shown at once. */
  private show(): void {
    if (this.spot().slot === 'ANIMATION') this.replay.update((n) => n + 1);
  }

  protected takeAway(): Promise<void> {
    this.focus.set(null);
    return this.save(null);
  }

  /** Buys the gadget she looks at and puts it at the spot. */
  protected async buy(): Promise<void> {
    const tile = this.focused();
    if (!tile) return;
    await this.run(async () => {
      await this.store.buy(tile.item.id);
      // While the mascot wears a design by itself, what she bought waits in the wardrobe
      if (!this.forced()) await this.place(tile.item.id);
      this.focus.set(null);
    });
  }

  protected reset(): Promise<void> {
    this.focus.set(null);
    return this.run(() => this.store.wearLevel());
  }

  /** Stores what she picked with this gadget at the spot: the mascot is dressed, or the shelf arranged. */
  private place(id: MascotItemId | null): Promise<void> {
    const next = put(this.picked(), this.spot(), id);
    return this.spot().place ? this.store.wear(next.look) : this.store.arrange(next.shelf);
  }

  private save(id: MascotItemId | null): Promise<void> {
    return this.run(() => this.place(id));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(null);
    try {
      await action();
    } catch (e) {
      this.failed.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
