import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AchievementNewsHost } from './achievements/news';
import { AchievementsStore } from './achievements/store';
import { AuthService } from './core/auth.service';
import { ThemeService } from './core/theme.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, AchievementNewsHost],
  // The banner of the achievements and the drawings of its mascot load once the app is idle
  template: '<router-outlet />@defer (on idle) {<app-achievement-news />}',
})
export class App {
  constructor() {
    inject(ThemeService).apply();
    const auth = inject(AuthService);
    const achievements = inject(AchievementsStore);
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
