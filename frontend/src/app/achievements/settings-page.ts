import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import type { AchievementSetting, AchievementSettings, Audience, OpponentTitle } from '../api/types';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { LoadError } from '../core/load-error';
import {
  Achievement,
  AUDIENCE_NAMES,
  CATEGORIES,
  KIND_HINTS,
  KIND_NAMES,
  LIMIT_NAMES,
  Look,
  looks,
  SCOPE_NAMES,
} from './catalogue';
import { Mascot } from './mascot';
import { gadgetSummary } from './gadgets';
import { ITEMS, levelGadgets } from './mascot-items';
import { pointsRange, rarityText, shown } from './model';
import { Pennant } from './pennant';
import { inFull } from './rewards';
import { Glyph } from './parts';
import { LEVELS, weeksTo } from './series';
import { Feedback } from './settings-feedback';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/** What is being set: a team, or the club for a kind of team. */
type Target = { kind: 'team'; id: string } | { kind: 'club'; audience: Audience };

/**
 * `/errungenschaften/einstellungen` (ERR-01 to ERR-04, ERR-35): the levels of the series and every achievement
 * with how to get it. Coaches switch the achievements of a team on or off, pick its looks and names, mark it as a
 * junior team and name the beaten opponents; admins do the same for what belongs to the club, and switch
 * achievements on or off as a whole. Every change is saved at once.
 */
@Component({
  selector: 'app-achievement-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Glyph, Mascot, LoadError, Feedback, Pennant],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.css',
})
export class SettingsPage {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AchievementsStore);
  protected readonly auth = inject(AuthService);
  protected readonly t = TEXTS.settings;
  protected readonly gadgetTexts = TEXTS.gadgets;
  protected readonly byHandTexts = TEXTS.byHand;
  protected readonly rewardTexts = TEXTS.rewards;
  protected readonly gadgetCount = Object.keys(ITEMS).length;
  protected readonly testMode = environment.testMode;
  protected readonly kindNames = KIND_NAMES;
  protected readonly kindHints = KIND_HINTS;
  protected readonly kinds = Object.keys(KIND_NAMES) as (keyof typeof KIND_NAMES)[];
  protected readonly limitNames = LIMIT_NAMES;
  protected readonly scopeNames = SCOPE_NAMES;
  protected readonly audienceNames = AUDIENCE_NAMES;
  protected readonly audiences: Audience[] = ['ACTIVE', 'JUNIOR'];
  protected readonly levels = LEVELS.map((level, n) => ({
    n,
    weeks: weeksTo(n),
    title: level.title,
    gadgets: levelGadgets(n).join(', '),
  }));

  protected readonly settings = signal<AchievementSettings | null>(null);
  protected readonly error = signal<string | null>(null);
  /** Coaches and admins only (RR-07). */
  protected readonly forbidden = signal(false);
  protected readonly target = signal<Target | null>(null);
  /** What failed to save, shown above the list. */
  protected readonly failed = signal<string | null>(null);
  /** The list of the levels is open. */
  protected readonly levelsOpen = signal(false);
  /** The achievement saved last, for «Gespeichert». */
  protected readonly saved = signal<string | null>(null);

  protected readonly admin = computed(() => this.auth.me()?.admin === true);
  protected readonly team = computed(() => {
    const target = this.target();
    return target?.kind === 'team' ? (this.settings()?.teams.find((t) => t.team.id === target.id) ?? null) : null;
  });
  /** JUNIOR decides the default look. */
  protected readonly audience = computed<Audience>(() => {
    const target = this.target();
    if (target?.kind === 'club') return target.audience;
    return this.team()?.junior ? 'JUNIOR' : 'ACTIVE';
  });
  /** For whom the look and the name are picked. */
  protected readonly who = computed(() => this.team()?.team.name ?? this.audienceNames[this.audience()]);

  private readonly current = computed<AchievementSetting[]>(() => {
    const target = this.target();
    if (target?.kind === 'club') {
      return this.settings()?.club.find((c) => c.audience === target.audience)?.settings ?? [];
    }
    return this.team()?.settings ?? [];
  });

  /** The achievements of what is being set, by category. */
  protected readonly groups = computed(() => {
    const scope = this.target()?.kind === 'club' ? 'CLUB' : 'TEAM';
    const current = this.current();
    const items = this.store
      .catalogue()
      .filter((a) => a.scope === scope)
      .flatMap((a) => {
        const setting = current.find((s) => s.achievement === a.id);
        // The banner as it hangs once it is earned in full, in the look and under the name picked here
        return setting
          ? [{ a, setting, look: looks(a)[setting.look] ?? looks(a)[0], banner: shown(a, setting, inFull(a), this.store.gender()) }]
          : [];
      });
    return CATEGORIES.map((category) => ({
      category,
      items: items.filter((item) => item.a.category === category.id),
    })).filter((group) => group.items.length > 0);
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      await this.store.loadCatalogue();
      const settings = await firstValueFrom(this.http.get<AchievementSettings>('/api/achievements/settings'));
      this.settings.set(settings);
      if (!this.target()) {
        const own = this.auth.me()?.memberships.find((m) => m.teamRole === 'COACH')?.team.id;
        const first = settings.teams.find((t) => t.team.id === own) ?? settings.teams[0];
        this.target.set(first ? { kind: 'team', id: first.team.id } : { kind: 'club', audience: 'ACTIVE' });
      }
    } catch (e) {
      if (errorStatus(e) === 403) this.forbidden.set(true);
      else this.error.set(errorText(e));
    }
  }

  protected levelsToggled(event: Event): void {
    this.levelsOpen.set((event.target as HTMLDetailsElement).open);
  }

  protected isTeam(id: string): boolean {
    const target = this.target();
    return target?.kind === 'team' && target.id === id;
  }

  protected isClub(audience: Audience): boolean {
    const target = this.target();
    return target?.kind === 'club' && target.audience === audience;
  }

  protected looksOf(a: Achievement): Look[] {
    return looks(a);
  }

  protected lookLabel(a: Achievement, index: number): string {
    if (index === 0) return this.t.lookActive;
    return index === looks(a).length - 1 ? this.t.lookJunior : this.t.lookOther;
  }

  /** The stars with their thresholds. */
  protected stars(a: Achievement): string {
    return `${a.stars.map((at, i) => `${'★'.repeat(i + 1)} ${at}`).join(' · ')} ${a.unit ?? ''}`;
  }

  /** «+25 Punkte» for every award of it; with stars from the first star to the last. */
  protected points(a: Achievement): string {
    return pointsRange(a);
  }

  /** «Selten», with stars «Alltag bis Legendär» (E-235). */
  protected rarityText(a: Achievement): string {
    return rarityText(a);
  }

  /** The names of the gadgets of the mascot it gives (ERR-61). */
  protected gadget(a: Achievement): string {
    return gadgetSummary(a);
  }

  protected canEdit(): boolean {
    return this.target()?.kind === 'team' || this.admin();
  }

  protected async enable(event: Event): Promise<void> {
    const enabled = (event.target as HTMLInputElement).checked;
    await this.run(null, () => firstValueFrom(this.http.put('/api/achievements/settings/enabled', { enabled })));
    this.store.enabled.set(null);
  }

  /** The whole team takes part in the achievements or not (ERR-78). */
  protected async teamEnabled(event: Event): Promise<void> {
    const team = this.team();
    if (!team) return;
    const enabled = (event.target as HTMLInputElement).checked;
    await this.run(null, () =>
      firstValueFrom(this.http.put(`/api/achievements/settings/teams/${team.team.id}/enabled`, { enabled })),
    );
    // Her own tile and banners follow if it is her team
    this.store.enabled.set(null);
  }

  protected async junior(event: Event): Promise<void> {
    const team = this.team();
    if (!team) return;
    const junior = (event.target as HTMLInputElement).checked;
    await this.run(null, () =>
      firstValueFrom(this.http.put(`/api/achievements/settings/teams/${team.team.id}/junior`, { junior })),
    );
  }

  protected pick(setting: AchievementSetting, look: number): Promise<void> {
    return this.save(setting, { look });
  }

  protected toggle(setting: AchievementSetting): Promise<void> {
    return this.save(setting, { enabled: !setting.enabled });
  }

  protected rename(setting: AchievementSetting, event: Event): Promise<void> {
    const name = (event.target as HTMLInputElement).value.trim();
    if (name === (setting.name ?? '')) return Promise.resolve();
    return this.save(setting, { name });
  }

  protected async retitle(opponent: OpponentTitle, event: Event): Promise<void> {
    const team = this.team();
    const title = (event.target as HTMLInputElement).value.trim();
    if (!team || title === (opponent.title ?? '')) return;
    await this.run(`opponent:${opponent.opponent}`, () =>
      firstValueFrom(
        this.http.put(`/api/achievements/settings/teams/${team.team.id}/opponents`, {
          opponent: opponent.opponent,
          title,
        }),
      ),
    );
  }

  private save(setting: AchievementSetting, change: Partial<AchievementSetting>): Promise<void> {
    const target = this.target();
    if (!target) return Promise.resolve();
    const owner = target.kind === 'team' ? `teams/${target.id}` : `club/${target.audience}`;
    const { enabled, look, name } = { ...setting, ...change };
    return this.run(setting.achievement, () =>
      firstValueFrom(
        this.http.put(`/api/achievements/settings/${owner}/achievements/${setting.achievement}`, { enabled, look, name }),
      ),
    );
  }

  /** Saves, reads everything again (a junior team changes many defaults at once) and says so. */
  private async run(what: string | null, action: () => Promise<unknown>): Promise<void> {
    this.failed.set(null);
    try {
      await action();
      this.saved.set(what);
    } catch (e) {
      this.failed.set(errorText(e));
    }
    await this.load();
  }
}
