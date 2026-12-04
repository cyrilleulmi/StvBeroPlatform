import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AchievementSettings, GivenAward, TeamMemberAwards } from '../api/types';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { date } from '../core/format';
import { LoadError } from '../core/load-error';
import { Avatar } from './avatar';
import { choiceOf, choicesFor, Sort, sortedBy } from './by-hand';
import { Mascots } from './mascots';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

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
  templateUrl: './by-hand-page.html',
  styleUrl: './by-hand-page.css',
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
  protected readonly sorted = computed(() => sortedBy(this.members() ?? [], this.sort()));

  /** What can be given in the team that is picked (by-hand.ts). */
  protected readonly choices = computed(() => choicesFor(this.store.catalogue(), this.settings(), this.teamId()));
  /** The team that is picked takes no part (ERR-78): nothing can be given in it. */
  protected readonly teamOff = computed(() => this.settings()?.teams.find((t) => t.team.id === this.teamId())?.enabled === false);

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
    const name = choiceOf(a, setting?.look ?? 0, setting?.name).name;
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
