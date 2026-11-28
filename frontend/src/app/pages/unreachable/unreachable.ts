import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { safeTarget } from '../../core/auth.service';
import { TEXTS } from '../../core/texts';

/**
 * Shown when a page cannot be opened because the backend or a part of the app is not reachable (5xx, network,
 * E-171), instead of a blank page. Outside the shell and loaded eagerly: it must work when nothing else does.
 * The address bar keeps the target; «Nochmals versuchen» opens it again.
 */
@Component({
  selector: 'app-unreachable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <div class="card" data-testid="unreachable">
        <p class="eyebrow">{{ texts.appName }}</p>
        <h1>{{ texts.unreachable.title }}</h1>
        <p role="alert">{{ offline() ? texts.common.offline : texts.unreachable.server }}</p>
        <div class="actions">
          <button
            type="button"
            class="button button-primary"
            data-testid="unreachable-retry"
            [disabled]="retrying()"
            [attr.aria-busy]="retrying() ? 'true' : null"
            (click)="retry()"
          >
            {{ texts.common.retry }}
          </button>
        </div>
      </div>
    </main>
  `,
  styleUrl: '../login/login.css',
})
export class Unreachable {
  private readonly router = inject(Router);
  protected readonly texts = TEXTS;
  protected readonly offline = signal(
    typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  protected readonly retrying = signal(false);
  // eslint-disable-next-line @angular-eslint/no-input-rename -- query parameter `?ziel=` is part of the browser URL and stays German (NF-40)
  readonly target = input<string>(undefined, { alias: 'ziel' });

  /** Opens the target again; if it still fails, the router shows this page again. */
  protected async retry(): Promise<void> {
    if (this.retrying()) return;
    this.retrying.set(true);
    try {
      await this.router.navigateByUrl(safeTarget(this.target()));
    } finally {
      this.retrying.set(false);
      this.offline.set(navigator.onLine === false);
    }
  }
}
