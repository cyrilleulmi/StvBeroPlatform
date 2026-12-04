import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Mascots } from '../../achievements/mascots';
import { AchievementsStore } from '../../achievements/store';
import type { AchievementParticipation } from '../../api/types';
import { errorText } from '../../core/error-text';
import { TEXTS } from '../../core/texts';

/**
 * `/profil/errungenschaften` (ERR-79): she switches the achievements off for herself, or on again, and sees which
 * of her teams take part (ERR-78). While the club has them switched off there is nothing to switch.
 */
@Component({
  selector: 'app-profile-achievements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="header">
      <a class="back" routerLink="/profil">{{ texts.profile.toProfile }}</a>
      <h1>{{ t.title }}</h1>
    </div>

    @if (error(); as message) {
      <p class="message-error" role="alert">{{ message }}</p>
    }
    @if (state(); as p) {
      @if (!p.club) {
        <section class="card" data-testid="participation-off">
          <p>{{ t.clubOff }}</p>
        </section>
      } @else {
        <section class="card">
          <label class="switch">
            <input type="checkbox" [checked]="p.mine" [disabled]="busy()" (change)="set($event)" data-testid="participation-switch" />
            <span>{{ t.mine }}</span>
          </label>
          <p class="secondary-text">{{ p.mine ? t.onHint : t.offHint }}</p>
          <p class="status" role="status" data-testid="participation-status">{{ status() }}</p>
        </section>

        <section class="card" aria-labelledby="participation-teams-title">
          <h2 id="participation-teams-title">{{ t.teams }}</h2>
          @if (p.teams.length === 0) {
            <p class="secondary-text">{{ texts.profile.noTeam }}</p>
          } @else {
            <ul class="teams" data-testid="participation-teams">
              @for (team of p.teams; track team.team.id) {
                <li>
                  <span>{{ team.team.name }}</span>
                  <span class="chip" [attr.data-kind]="team.enabled ? 'on' : 'off'">{{ team.enabled ? t.teamOn : t.teamOff }}</span>
                </li>
              }
            </ul>
            <p class="secondary-text">{{ p.mine && !p.takesPart ? t.noTeamOn : t.teamsHint }}</p>
          }
        </section>
      }
    }
  `,
  styles: `
    .card {
      display: grid;
      gap: 10px;
    }

    .card h2,
    .card p {
      margin: 0;
    }

    .switch {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      justify-self: start;
      font-weight: 700;
      cursor: pointer;
    }

    .switch input {
      width: 22px;
      height: 22px;
      accent-color: var(--primary);
    }

    .status {
      min-height: 1.4em;
      font-weight: 600;
    }

    .teams {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .teams li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px 12px;
    }

    .chip[data-kind='off'] {
      opacity: 0.75;
    }
  `,
  styleUrl: './subpage.css',
})
export class ProfileAchievementsPage {
  private readonly http = inject(HttpClient);
  private readonly store = inject(AchievementsStore);
  private readonly mascots = inject(Mascots);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.achievementParticipation;

  protected readonly state = signal<AchievementParticipation | null>(null);
  protected readonly busy = signal(false);
  protected readonly status = signal('');
  protected readonly error = signal<string | null>(null);

  constructor() {
    void this.run(null, () => firstValueFrom(this.http.get<AchievementParticipation>('/api/achievements/participation')));
  }

  protected set(event: Event): Promise<void> {
    const enabled = (event.target as HTMLInputElement).checked;
    return this.run(enabled ? this.t.savedOn : this.t.savedOff, () =>
      firstValueFrom(this.http.put<AchievementParticipation>('/api/achievements/participation', { enabled })),
    );
  }

  private async run(done: string | null, action: () => Promise<AchievementParticipation>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    this.status.set('');
    try {
      this.state.set(await action());
      if (done !== null) {
        // The tile, the banners and the mascots follow what she picked
        this.store.enabled.set(null);
        this.mascots.forget();
        this.status.set(done);
      }
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
