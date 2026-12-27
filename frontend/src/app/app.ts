import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { ThemeService } from './core/theme.service';
import { AchievementsPort } from './shared/achievements-port';
import { SlotOutlet } from './shared/slot';
import { NEWS_HOST } from './shared/slots';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SlotOutlet],
  // The banner of the achievements and the drawings of its mascot load once the app is idle
  template: '<router-outlet />@defer (on idle) {<ng-container [appSlot]="news" [appSlotInputs]="{}" />}',
})
export class App {
  protected readonly news = NEWS_HOST;

  constructor() {
    inject(ThemeService).apply();
    const auth = inject(AuthService);
    const achievements = inject(AchievementsPort);
    // For whoever is logged in: what was earned since is told at the edge of the screen (ERR-51)
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => {
        const me = auth.me();
        if (!me) return;
        achievements.forPerson(me.id);
        achievements.pageChanged();
      });
  }
}
