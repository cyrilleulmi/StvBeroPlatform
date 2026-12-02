import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { TeamPhoto } from '../api/types';
import { errorStatus, errorText } from '../core/error-text';
import { LoadError } from '../core/load-error';
import { Mascot } from './mascot';
import { wornLook } from './mascot-levels';
import { Spot, depth, hallHeight, labels, lineUp, stroll, walkTime } from './team-photo';
import { TEXTS } from './texts';

/** How often the page looks who has arrived and who sets off again. */
const TICK = 400;
/** From this width on the hall is wide: more mascots beside each other, and bigger ones. */
const WIDE = '(min-width: 720px)';

/** A mascot in the hall: where it stands or walks to, and how long the way takes. */
interface Walker {
  spot: Spot;
  ms: number;
  walking: boolean;
  /** When it arrives, and when it sets off again. */
  arrives: number;
  rests: number;
  /** Percent of the hall per second: everybody has her own pace. */
  pace: number;
  taps: number;
}

/**
 * `/errungenschaften/teamfoto/:teamId` (ERR-80): the mascots of a team stroll around in a sports hall and line up
 * for the photo on request. The page moves them itself: every mascot picks a spot, walks there and rests a while.
 * Where less movement is asked for they stand lined up.
 */
@Component({
  selector: 'app-team-photo-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadError, Mascot],
  templateUrl: './team-photo-page.html',
  styleUrl: './team-photo-page.css',
})
export class TeamPhotoPage {
  private readonly http = inject(HttpClient);
  readonly teamId = input.required<string>();
  protected readonly t = TEXTS.teamPhoto;

  protected readonly photo = signal<TeamPhoto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** The team or the person takes no part (ERR-78, ERR-79). */
  protected readonly off = signal(false);

  /** Less movement is asked for: they stand lined up and do not walk. */
  protected readonly calm = matches('(prefers-reduced-motion: reduce)');
  protected readonly lined = signal(this.calm);
  private readonly wide = signal(matches(WIDE));
  protected readonly size = computed(() => (this.wide() ? 84 : 62));
  private readonly perRow = computed(() => (this.wide() ? 8 : 4));
  protected readonly height = computed(() =>
    hallHeight(this.photo()?.members.length ?? 0, this.perRow(), this.size(), this.wide() ? 460 : 400),
  );

  private readonly walkers = signal<ReadonlyMap<string, Walker>>(new Map());
  private readonly rows = computed(() => lineUp(this.photo()?.members ?? [], this.perRow()));
  /** Everybody on the photo with where she is right now. */
  protected readonly members = computed(() => {
    const photo = this.photo();
    if (!photo) return [];
    const names = labels(photo.members);
    const lined = this.lined();
    return photo.members.map((m) => {
      const walker = this.walkers().get(m.person.id);
      const spot = (lined ? this.rows().get(m.person.id) : walker?.spot) ?? { x: 50, y: 70 };
      return {
        id: m.person.id,
        name: `${m.person.firstName} ${m.person.lastName}`,
        label: names.get(m.person.id) ?? m.person.firstName,
        level: m.mascot.level,
        look: wornLook(m.mascot.outfit ?? null, m.mascot.forced ?? {}, m.mascot.level),
        spot,
        ...depth(spot),
        ms: lined ? 900 : (walker?.ms ?? 0),
        walking: !lined && !!walker?.walking,
        taps: walker?.taps ?? 0,
      };
    });
  });

  constructor() {
    effect(() => {
      const teamId = this.teamId();
      untracked(() => void this.load(teamId));
    });
    const media = typeof matchMedia === 'function' ? matchMedia(WIDE) : null;
    const resized = (): void => this.wide.set(!!media?.matches);
    media?.addEventListener('change', resized);
    const timer = setInterval(() => this.step(Date.now()), TICK);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      media?.removeEventListener('change', resized);
    });
  }

  protected async load(teamId: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.off.set(false);
    try {
      const photo = await firstValueFrom(this.http.get<TeamPhoto>(`/api/achievements/teams/${teamId}/photo`));
      const now = Date.now();
      // Everybody starts somewhere on the floor and sets off at her own moment
      this.walkers.set(
        new Map(
          photo.members.map((m) => [
            m.person.id,
            { spot: stroll(Math.random), ms: 0, walking: false, arrives: now, rests: now + Math.random() * 2500, pace: 6 + Math.random() * 5, taps: 0 },
          ]),
        ),
      );
      this.photo.set(photo);
    } catch (e) {
      this.photo.set(null);
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Who has arrived stands still; who has rested picks a new spot and walks there. */
  private step(now: number): void {
    if (this.lined() || this.walkers().size === 0) return;
    let changed = false;
    const next = new Map<string, Walker>();
    for (const [id, walker] of this.walkers()) {
      if (walker.walking && now >= walker.arrives) {
        next.set(id, { ...walker, walking: false });
        changed = true;
      } else if (!walker.walking && now >= walker.rests) {
        const spot = stroll(Math.random);
        const ms = walkTime(walker.spot, spot, walker.pace);
        next.set(id, { ...walker, spot, ms, walking: true, arrives: now + ms, rests: now + ms + 900 + Math.random() * 4200 });
        changed = true;
      } else {
        next.set(id, walker);
      }
    }
    if (changed) this.walkers.set(next);
  }

  /** Lines them up for the photo, or lets them go again. */
  protected toggle(): void {
    const lined = !this.lined();
    if (!lined) {
      // They set off from where they stood in the row, one after the other
      const now = Date.now();
      const rows = this.rows();
      this.walkers.update(
        (walkers) =>
          new Map(
            [...walkers].map(([id, walker]) => [
              id,
              { ...walker, spot: rows.get(id) ?? walker.spot, ms: 0, walking: false, arrives: now, rests: now + Math.random() * 1800 },
            ]),
          ),
      );
    }
    this.lined.set(lined);
  }

  /** A tap lets the mascot do its animation (ERR-71). */
  protected tap(id: string): void {
    this.walkers.update((walkers) => {
      const walker = walkers.get(id);
      return walker ? new Map(walkers).set(id, { ...walker, taps: walker.taps + 1 }) : walkers;
    });
  }
}

function matches(query: string): boolean {
  return typeof matchMedia === 'function' && matchMedia(query).matches;
}
