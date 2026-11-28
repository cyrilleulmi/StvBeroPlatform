import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  untracked,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Person, PersonDetail, PersonInput, Season } from '../../api/types';
import { AuthService } from '../../core/auth.service';
import { ConfirmDialog } from '../../core/confirm-dialog';
import { fieldErrorsOf, errorStatus, errorText } from '../../core/error-text';
import { FEATURES } from '../../core/features';
import { teamRoleText, name } from '../../core/format';
import { FeedbackService } from '../../core/feedback.service';
import { SavedFlash, SavedLabel } from '../../core/saved-label';
import { TEXTS } from '../../core/texts';
import { yearOf } from '../../core/time';
import { PersonDuplicates, birthYearError, findDuplicates } from './person-duplicates';

type Field = 'firstName' | 'lastName' | 'email';

/**
 * Create a person (`/verwaltung/personen/neu`) or edit one (`/verwaltung/personen/:personId`). Creating someone with
 * the name or e-mail of an existing person asks first (PTF-01, E-134); admins delete a person entered by mistake
 * who is in no team (PTF-18).
 */
@Component({
  selector: 'app-person-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, PersonDuplicates, ConfirmDialog, SavedLabel],
  template: `
    <div class="header">
      <a class="back" routerLink="/verwaltung/personen">{{ texts.people.all }}</a>
      <h1>{{ personId() ? texts.people.edit : texts.people.create }}</h1>
    </div>
    @if (!auth.canManage()) {
      <p class="message-error" role="alert">{{ texts.common.noPermission }}</p>
    } @else {
      @if (success(); as message) {
        <p class="message-success" role="status">{{ message }}</p>
      }
      @if (error(); as message) {
        <p class="message-error" role="alert">{{ message }}</p>
      }
      @if (loading()) {
        <p class="empty" aria-busy="true">{{ texts.common.loading }}</p>
      } @else if (!notFound()) {
        <form class="card form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="field-row">
            @for (f of nameFields; track f.field) {
              <div class="field">
                <label [for]="'person-' + f.field">{{ f.label }}</label>
                <input
                  [id]="'person-' + f.field"
                  type="text"
                  [formControlName]="f.field"
                  [autocomplete]="f.autocomplete"
                  maxlength="60"
                  [attr.aria-invalid]="fieldErrors()[f.field] ? 'true' : null"
                  [attr.aria-describedby]="
                    fieldErrors()[f.field] ? 'person-' + f.field + '-error' : null
                  "
                />
                @if (fieldErrors()[f.field]; as m) {
                  <p class="field-error" [id]="'person-' + f.field + '-error'">{{ m }}</p>
                }
              </div>
            }
          </div>
          <div class="field">
            <label for="person-email">{{ texts.people.email }}</label>
            <input
              id="person-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              [attr.aria-invalid]="fieldErrors()['email'] ? 'true' : null"
              [attr.aria-describedby]="fieldErrors()['email'] ? 'person-email-error' : null"
            />
            @if (fieldErrors()['email']; as m) {
              <p class="field-error" id="person-email-error">{{ m }}</p>
            }
          </div>
          <!-- PTF-15: optional, to sort and filter people when they are put into a team -->
          <div class="field-row">
            <div class="field">
              <label for="person-gender">{{ texts.people.gender }}</label>
              <select id="person-gender" formControlName="gender">
                <option value="">{{ texts.people.genderNone }}</option>
                <option value="FEMALE">{{ texts.people.genderFemale }}</option>
                <option value="MALE">{{ texts.people.genderMale }}</option>
              </select>
            </div>
            <div class="field">
              <label for="person-birthYear">{{ texts.people.birthYear }}</label>
              <input
                id="person-birthYear"
                type="number"
                inputmode="numeric"
                min="1900"
                [attr.max]="maxBirthYear()"
                formControlName="birthYear"
                [attr.aria-invalid]="fieldErrors()['birthYear'] ? 'true' : null"
                [attr.aria-describedby]="fieldErrors()['birthYear'] ? 'person-birthYear-error' : null"
              />
              @if (fieldErrors()['birthYear']; as m) {
                <p class="field-error" id="person-birthYear-error">{{ m }}</p>
              }
            </div>
          </div>
          <!-- Only admins grant or remove the admin flag (RR-04, E-69) -->
          @if (auth.isAdmin()) {
            <label class="checkbox">
              <input type="checkbox" formControlName="admin" />
              <span>{{ texts.people.adminPermission }}</span>
            </label>
          }
          @if (duplicates(); as matches) {
            <app-person-duplicates
              [matches]="matches"
              [busy]="saving()"
              [useText]="texts.people.toExisting"
              [useLabel]="texts.people.toExistingLabel"
              (take)="openExisting($event)"
              (createAnyway)="create(true)"
              (dismiss)="duplicates.set(null)"
            />
          }
          <button
            type="submit"
            class="button button-primary"
            [disabled]="saving()"
            [attr.aria-busy]="saving() ? 'true' : null"
          >
            <app-saved-label [label]="texts.people.save" [saved]="savedFlash.shown()" />
          </button>
        </form>
        @if (canDelete()) {
          <button
            type="button"
            class="button button-secondary delete"
            data-testid="person-delete"
            [disabled]="saving()"
            (click)="askDelete()"
          >
            {{ texts.people.delete }}
          </button>
          <app-confirm-dialog testId="person-delete-dialog" />
        }

        @if (detail(); as d) {
          <section class="card" aria-labelledby="person-memberships">
            <h2 id="person-memberships" class="section-title">
              {{ texts.people.memberships }}
            </h2>
            @if (d.memberships.length === 0) {
              <p class="empty">{{ texts.people.noMemberships }}</p>
            } @else {
              <ul class="list" [attr.aria-label]="texts.people.memberships">
                @for (z of d.memberships; track z.team.id + z.seasonId) {
                  <li class="row">
                    <a
                      class="row-title"
                      [routerLink]="['/verwaltung/teams', z.team.id]"
                      [queryParams]="{ saison: z.seasonId }"
                      >{{ z.team.name }}</a
                    >
                    <span class="chip" [attr.data-kind]="z.teamRole === 'COACH' ? 'coach' : null">{{
                      teamRole(z.teamRole)
                    }}</span>
                    <span class="secondary-text">{{ seasonName(z.seasonId) }}</span>
                  </li>
                }
              </ul>
            }
          </section>
        }
      }
    }
  `,
  styleUrl: '../page.css',
  styles: `
    form .button,
    .delete {
      justify-self: start;
    }
  `,
})
export class PersonForm {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);
  protected readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;
  /** The button reads «Gespeichert» for a moment (E-175). */
  protected readonly savedFlash = new SavedFlash();
  protected readonly teamRole = teamRoleText;

  /** Route `/verwaltung/personen/:personId`; missing for «neu». */
  readonly personId = input<string | undefined>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(60)]],
    lastName: ['', [Validators.required, Validators.maxLength(60)]],
    email: ['', [Validators.email]],
    gender: ['' as '' | 'FEMALE' | 'MALE'],
    birthYear: [''],
    admin: [false],
  });

  protected readonly nameFields: { field: Field; label: string; autocomplete: string }[] = [
    { field: 'firstName', label: TEXTS.people.firstName, autocomplete: 'given-name' },
    { field: 'lastName', label: TEXTS.people.lastName, autocomplete: 'family-name' },
  ];

  protected readonly detail = signal<PersonDetail | null>(null);
  private readonly seasons = signal<Season[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  /** People who look like the new one (E-134); `null` while not asked. */
  protected readonly duplicates = signal<Person[] | null>(null);
  private readonly confirmDialog = viewChild(ConfirmDialog);

  /** The current year of the backend clock: the latest year of birth (PTF-15). */
  protected maxBirthYear(): number {
    return yearOf(this.auth.me()?.now) ?? new Date().getFullYear();
  }

  /** Deleting is for admins (RR-08), and only for someone in no team (PTF-18; the backend checks the rest). */
  protected canDelete(): boolean {
    const d = this.detail();
    return this.auth.isAdmin() && !!d && d.memberships.length === 0 && d.id !== this.auth.me()?.id;
  }

  constructor() {
    effect(() => {
      const id = this.personId();
      if (this.auth.canManage()) {
        untracked(() => void this.load(id));
      }
    });
  }

  protected seasonName(id: string): string {
    return this.seasons().find((s) => s.id === id)?.name ?? '';
  }

  private async load(id: string | undefined): Promise<void> {
    this.success.set(this.feedback.take());
    this.error.set(null);
    this.fieldErrors.set({});
    this.notFound.set(false);
    if (!id) {
      this.detail.set(null);
      this.form.reset();
      return;
    }
    this.loading.set(true);
    try {
      const [person, seasons] = await Promise.all([
        firstValueFrom(this.http.get<PersonDetail>(`/api/persons/${id}`)),
        firstValueFrom(this.http.get<Season[]>('/api/seasons')),
      ]);
      this.seasons.set(seasons);
      this.detail.set(person);
      this.form.setValue({
        firstName: person.firstName,
        lastName: person.lastName,
        email: person.email ?? '',
        gender: person.gender ?? '',
        birthYear: person.birthYear ? String(person.birthYear) : '',
        admin: person.admin,
      });
    } catch (e) {
      if (errorStatus(e) === 404) {
        this.notFound.set(true);
        this.error.set(TEXTS.people.notFound);
      } else {
        this.error.set(errorText(e));
      }
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.success.set(null);
    this.error.set(null);
    const f = this.form.getRawValue();
    const error: Record<string, string> = {};
    if (!f.firstName.trim()) error['firstName'] = TEXTS.people.required('einen Vornamen');
    if (!f.lastName.trim()) error['lastName'] = TEXTS.people.required('einen Nachnamen');
    if (this.form.controls.email.invalid)
      error['email'] = 'Bitte eine gültige E-Mail-Adresse eingeben.';
    const year = String(f.birthYear ?? '').trim();
    const yearError = birthYearError(year, this.maxBirthYear());
    if (yearError) error['birthYear'] = yearError;
    this.fieldErrors.set(error);
    const first = Object.keys(error)[0];
    if (first) {
      document.getElementById(`person-${first}`)?.focus();
      return;
    }

    const id = this.personId();
    if (!id) {
      await this.create(!FEATURES.duplicateCheck);
      return;
    }
    const input = this.input();
    this.saving.set(true);
    try {
      await firstValueFrom(this.http.put<Person>(`/api/persons/${id}`, input));
      this.success.set(TEXTS.people.saved);
      await this.load(id);
      this.success.set(TEXTS.people.saved);
      this.savedFlash.show();
      if (id === this.auth.me()?.id) {
        await this.auth.load();
      }
    } catch (e) {
      this.fieldErrors.set(fieldErrorsOf(e));
      this.error.set(errorText(e));
    } finally {
      this.saving.set(false);
    }
  }

  private input(): PersonInput {
    const f = this.form.getRawValue();
    const year = String(f.birthYear ?? '').trim();
    return {
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      email: f.email.trim() || null,
      gender: f.gender || null,
      birthYear: year ? Number(year) : null,
      // Coaches do not send the flag: the backend keeps it as it is (RR-04, E-69).
      ...(this.auth.isAdmin() ? { admin: f.admin } : {}),
    };
  }

  /** Creates the person; without `confirmed` it first asks whether she exists already (E-134). */
  protected async create(confirmed: boolean): Promise<void> {
    const input = this.input();
    this.saving.set(true);
    try {
      if (!confirmed) {
        const matches = await findDuplicates(this.http, input);
        if (matches.length > 0) {
          this.duplicates.set(matches);
          return;
        }
      }
      const created = await firstValueFrom(
        this.http.post<Person>('/api/persons', input, { params: { allowDuplicate: true } }),
      );
      this.feedback.set(TEXTS.people.created(name(created)));
      await this.router.navigate(['/verwaltung/personen', created.id]);
    } catch (e) {
      this.fieldErrors.set(fieldErrorsOf(e));
      this.error.set(errorText(e));
    } finally {
      this.saving.set(false);
    }
  }

  /** «Zu dieser Person»: the existing person instead of a new one. */
  protected async openExisting(person: Person): Promise<void> {
    this.duplicates.set(null);
    await this.router.navigate(['/verwaltung/personen', person.id]);
  }

  protected askDelete(): void {
    const d = this.detail();
    if (!d) return;
    this.confirmDialog()?.ask({
      title: TEXTS.people.deleteTitle(name(d)),
      text: TEXTS.people.deleteText(name(d)),
      confirm: TEXTS.people.deleteConfirm,
      destructive: true,
      action: async () => {
        try {
          await firstValueFrom(this.http.delete(`/api/persons/${d.id}`));
          this.feedback.set(TEXTS.people.deleted(name(d)));
          await this.router.navigate(['/verwaltung/personen']);
        } catch (e) {
          this.error.set(errorText(e));
        }
      },
    });
  }
}
