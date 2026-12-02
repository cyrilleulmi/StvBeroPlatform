import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { errorStatus, errorText } from '../core/error-text';
import { LoadError } from '../core/load-error';
import { Achievement, KIND_NAMES, LIMIT_NAMES, RARITY_NAMES, ROLE_NAMES } from './catalogue';
import { pointsText } from './model';
import { Pennant } from './pennant';
import { rewardCount, rewardGroups } from './rewards';
import { Feedback } from './settings-feedback';
import { Gadget } from './shelf';
import { AchievementsStore } from './store';
import { TEXTS } from './texts';

/**
 * `/errungenschaften/belohnungen` (ERR-77): which achievement gives which gadget. Every achievement with its banner,
 * its gadgets and a sentence on how the platform evaluates it; gadgets that are not got through an achievement are
 * not here. For coaches and admins: nothing is secret. In test mode every achievement has a line for a comment.
 */
@Component({
  selector: 'app-achievement-rewards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadError, Pennant, Gadget, Feedback],
  templateUrl: './rewards-page.html',
  styleUrl: './rewards-page.css',
})
export class RewardsPage {
  protected readonly store = inject(AchievementsStore);
  protected readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = TEXTS.rewards;
  protected readonly settingTexts = TEXTS.settings;
  protected readonly loading = TEXTS.loading;
  protected readonly offText = TEXTS.page.off;
  protected readonly testMode = environment.testMode;
  protected readonly kindNames = KIND_NAMES;
  protected readonly limitNames = LIMIT_NAMES;
  protected readonly rarityNames = RARITY_NAMES;
  protected readonly roleNames = ROLE_NAMES;

  protected readonly error = signal<string | null>(null);
  /** Achievements are switched off: there is nothing to show (ERR-01). */
  protected readonly off = signal(false);

  protected readonly groups = computed(() =>
    rewardGroups(this.store.catalogue(), this.store.wardrobe()?.items ?? [], this.store.gender()),
  );
  protected readonly count = computed(() => rewardCount(this.groups()));

  constructor() {
    if (this.auth.canManage()) void this.load();
  }

  protected async load(): Promise<void> {
    this.error.set(null);
    try {
      await this.store.loadCatalogue();
      await this.store.loadWardrobe();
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

  /** «+25 Punkte» for every award of it. */
  protected points(a: Achievement): string {
    return pointsText(a.points);
  }

  /** The stars with their thresholds. */
  protected stars(a: Achievement): string {
    return `${a.stars.map((at, i) => `${'★'.repeat(i + 1)} ${at}`).join(' · ')} ${a.unit ?? ''}`;
  }
}
