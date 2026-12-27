import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AchievementId, AchievementSettings, GivenAward, TeamMemberAwards } from '@stv/api/types';
import { AuthService } from '@stv/core/auth.service';
import { errorStatus, errorText } from '@stv/core/error-text';
import { date } from '@stv/core/format';
import { LoadError } from '@stv/core/load-error';
import { Avatar } from '@stv/shared/avatar';
import {
  Action,
  actionHints,
  applying,
  Choice,
  choiceOf,
  choicesFor,
  earnedOf,
  feed,
  hasText,
  lately,
  removable,
  resettable,
  Sort,
  sortedBy,
  trophies,
  workingOn,
} from './by-hand';
import { Mascots } from '@stv/shared/mascots';
import { beatenName } from './model';
import { Pennant } from './pennant';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/**
 * `/errungenschaften/team` (ERR-73 to ERR-76, ERR-82 to ERR-85): the overview of a team for coaches and admins.
 * They see what the team earned lately, who holds the challenge trophies, how many awards everybody got in the
 * last four weeks, and for every member her level, her points and what she works on. By hand they give any achievement (a token like «Kampfsau», a «Fata Morgana» for
 * who did not show up, a star, a trophy), remove one, reset one, take a single award back, and excuse a week with
 * a missed deadline. So nobody comes off badly, and nobody is punished for what she could not help.
 */
@Component({
  selector: 'app-achievement-by-hand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadError, Avatar, Pennant],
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
  /** What was given or taken last by hand (ERR-86). */
  protected readonly pointsDone = signal<string | null>(null);
  /** Who can get points: the members who take part (ERR-78, ERR-79). */
  protected readonly takingPart = computed(() =>
    [...(this.members() ?? [])].filter((m) => m.takesPart).sort((a, b) => this.fullName(a.person).localeCompare(this.fullName(b.person), 'de-CH')),
  );
  /** The member who was given something last, for «Gegeben». */
  protected readonly done = signal<string | null>(null);
  /** What was tapped once and asks «Wirklich?»: an award to take back, or removing or resetting for a member. */
  protected readonly armed = signal<string | null>(null);
  /** The achievement that is picked for each member. */
  protected readonly picked = signal<Record<string, AchievementId | undefined>>({});

  /** As the backend sorts them, or who has the fewest points first: nobody should come off badly. */
  protected readonly sorted = computed(() => sortedBy(this.members() ?? [], this.sort()));

  /** What can be given in the team that is picked (by-hand.ts). */
  protected readonly choices = computed(() => choicesFor(this.store.catalogue(), this.settings(), this.teamId()));
  /** The names the team that is picked gave the beating of its opponents (ERR-35). */
  private readonly titles = computed(() => this.settings()?.teams.find((t) => t.team.id === this.teamId())?.opponents ?? []);
  /** The settings that apply in the team that is picked. */
  private readonly apply = computed(() => applying(this.store.catalogue(), this.settings(), this.teamId()));
  /** What the team earned lately, newest first (ERR-82). */
  protected readonly feed = computed(() => feed(this.store.catalogue(), this.apply(), this.members() ?? [], 12, 3, this.titles()));
  /** The challenge trophies of the team with who holds them (ERR-82). */
  protected readonly trophies = computed(() => trophies(this.store.catalogue(), this.apply(), this.members() ?? []));
  /** How many awards everybody got in the last four weeks, and who stands out (ERR-85). */
  protected readonly lately = computed(() => lately(this.store.catalogue(), this.apply(), this.members() ?? []));
  /** Every member with what she works on, what she has of each choice, and what is picked for her. */
  protected readonly cards = computed(() =>
    this.sorted().map((m) => {
      const groups = this.choices().map((group) => ({
        name: group.name,
        items: group.items.map((c) => ({ ...c, has: hasText(c, earnedOf(m, c.id)) })),
      }));
      const choice = this.choice(this.picked()[m.person.id]);
      const earned = choice ? earnedOf(m, choice.id) : [];
      return {
        m,
        groups,
        working: m.takesPart ? workingOn(this.store.catalogue(), this.apply(), m) : [],
        choice,
        hints: choice ? actionHints(choice) : null,
        canRemove: !!choice && removable(earned),
        canReset: !!choice && resettable(choice, earned),
      };
    }),
  );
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
    this.pointsDone.set(null);
    this.picked.set({});
    await this.reload();
  }

  private choice(id: AchievementId | undefined): Choice | null {
    return (id && this.choices().flatMap((g) => g.items).find((c) => c.id === id)) || null;
  }

  /** The achievement a coach picked for a member: the hints and the buttons follow it. */
  protected pick(personId: string, event: Event): void {
    const value = (event.target as HTMLSelectElement).value as AchievementId | '';
    this.picked.update((all) => ({ ...all, [personId]: value || undefined }));
    this.armed.set(null);
    this.done.set(null);
  }

  /** «Kim Bossert». */
  protected fullName(person: { firstName: string; lastName: string }): string {
    return `${person.firstName} ${person.lastName}`;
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
    // A beaten opponent by its name, not as «Gegner besiegt» (ERR-35)
    return award.subject ? beatenName(award.subject, this.titles()) : name;
  }

  protected async give(event: Event, member: TeamMemberAwards): Promise<void> {
    event.preventDefault();
    const formElement = event.target as HTMLFormElement;
    const id = member.person.id;
    const achievement = (formElement.elements.namedItem(`achievement-${id}`) as HTMLSelectElement).value;
    const note = (formElement.elements.namedItem(`note-${id}`) as HTMLInputElement).value.trim();
    const subject = this.subjectOf(formElement, id);
    if (!achievement) return;
    await this.run(async () => {
      const body = { personId: id, achievement, ...(subject ? { subject } : {}), ...(note ? { note } : {}) };
      await firstValueFrom(this.http.post<TeamMemberAwards>(`/api/achievements/by-hand/teams/${this.teamId()}`, body));
      // A token moves its trophy, also away from somebody else: everybody is read again
      await this.reload();
      formElement.reset();
      this.picked.update((all) => ({ ...all, [id]: undefined }));
      this.done.set(`give:${id}`);
    });
  }

  /** The opponent a coach wrote, for a beaten one (ERR-83). */
  private subjectOf(formElement: HTMLFormElement, personId: string): string {
    return (formElement.elements.namedItem(`subject-${personId}`) as HTMLInputElement | null)?.value.trim() ?? '';
  }

  /**
   * Removes the newest award of the achievement that is picked, or resets it (ERR-84). The first tap asks, the
   * second does it.
   */
  protected async change(action: Exclude<Action, 'give'>, member: TeamMemberAwards, button: HTMLButtonElement): Promise<void> {
    const id = member.person.id;
    const achievement = this.picked()[id];
    if (!achievement) return;
    const key = `${action}:${id}`;
    if (this.armed() !== key) {
      this.armed.set(key);
      return;
    }
    const subject = button.form ? this.subjectOf(button.form, id) : '';
    const path = `/api/achievements/by-hand/teams/${this.teamId()}/persons/${id}/achievements/${achievement}`;
    await this.run(async () => {
      if (action === 'remove') {
        await firstValueFrom(this.http.delete(path, { params: subject ? { subject } : {} }));
      } else {
        await firstValueFrom(this.http.post(`${path}/reset`, null));
      }
      await this.reload();
      this.done.set(key);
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

  /** Gives ({@code sign} 1) or takes (-1) the points in the form, to the person picked or the whole team (ERR-86). */
  protected async givePoints(formElement: HTMLFormElement, sign: 1 | -1): Promise<void> {
    const amount = formElement.elements.namedItem('amount') as HTMLInputElement;
    if (!amount.reportValidity()) return;
    const points = Number(amount.value);
    const who = (formElement.elements.namedItem('who') as HTMLSelectElement).value;
    const note = (formElement.elements.namedItem('note') as HTMLInputElement).value.trim();
    this.pointsDone.set(null);
    await this.run(async () => {
      const body = { points: sign * points, ...(who ? { personId: who } : {}), ...(note ? { note } : {}) };
      this.members.set(await firstValueFrom(this.http.post<TeamMemberAwards[]>(`/api/achievements/by-hand/teams/${this.teamId()}/points`, body)));
      amount.value = '';
      (formElement.elements.namedItem('note') as HTMLInputElement).value = '';
      this.pointsDone.set(sign > 0 ? this.t.pointsGiven(points, !who) : this.t.pointsTaken(points, !who));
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
