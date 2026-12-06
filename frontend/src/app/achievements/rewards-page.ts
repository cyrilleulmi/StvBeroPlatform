import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AchievementId, AchievementSettings } from '../api/types';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { LoadError } from '../core/load-error';
import { Achievement, KIND_NAMES, LIMIT_NAMES, ROLE_NAMES } from './catalogue';
import type { Shape } from './mascot-art';
import { pointsRange, rarityText } from './model';
import { Pennant } from './pennant';
import { rewardCount, rewardGroups, TeamOpponents } from './rewards';
import { Feedback } from './settings-feedback';
import { Gadget, Picture, standing, Thing } from './shelf';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/**
 * `/errungenschaften/belohnungen` (ERR-77): which achievement gives which gadget. Every achievement with its banner,
 * its gadgets, its challenge trophy as it stands on the shelf, and a sentence on how the platform evaluates it; gadgets that are not got through an achievement are
 * not here. An opponent of this season that gives a gadget has a row of its own, with its banner under the name
 * the team gave the win (ERR-35). For admins only, and no page links to it (E-245): nothing is secret here. In test
 * mode every row has a line for a comment.
 */
@Component({
  selector: 'app-achievement-rewards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadError, Pennant, Gadget, Thing, Feedback],
  templateUrl: './rewards-page.html',
  styleUrl: './rewards-page.css',
})
export class RewardsPage {
  protected readonly store = inject(AchievementsStore);
  protected readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = TEXTS.rewards;
  protected readonly settingTexts = TEXTS.settings;
  protected readonly loading = TEXTS.loading;
  protected readonly offText = TEXTS.page.off;
  protected readonly testMode = environment.testMode;
  protected readonly kindNames = KIND_NAMES;
  protected readonly limitNames = LIMIT_NAMES;
  protected readonly roleNames = ROLE_NAMES;

  protected readonly error = signal<string | null>(null);
  /** Achievements are switched off: there is nothing to show (ERR-01). */
  protected readonly off = signal(false);

  /** The opponents of every team with the names the teams gave their beating. */
  private readonly teams = signal<TeamOpponents[]>([]);

  protected readonly groups = computed(() =>
    rewardGroups(this.store.catalogue(), this.store.wardrobe()?.items ?? [], this.store.gender(), this.teams()),
  );
  protected readonly count = computed(() => rewardCount(this.groups()));

  constructor() {
    if (this.auth.isAdmin()) void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      await this.store.loadCatalogue();
      await this.store.loadWardrobe();
      const settings = await firstValueFrom(this.http.get<AchievementSettings>('/api/achievements/settings'));
      this.teams.set(settings.teams.map((t) => ({ team: t.team.name, opponents: t.opponents })));
    } catch (e) {
      if (errorStatus(e) === 404) this.off.set(true);
      else this.error.set(errorText(e));
    }
  }

  /** Scrolls to a category and puts the focus on its heading. */
  protected jump(id: string): void {
    const heading = this.host.nativeElement.querySelector<HTMLElement>(`#rewards-${id}`);
    heading?.scrollIntoView({ block: 'start' });
    heading?.focus({ preventScroll: true });
  }

  /** The pictures of the trophies, one per achievement: the same picture every time the page is drawn. */
  private readonly pictures = new Map<AchievementId, Picture>();

  /** A challenge trophy as it stands on the shelf (ERR-64). */
  protected picture(id: AchievementId, trophy: Shape[]): Picture {
    let picture = this.pictures.get(id);
    if (!picture) {
      picture = standing(trophy);
      this.pictures.set(id, picture);
    }
    return picture;
  }

  /** «+25 Punkte» for every award of it; with stars from the first star to the last. */
  protected points(a: Achievement): string {
    return pointsRange(a);
  }

  /** «Selten», with stars «Alltag bis Legendär» (E-235). */
  protected rarityText(a: Achievement): string {
    return rarityText(a);
  }

  /** The stars with their thresholds. */
  protected stars(a: Achievement): string {
    return `${a.stars.map((at, i) => `${'★'.repeat(i + 1)} ${at}`).join(' · ')} ${a.unit ?? ''}`;
  }
}
