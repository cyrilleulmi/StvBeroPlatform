import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Person, PersonInput, TeamRole } from '../../api/types';
import { AuthService } from '../../core/auth.service';
import { errorText, fieldErrorsOf } from '../../core/error-text';
import { FEATURES } from '../../core/features';
import { name } from '../../core/format';
import { TEXTS } from '../../core/texts';
import { yearOf } from '../../core/time';
import { PersonDuplicates, birthYearError, findDuplicates } from './person-duplicates';

type Field = 'firstName' | 'lastName' | 'birthYear';

/**
 * A new person, right inside the assistant «Neues Team» (PTF-13, PTF-15): first name, last name, gender and year of
 * birth; she joins the team at once with the chosen team role. Nobody has to leave the assistant for it. If someone
 * with the same name or e-mail exists, it asks first and offers to take her instead (PTF-01, E-134).
 */
@Component({
  selector: 'app-person-quick-add',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PersonDuplicates],
  template: `
    <form class="form" (submit)="save($event)" novalidate [attr.aria-label]="t.title" data-testid="person-quick-add">
      @if (error(); as m) {
        <p class="message-error" role="alert">{{ m }}</p>
      }
      <div class="field-row">
        @for (f of names; track f.field) {
          <div class="field">
            <label [for]="'quick-' + f.field">{{ f.label }}</label>
            <input
              [id]="'quick-' + f.field"
              [name]="'quick-' + f.field"
              type="text"
              maxlength="60"
              [attr.autocomplete]="'off'"
              [value]="values()[f.field]"
              (input)="set(f.field, $any($event.target).value)"
              [attr.aria-invalid]="errors()[f.field] ? 'true' : null"
              [attr.aria-describedby]="errors()[f.field] ? 'quick-' + f.field + '-error' : null"
            />
            @if (errors()[f.field]; as m) {
              <p class="field-error" [id]="'quick-' + f.field + '-error'">{{ m }}</p>
            }
          </div>
        }
      </div>
      <div class="field-row">
        <div class="field">
          <label for="quick-gender">{{ texts.people.gender }}</label>
          <select id="quick-gender" name="quick-gender" (change)="gender.set($any($event.target).value)">
            <option value="" [selected]="gender() === ''">{{ texts.people.genderNone }}</option>
            <option value="FEMALE" [selected]="gender() === 'FEMALE'">{{ texts.people.genderFemale }}</option>
            <option value="MALE" [selected]="gender() === 'MALE'">{{ texts.people.genderMale }}</option>
          </select>
        </div>
        <div class="field">
          <label for="quick-birthYear">{{ texts.people.birthYear }}</label>
          <input
            id="quick-birthYear"
            name="quick-birthYear"
            type="number"
            inputmode="numeric"
            min="1900"
            [attr.max]="maxBirthYear()"
            [value]="values().birthYear"
            (input)="set('birthYear', $any($event.target).value)"
            [attr.aria-invalid]="errors().birthYear ? 'true' : null"
            [attr.aria-describedby]="errors().birthYear ? 'quick-birthYear-error' : null"
          />
          @if (errors().birthYear; as m) {
            <p class="field-error" id="quick-birthYear-error">{{ m }}</p>
          }
        </div>
      </div>
      @if (duplicates(); as matches) {
        <app-person-duplicates
          [matches]="matches"
          [busy]="saving()"
          (take)="addToTeam($event)"
          (createAnyway)="create(true)"
          (dismiss)="duplicates.set(null)"
        />
      }
      <button
        type="submit"
        class="button button-secondary button-small"
        data-testid="person-quick-add-save"
        [disabled]="saving()"
        [attr.aria-busy]="saving() ? 'true' : null"
      >
        {{ t.save(teamRole() === 'COACH' ? texts.membership.roleCoach : texts.membership.rolePlayer) }}
      </button>
    </form>
  `,
  styles: `
    .form {
      display: grid;
      gap: 12px;
    }
    .form > .button {
      justify-self: start;
    }
  `,
})
export class PersonQuickAdd {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.personQuickAdd;
  protected readonly names: { field: 'firstName' | 'lastName'; label: string }[] = [
    { field: 'firstName', label: TEXTS.people.firstName },
    { field: 'lastName', label: TEXTS.people.lastName },
  ];

  readonly teamId = input.required<string>();
  /** Season ID; without it the current season. */
  readonly season = input<string | undefined>(undefined);
  readonly teamRole = input<TeamRole>('PLAYER');
  /** The person is created and in the team. */
  readonly added = output<string>();

  protected readonly values = signal<Record<Field, string>>({ firstName: '', lastName: '', birthYear: '' });
  protected readonly gender = signal<'' | 'FEMALE' | 'MALE'>('');
  protected readonly errors = signal<Partial<Record<Field, string>>>({});
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  /** People who look like the new one (E-134); `null` while not asked. */
  protected readonly duplicates = signal<Person[] | null>(null);

  /** The current year of the backend clock: the latest year of birth (PTF-15). */
  protected maxBirthYear(): number {
    return yearOf(this.auth.me()?.now) ?? new Date().getFullYear();
  }

  protected set(field: Field, value: string): void {
    this.values.update((v) => ({ ...v, [field]: value }));
  }

  protected async save(domEvent: Event): Promise<void> {
    domEvent.preventDefault();
    if (this.saving()) return;
    const v = this.values();
    const year = v.birthYear.trim();
    const errors: Partial<Record<Field, string>> = {};
    if (!v.firstName.trim()) errors.firstName = TEXTS.people.required('einen Vornamen');
    if (!v.lastName.trim()) errors.lastName = TEXTS.people.required('einen Nachnamen');
    const yearError = birthYearError(year, this.maxBirthYear());
    if (yearError) errors.birthYear = yearError;
    this.errors.set(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      document.getElementById('quick-' + first)?.focus();
      return;
    }
    await this.create(!FEATURES.duplicateCheck);
  }

  private input(): PersonInput {
    const v = this.values();
    const year = v.birthYear.trim();
    return {
      firstName: v.firstName.trim(),
      lastName: v.lastName.trim(),
      gender: this.gender() || null,
      birthYear: year ? Number(year) : null,
    };
  }

  /** Creates the person and puts her into the team; without `confirmed` it asks first if she may exist (E-134). */
  protected async create(confirmed: boolean): Promise<void> {
    const input = this.input();
    this.saving.set(true);
    this.error.set(null);
    try {
      if (!confirmed) {
        const matches = await findDuplicates(this.http, input);
        if (matches.length > 0) {
          this.duplicates.set(matches);
          return;
        }
      }
      const person = await firstValueFrom(
        this.http.post<Person>('/api/persons', input, { params: { allowDuplicate: true } }),
      );
      await this.join(person);
    } catch (e) {
      const fields = fieldErrorsOf(e);
      if (Object.keys(fields).length > 0) this.errors.set(fields as Partial<Record<Field, string>>);
      else this.error.set(errorText(e));
    } finally {
      this.saving.set(false);
    }
  }

  /** «Diese nehmen»: the existing person joins the team instead of a new one (E-134). */
  protected async addToTeam(person: Person): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.join(person);
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.saving.set(false);
    }
  }

  private async join(person: Person): Promise<void> {
    const season = this.season();
    await firstValueFrom(
      this.http.post(
        `/api/teams/${this.teamId()}/members`,
        { personId: person.id, teamRole: this.teamRole() },
        { params: season ? { season } : {} },
      ),
    );
    this.values.set({ firstName: '', lastName: '', birthYear: '' });
    this.duplicates.set(null);
    this.added.emit(name(person));
    document.getElementById('quick-firstName')?.focus();
  }
}
