import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AchievementsStore } from './store';
import { Toast } from './toast';

/** How long a banner stays, in milliseconds. */
const STAY = 6000;

/**
 * Says in the frame of the app that something was earned (ERR-51): one banner at the upper edge, on top of
 * nothing that is needed. It leaves on its own and the next one follows; a tap opens «Meine Errungenschaften».
 */
@Component({
  selector: 'app-achievement-news',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Toast],
  template: `
    @for (news of showing(); track news.id) {
      <app-achievement-toast
        [news]="news"
        [more]="store.queue().length - 1"
        [level]="store.mine()?.series?.level ?? null"
        [look]="store.look()"
        (opened)="open()"
        (closed)="next()"
      />
    }
  `,
})
export class AchievementNewsHost {
  protected readonly store = inject(AchievementsStore);
  private readonly router = inject(Router);
  protected readonly showing = computed(() => this.store.queue().slice(0, 1));
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Every banner leaves on its own
    effect((onCleanup) => {
      const first = this.showing()[0];
      if (!first) return;
      this.timer = setTimeout(() => void this.store.shown(first), STAY);
      onCleanup(() => clearTimeout(this.timer));
    });
  }

  protected next(): void {
    const first = this.showing()[0];
    if (first) void this.store.shown(first);
  }

  protected open(): void {
    this.next();
    void this.router.navigate(['/errungenschaften']);
  }
}
