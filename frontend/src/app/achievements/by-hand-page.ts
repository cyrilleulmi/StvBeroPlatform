import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AchievementId, AchievementSettings, GivenAward, TeamMemberAwards } from '../api/types';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { date } from '../core/format';
import { LoadError } from '../core/load-error';
import { Avatar } from './avatar';
import { Achievement, CATEGORIES, form, looks } from './catalogue';
import { Mascots } from './mascots';
import { pointsText } from './model';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

type Sort = 'name' | 'points';

/** An achievement a coach can give, under the name the team sees it by. */
interface Choice {
  id: AchievementId;
  name: string;
  points: string;
}

/**
 * `/errungenschaften/von-hand` (ERR-73 to ERR-76): what coaches and admins do with achievements by hand. For every
 * member of a team they see her level, her points and what she got last, give her an achievement (a token like
 * «Kampfsau», a «Fata Morgana» for who did not show up), take an award back, and excuse a week with a missed
 * deadline. So nobody comes off badly, and nobody is punished for what she could not help.
 */
@Component({
  selector: 'app-achievement-by-hand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadError, Avatar],
  template: `
    <header class="head">
      <a class="back" routerLink="/errungenschaften/einstellungen">{{ t.back }}</a>
      <h1>{{ t.title }}</h1>
      <p class="secondary-text">{{ t.intro }}</p>
    </header>

    @if (!auth.canManage()) {
      <p class="message-error" role="alert">{{ t.onlyCoaches }}</p>
    } @else {
      @if (error(); as message) {
        <app-load-error [message]="message" (retry)="load()" />
      }
      @if (off()) {
        <section class="card" data-testid="achievements-off">
          <p>{{ offText }}</p>
        </section>
      }
      @if (settings(); as all) {
        <div class="choice" role="radiogroup" [attr.aria-label]="t.team">
          @for (team of all.teams; track team.team.id) {
            <button
              type="button"
              role="radio"
              class="pick"
              [attr.aria-checked]="teamId() === team.team.id"
              (click)="pickTeam(team.team.id)"
              [attr.data-testid]="'byhand-team-' + team.team.id"
            >
              {{ team.team.name }}
            </button>
          }
        </div>
        <div class="choice" role="radiogroup" [attr.aria-label]="t.sort">
          <span class="label" aria-hidden="true">{{ t.sort }}</span>
          @for (s of sorts; track s) {
            <button
              type="button"
              role="radio"
              class="pick"
              [attr.aria-checked]="sort() === s"
              (click)="sort.set(s)"
              [attr.data-testid]="'byhand-sort-' + s"
            >
              {{ t.sorts[s] }}
            </button>
          }
        </div>
        @if (failed(); as message) {
          <p class="message-error" role="alert" data-testid="byhand-error">{{ message }}</p>
        }
        @if (members() === null && !error()) {
          <p class="empty" aria-busy="true">{{ loading }}</p>
        }

        @for (m of sorted(); track m.person.id) {
          @let id = m.person.id;
          <section class="card member" [attr.aria-labelledby]="'byhand-name-' + id" [attr.data-testid]="'byhand-member-' + id">
            <div class="who">
              <app-achievement-avatar [personId]="id" [size]="52" />
              <div class="facts">
                <h2 [id]="'byhand-name-' + id">{{ m.person.firstName }} {{ m.person.lastName }}</h2>
                <p class="chips">
                  <span class="chip">{{ t.level(m.level) }}</span>
                  <span class="chip" [attr.data-testid]="'byhand-points-' + id">{{ t.points(m.points) }}</span>
                  <span class="chip" [attr.data-testid]="'byhand-awards-' + id">{{ t.awards(m.awards) }}</span>
                </p>
                <p class="secondary-text">{{ m.lastEarnedAt ? t.last(day(m.lastEarnedAt)) : t.nothingYet }}</p>
              </div>
            </div>

            <form class="give" (submit)="give($event, m)">
              <div class="field">
                <label [attr.for]="'byhand-achievement-' + id">{{ t.give }}</label>
                <select
                  [id]="'byhand-achievement-' + id"
                  [attr.name]="'achievement-' + id"
                  required
                  [attr.data-testid]="'byhand-achievement-' + id"
                >
                  <option value="">{{ t.choose }}</option>
                  @for (group of choices(); track group.name) {
                    <optgroup [label]="group.name">
                      @for (c of group.items; track c.id) {
                        <option [value]="c.id">{{ c.name }} ({{ c.points }})</option>
                      }
                    </optgroup>
                  }
                </select>
              </div>
              <div class="field">
                <label [attr.for]="'byhand-note-' + id">{{ t.note }}</label>
                <input
                  type="text"
                  maxlength="200"
                  [id]="'byhand-note-' + id"
                  [attr.name]="'note-' + id"
                  [attr.data-testid]="'byhand-note-' + id"
                />
              </div>
              <button type="submit" class="button button-primary button-small" [disabled]="busy()" [attr.data-testid]="'byhand-give-' + id">
                {{ t.giveButton }}
              </button>
              @if (done() === id) {
                <span class="saved" role="status">{{ t.given }}</span>
              }
            </form>

            @if (m.miss; as miss) {
              <p class="miss">
                <span>{{ t.missed(day(miss.week), miss.levelBefore, m.level) }}</span>
                <button
                  type="button"
                  class="button button-secondary button-small"
                  [disabled]="busy()"
                  (click)="excuse(m)"
                  [attr.data-testid]="'byhand-excuse-' + id"
                >
                  {{ t.excuse }}
                </button>
              </p>
            }

            @if (m.recent.length > 0) {
              <details>
                <summary [attr.data-testid]="'byhand-recent-' + id">{{ t.recent(m.recent.length) }}</summary>
                <ul class="recent">
                  @for (award of m.recent; track award.id) {
                    <li [attr.data-testid]="'byhand-award-' + award.id">
                      <span class="what">
                        <strong>{{ nameOf(award) }}</strong>
                        <span class="secondary-text">{{ day(award.earnedAt) }}</span>
                        @if (award.byHand) {
                          <span class="chip hand">{{ t.byHand }}</span>
                        }
                        @if (award.note) {
                          <span class="secondary-text">«{{ award.note }}»</span>
                        }
                      </span>
                      @if (award.revocable) {
                        <button
                          type="button"
                          class="button button-secondary button-small"
                          [disabled]="busy()"
                          (click)="revoke(award)"
                          [attr.data-testid]="'byhand-revoke-' + award.id"
                        >
                          {{ armed() === award.id ? t.revokeSure : t.revoke }}
                        </button>
                      } @else {
                        <span class="secondary-text">{{ t.counted }}</span>
                      }
                    </li>
                  }
                </ul>
              </details>
            }
          </section>
        }
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--section-gap);
    }
    h1,
    h2,
    p {
      margin: 0;
    }
    .head,
    .card {
      display: grid;
      gap: 10px;
    }
    .back {
      justify-self: start;
      color: var(--primary);
      font-weight: 600;
    }
    .choice {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .label {
      font-weight: 600;
      margin-right: 4px;
    }
    .pick {
      all: unset;
      cursor: pointer;
      box-sizing: border-box;
      min-height: 40px;
      display: inline-flex;
      align-items: center;
      padding: 4px 13px;
      border-radius: 999px;
      border: 1.5px solid var(--control-border);
      font: 600 14px/1.2 var(--font);
    }
    .pick[aria-checked='true'] {
      border-color: var(--primary);
      background: var(--primary-soft);
      color: var(--primary);
    }
    .pick:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: 2px;
    }
    .who {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 12px;
      align-items: center;
    }
    .facts {
      display: grid;
      gap: 4px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .give {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
      align-items: end;
    }
    .give .field {
      margin: 0;
    }
    .give button {
      justify-self: start;
    }
    @media (min-width: 720px) {
      .give {
        grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) auto auto;
      }
    }
    .saved {
      color: var(--muted);
      font-weight: 600;
    }
    .miss {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      padding: 8px 10px;
      border-radius: var(--radius-control);
      background: var(--coral-soft);
    }
    summary {
      cursor: pointer;
      min-height: 40px;
      display: flex;
      align-items: center;
      color: var(--primary);
      font-weight: 600;
    }
    .recent {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
    }
    .recent li {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 6px 12px;
      padding: 8px 0;
      border-top: 1.5px solid var(--border);
    }
    .what {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 8px;
      min-width: 0;
    }
  `,
})
export class ByHandPage {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AchievementsStore);
  private readonly mascots = inject(Mascots);
  protected readonly auth = inject(AuthService);
  protected readonly t = TEXTS.byHand;
  protected readonly loading = TEXTS.loading;
  protected readonly offText = TEXTS.page.off;
  protected readonly sorts: Sort[] = ['name', 'points'];

  protected readonly settings = signal<AchievementSettings | null>(null);
  protected readonly teamId = signal<string | null>(null);
  /** The members of the team that is picked; `null` while they load. */
  protected readonly members = signal<TeamMemberAwards[] | null>(null);
  protected readonly sort = signal<Sort>('name');
  protected readonly error = signal<string | null>(null);
  protected readonly off = signal(false);
  /** What failed to give, to take back or to excuse. */
  protected readonly failed = signal<string | null>(null);
  protected readonly busy = signal(false);
  /** The member who was given something last, for «Gegeben». */
  protected readonly done = signal<string | null>(null);
  /** The award whose «Zurücknehmen» was tapped once: the second tap takes it back. */
  protected readonly armed = signal<string | null>(null);

  /** As the backend sorts them, or who has the fewest points first: nobody should come off badly. */
  protected readonly sorted = computed(() => {
    const members = this.members() ?? [];
    return this.sort() === 'points' ? [...members].sort((a, b) => a.points - b.points) : members;
  });

  /**
   * What can be given in the team that is picked: what is earned once or again and again and is switched on, under
   * the name the team picked, by category; what the team hands out itself comes first.
   */
  protected readonly choices = computed(() => {
    const team = this.settings()?.teams.find((t) => t.team.id === this.teamId());
    if (!team) return [];
    const audience = team.junior ? 'JUNIOR' : 'ACTIVE';
    const club = this.settings()?.club.find((c) => c.audience === audience)?.settings ?? [];
    const items = this.store.catalogue().flatMap((a) => {
      const setting = (a.scope === 'TEAM' ? team.settings : club).find((s) => s.achievement === a.id);
      return setting?.enabled && givable(a) ? [{ a, choice: this.choice(a, setting.look, setting.name) }] : [];
    });
    const order = [...CATEGORIES].sort((a, b) => Number(b.id === 'tokens') - Number(a.id === 'tokens'));
    return order
      .map((category) => ({ name: category.name, items: items.filter((i) => i.a.category === category.id).map((i) => i.choice) }))
      .filter((group) => group.items.length > 0);
  });

  constructor() {
    if (this.auth.canManage()) void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      await this.store.loadCatalogue();
      const settings = await firstValueFrom(this.http.get<AchievementSettings>('/api/achievements/settings'));
      this.settings.set(settings);
      if (!settings.enabled) {
        this.off.set(true);
        return;
      }
      this.mascots.refresh();
      const own = this.auth.me()?.memberships.find((m) => m.teamRole === 'COACH')?.team.id;
      const first = settings.teams.find((t) => t.team.id === own) ?? settings.teams[0];
      if (first) await this.pickTeam(first.team.id);
    } catch (e) {
      this.error.set(errorText(e));
    }
  }

  protected async pickTeam(id: string): Promise<void> {
    this.teamId.set(id);
    this.members.set(null);
    this.done.set(null);
    await this.reload();
  }

  /** The day of a date or of a time stamp, as «23.11.2026». */
  protected day(iso: string): string {
    return date(iso.slice(0, 10));
  }

  /** The name of an award as the team sees it. */
  protected nameOf(award: GivenAward): string {
    const a = this.store.catalogue().find((c) => c.id === award.achievement);
    if (!a) return award.achievement;
    const team = this.settings()?.teams.find((t) => t.team.id === this.teamId());
    const setting = team?.settings.find((s) => s.achievement === a.id);
    const name = this.choice(a, setting?.look ?? 0, setting?.name).name;
    return award.subject ? `${name}: ${award.subject}` : name;
  }

  protected async give(event: Event, member: TeamMemberAwards): Promise<void> {
    event.preventDefault();
    const formElement = event.target as HTMLFormElement;
    const id = member.person.id;
    const achievement = (formElement.elements.namedItem(`achievement-${id}`) as HTMLSelectElement).value;
    const note = (formElement.elements.namedItem(`note-${id}`) as HTMLInputElement).value.trim();
    if (!achievement) return;
    await this.run(async () => {
      const body = { personId: id, achievement, ...(note ? { note } : {}) };
      const updated = await firstValueFrom(this.http.post<TeamMemberAwards>(`/api/achievements/by-hand/teams/${this.teamId()}`, body));
      this.members.update((list) => (list ?? []).map((m) => (m.person.id === id ? updated : m)));
      formElement.reset();
      this.done.set(id);
    });
  }

  /** The first tap asks, the second takes the award back. */
  protected async revoke(award: GivenAward): Promise<void> {
    if (this.armed() !== award.id) {
      this.armed.set(award.id);
      return;
    }
    await this.run(async () => {
      await firstValueFrom(this.http.delete(`/api/achievements/by-hand/awards/${award.id}`));
      await this.reload();
    });
  }

  protected async excuse(member: TeamMemberAwards): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.post(`/api/achievements/by-hand/persons/${member.person.id}/excuse`, null));
      await this.reload();
    });
  }

  private choice(a: Achievement, look: number, own: string | undefined | null): Choice {
    const name = own || (looks(a)[look] ?? looks(a)[0]).name;
    return { id: a.id, name: form(name, null), points: pointsText(a.points) };
  }

  private async reload(): Promise<void> {
    const team = this.teamId();
    if (!team) return;
    try {
      this.members.set(await firstValueFrom(this.http.get<TeamMemberAwards[]>(`/api/achievements/by-hand/teams/${team}`)));
    } catch (e) {
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
      this.members.set([]);
    }
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(null);
    this.done.set(null);
    try {
      await action();
      this.armed.set(null);
    } catch (e) {
      this.failed.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}

/** What can be given by hand: earned once or again and again; a beaten opponent needs a match (ERR-73). */
export function givable(a: Achievement): boolean {
  return (a.kind === 'ONCE' || a.kind === 'REPEAT') && a.id !== 'BEATEN';
}
