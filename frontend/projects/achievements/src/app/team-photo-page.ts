import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { TeamPhoto } from '@stv/api/types';
import { errorStatus, errorText } from '@stv/core/error-text';
import { LoadError } from '@stv/core/load-error';
import { Mascot } from './mascot';
import { dress, levelLook } from './mascot-items';
import { wornLook } from './mascot-levels';
import { FIELD, Side, depth, labels, lineUp, sections } from './team-photo';
import { Scene, fromRows, kickOff, show, step } from './team-photo-play';
import { TEXTS } from './texts';

/** How often the page moves the play on. */
const TICK = 250;
/** From this width on the hall is wide: more mascots beside each other, and bigger ones. */
const WIDE = '(min-width: 720px)';
const NOBODY: Scene = { players: new Map(), balls: [], goals: { left: 0, right: 0 } };

/**
 * `/errungenschaften/teamfoto/:teamId` (ERR-80): the mascots of a team play on a floorball field in a sports hall
 * and line up for the photo on request, group by group. The page plays itself (team-photo-play.ts). Where less
 * movement is asked for they stand lined up, without the balls.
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
  protected readonly field = FIELD;
  protected readonly sides: Side[] = ['left', 'right'];

  protected readonly photo = signal<TeamPhoto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** The team or the person takes no part (ERR-78, ERR-79). */
  protected readonly off = signal(false);

  /** Less movement is asked for: they stand lined up and do not play. */
  protected readonly calm = matches('(prefers-reduced-motion: reduce)');
  protected readonly lined = signal(this.calm);
  private readonly wide = signal(matches(WIDE));
  protected readonly size = computed(() => (this.wide() ? 84 : 62));
  private readonly least = computed(() => (this.wide() ? 360 : 330));

  private readonly scene = signal<Scene>(NOBODY);
  /** Everybody on the photo with what stays the same while they play. */
  private readonly cast = computed(() => {
    const members = this.photo()?.members ?? [];
    const names = labels(members);
    return members.map((m) => {
      const look = wornLook(m.mascot.outfit ?? null, m.mascot.forced ?? {}, m.mascot.level);
      const dressed = dress(look ?? levelLook(m.mascot.level));
      const coach = m.role === 'COACH';
      const group = coach ? this.t.coach : (m.group?.name ?? null);
      return {
        id: m.person.id,
        name: `${m.person.firstName} ${m.person.lastName}` + (group ? `, ${group}` : ''),
        label: names.get(m.person.id) ?? m.person.firstName,
        coach,
        level: m.mascot.level,
        look,
        stickRight: dressed.stickRight,
        moveMs: dressed.move.ms,
      };
    });
  });
  /** The line-up by groups: where everybody stands, the names of the groups and how high the field is. */
  protected readonly rows = computed(() =>
    lineUp(sections(this.photo()?.members ?? [], { coaches: this.t.coaches, none: this.t.noLine }), {
      perRow: this.wide() ? 8 : 4,
      size: this.size(),
      least: this.least(),
      share: this.wide(),
    }),
  );
  /**
   * How high the field is: as the rows need it while they stand lined up; while they play it keeps the shape of a
   * field and only grows a little with a big team.
   */
  protected readonly height = computed(() => {
    if (this.lined()) return this.rows().height;
    return Math.max(this.least(), Math.round(Math.sqrt(this.cast().length) * this.size() * 1.15));
  });
  /** Everybody with where she is right now. */
  protected readonly members = computed(() => {
    const lined = this.lined();
    const rows = this.rows().spots;
    const players = this.scene().players;
    return this.cast().map((m) => {
      const player = players.get(m.id);
      const spot = (lined ? rows.get(m.id) : player?.spot) ?? FIELD.centre;
      return {
        ...m,
        spot,
        ...depth(spot),
        ms: lined ? 900 : (player?.ms ?? 0),
        gait: lined ? 'stand' : (player?.gait ?? 'stand'),
        // Which way it leans when it sprints
        lean: player && player.spot.x < player.from.x ? -1 : 1,
        plays: player?.plays ?? 0,
      };
    });
  });
  /** The balls with where they are: one that somebody has lies at her stick. */
  protected readonly balls = computed(() => {
    const scene = this.scene();
    const cast = new Map(this.cast().map((m) => [m.id, m]));
    return scene.balls.map((b) => {
      const holder = b.state === 'held' && b.holder ? scene.players.get(b.holder) : undefined;
      const way = holder ?? b;
      const at = depth(way.spot);
      // At the blade of the stick: half a mascot to the side
      const side = holder && b.holder ? (cast.get(b.holder)?.stickRight ? 1 : -1) : 0;
      return { id: b.id, spot: way.spot, ms: way.ms, z: at.z + 1, scale: at.scale, shift: side * at.scale * this.size() * 0.4, state: b.state };
    });
  });
  protected readonly goals = computed(() => this.scene().goals);

  constructor() {
    effect(() => {
      const teamId = this.teamId();
      untracked(() => void this.load(teamId));
    });
    const media = typeof matchMedia === 'function' ? matchMedia(WIDE) : null;
    const resized = (): void => this.wide.set(!!media?.matches);
    media?.addEventListener('change', resized);
    const timer = setInterval(() => this.play(Date.now()), TICK);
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
      this.scene.set(
        kickOff(
          photo.members.map((m) => m.person.id),
          Date.now(),
          Math.random,
        ),
      );
      this.photo.set(photo);
    } catch (e) {
      this.photo.set(null);
      this.scene.set(NOBODY);
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** Moves the play on, unless they stand lined up. */
  private play(now: number): void {
    if (this.lined() || this.scene().players.size === 0) return;
    const moves = new Map(this.cast().map((m) => [m.id, m.moveMs]));
    this.scene.update((scene) => step(scene, now, Math.random, (id) => moves.get(id) ?? 1200));
  }

  /** Lines them up for the photo, or lets them play again. */
  protected toggle(): void {
    const lined = !this.lined();
    // They set off from where they stood in their row, one after the other
    if (!lined) this.scene.update((scene) => fromRows(scene, this.rows().spots, Date.now(), Math.random));
    this.lined.set(lined);
  }

  /** A tap lets the mascot do its animation (ERR-71). */
  protected tap(id: string): void {
    this.scene.update((scene) => show(scene, id));
  }
}

function matches(query: string): boolean {
  return typeof matchMedia === 'function' && matchMedia(query).matches;
}
