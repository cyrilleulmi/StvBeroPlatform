import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { PersonSummary, TestLoginMail } from '../../api/types';
import { AuthService, safeTarget } from '../../core/auth.service';
import { errorText, fieldErrorsOf } from '../../core/error-text';
import { name } from '../../core/format';
import { TEXTS } from '../../core/texts';

type Step = 'email' | 'code' | 'choose';

/**
 * Login with a code by e-mail (LGN, E-254): address, then the code from the e-mail, then, if several people share
 * the address, who signs in (LGN-07). The link in the e-mail fills in address and code (`?email=…&code=…`, LGN-05).
 * In test mode no e-mail leaves the app: the page shows the code of the recorded e-mail (LGN-11).
 */
@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule],
  template: `
    <main class="login">
      <div class="card">
        <p class="eyebrow">{{ texts.appName }}</p>
        <h1>{{ step() === 'choose' ? t.choose : t.title }}</h1>

        @if (error(); as message) {
          <p class="message-error" role="alert" data-testid="login-error">{{ message }}</p>
        }

        @switch (step()) {
          @case ('email') {
            <p>{{ t.intro }}</p>
            <form class="form" (ngSubmit)="requestCode()" novalidate>
              <div class="field">
                <label for="login-email">{{ t.email }}</label>
                <input
                  #emailInput
                  id="login-email"
                  name="email"
                  type="email"
                  inputmode="email"
                  autocomplete="email"
                  autocapitalize="none"
                  spellcheck="false"
                  maxlength="254"
                  required
                  [(ngModel)]="emailValue"
                  [attr.aria-invalid]="emailError() ? 'true' : null"
                  [attr.aria-describedby]="emailError() ? 'login-email-error' : null"
                  data-testid="login-email"
                />
                @if (emailError(); as m) {
                  <p class="field-error" id="login-email-error">{{ m }}</p>
                }
              </div>
              <div class="actions">
                <button
                  type="submit"
                  class="button button-primary"
                  [disabled]="busy()"
                  [attr.aria-busy]="busy() ? 'true' : null"
                  data-testid="login-send"
                >
                  {{ t.sendCode }}
                </button>
              </div>
            </form>
          }
          @case ('code') {
            @if (notice(); as n) {
              <p class="message-notice" role="status" data-testid="login-code-sent">{{ n }}</p>
            }
            <form class="form" (ngSubmit)="submitCode()" novalidate>
              <div class="field">
                <label for="login-code">{{ t.code }}</label>
                <input
                  #codeInput
                  id="login-code"
                  name="code"
                  class="code"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  pattern="[0-9 ]*"
                  maxlength="7"
                  required
                  [(ngModel)]="codeValue"
                  [attr.aria-invalid]="codeError() ? 'true' : null"
                  [attr.aria-describedby]="codeError() ? 'login-code-error' : 'login-no-mail'"
                  data-testid="login-code"
                />
                @if (codeError(); as m) {
                  <p class="field-error" id="login-code-error">{{ m }}</p>
                }
              </div>
              <div class="actions">
                <button
                  type="submit"
                  class="button button-primary"
                  [disabled]="busy()"
                  [attr.aria-busy]="busy() ? 'true' : null"
                  data-testid="login-submit"
                >
                  {{ t.submit }}
                </button>
              </div>
            </form>
            <p class="secondary-text" id="login-no-mail">{{ t.noMail }}</p>
            <div class="links">
              <button
                type="button"
                class="link-button"
                [disabled]="busy()"
                (click)="requestCode(true)"
                data-testid="login-new-code"
              >
                {{ t.newCode }}
              </button>
              <button type="button" class="link-button" (click)="otherEmail()" data-testid="login-other-email">
                {{ t.otherEmail }}
              </button>
            </div>
          }
          @case ('choose') {
            <p>{{ t.chooseText }}</p>
            <ul class="choices" [attr.aria-label]="t.choose">
              @for (p of choices(); track p.id) {
                <li>
                  <button
                    type="button"
                    class="button button-secondary choice"
                    [disabled]="busy()"
                    [attr.aria-busy]="busy() === p.id ? 'true' : null"
                    (click)="choose(p)"
                    [attr.data-testid]="'login-choice-' + p.id"
                  >
                    {{ name(p) }}
                  </button>
                </li>
              }
            </ul>
            <button type="button" class="link-button" (click)="otherEmail()">{{ t.otherEmail }}</button>
          }
        }

        @if (testMode) {
          <aside class="test-mode" data-testid="login-test-mode">
            <p>{{ t.testMode }}</p>
            @if (testMail(); as m) {
              <p>
                {{ t.testModeCode }}: <strong data-testid="login-test-code">{{ m.code }}</strong>
              </p>
              @if (step() === 'code') {
                <button
                  type="button"
                  class="button button-secondary button-small"
                  (click)="useTestCode(m)"
                  data-testid="login-use-test-code"
                >
                  {{ t.useCode }}
                </button>
              }
            }
            <a routerLink="/dev-login" [queryParams]="target() ? { ziel: target() } : {}">{{ t.toTestMode }}</a>
          </aside>
        }
      </div>
    </main>
  `,
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.login;
  protected readonly name = name;
  protected readonly testMode = environment.testMode;

  // eslint-disable-next-line @angular-eslint/no-input-rename -- query parameter `?ziel=` is part of the browser URL and stays German (NF-40)
  readonly target = input<string>(undefined, { alias: 'ziel' });
  /** From the link in the e-mail (LGN-05). */
  readonly email = input<string | undefined>(undefined);
  readonly code = input<string | undefined>(undefined);

  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');

  protected readonly step = signal<Step>('email');
  protected emailValue = '';
  protected codeValue = '';
  /** `true` or the ID of the person being signed in; blocks double clicks. */
  protected readonly busy = signal<boolean | string>(false);
  protected readonly error = signal<string | null>(null);
  protected readonly emailError = signal<string | null>(null);
  protected readonly codeError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly choices = signal<PersonSummary[]>([]);
  protected readonly testMail = signal<TestLoginMail | null>(null);

  ngOnInit(): void {
    const email = this.email();
    const code = this.code();
    if (email && code) {
      this.emailValue = email;
      this.codeValue = code;
      this.step.set('code');
      // The code does not stay in the address bar or the history
      void this.router.navigate([], {
        queryParams: this.target() ? { ziel: this.target() } : {},
        replaceUrl: true,
      });
      void this.submitCode();
    } else if (email) {
      this.emailValue = email;
    }
  }

  protected async requestCode(again = false): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);
    this.emailError.set(null);
    this.codeError.set(null);
    const email = this.emailValue.trim();
    if (!email) {
      this.emailError.set(this.t.emailRequired);
      this.emailInput()?.nativeElement.focus();
      return;
    }
    this.busy.set(true);
    try {
      await this.auth.requestLoginCode(email);
      this.emailValue = email;
      this.codeValue = '';
      this.notice.set(again ? this.t.newCodeSent : this.t.codeSent(email));
      this.step.set('code');
      await this.loadTestMail();
      setTimeout(() => this.codeInput()?.nativeElement.focus());
    } catch (e) {
      const fields = fieldErrorsOf(e);
      if (fields['email']) {
        this.step.set('email');
        this.emailError.set(fields['email']);
      } else {
        this.error.set(errorText(e));
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async submitCode(): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);
    this.codeError.set(null);
    if (!this.codeValue.trim()) {
      this.codeError.set(this.t.codeRequired);
      this.codeInput()?.nativeElement.focus();
      return;
    }
    this.busy.set(true);
    try {
      const result = await this.auth.loginWithCode(this.emailValue, this.codeValue);
      if (result.signedIn) {
        await this.router.navigateByUrl(safeTarget(this.target()));
      } else {
        this.choices.set(result.choices ?? []);
        this.step.set('choose');
      }
    } catch (e) {
      const fields = fieldErrorsOf(e);
      this.codeError.set(fields['code'] ?? null);
      if (!fields['code']) {
        this.error.set(errorText(e));
      }
      this.codeInput()?.nativeElement.focus();
    } finally {
      this.busy.set(false);
    }
  }

  protected async choose(person: PersonSummary): Promise<void> {
    if (this.busy()) return;
    this.error.set(null);
    this.busy.set(person.id);
    try {
      await this.auth.loginWithCode(this.emailValue, this.codeValue, person.id);
      await this.router.navigateByUrl(safeTarget(this.target()));
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected otherEmail(): void {
    this.step.set('email');
    this.codeValue = '';
    this.error.set(null);
    this.codeError.set(null);
    this.notice.set(null);
    this.testMail.set(null);
    setTimeout(() => this.emailInput()?.nativeElement.focus());
  }

  protected useTestCode(mail: TestLoginMail): void {
    this.codeValue = mail.code ?? '';
    void this.submitCode();
  }

  /** Test mode: the e-mail that was recorded instead of sent (LGN-11). */
  private async loadTestMail(): Promise<void> {
    if (!this.testMode) return;
    try {
      const mails = await firstValueFrom(
        this.http.get<TestLoginMail[]>('/api/test/login-mails', { params: { email: this.emailValue } }),
      );
      this.testMail.set(mails[0] ?? null);
    } catch {
      this.testMail.set(null);
    }
  }
}
