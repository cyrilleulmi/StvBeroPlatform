import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Person, PersonInput } from '../../api/types';
import { name } from '../../core/format';
import { TEXTS } from '../../core/texts';

/** People who look like the one being entered: same first and last name, or same e-mail (PTF-01, E-134). */
export function findDuplicates(http: HttpClient, input: PersonInput): Promise<Person[]> {
  const params: Record<string, string> = { firstName: input.firstName, lastName: input.lastName };
  if (input.email) params['email'] = input.email;
  return firstValueFrom(http.get<Person[]>('/api/persons/duplicates', { params }));
}

/**
 * The year of birth as typed: empty is fine, otherwise four digits from 1900 up to the current year (PTF-15).
 * `currentYear` comes from the backend clock (`now` of `GET /api/me`).
 */
export function birthYearError(year: string, currentYear: number): string | null {
  if (!year) return null;
  if (!/^\d{4}$/.test(year) || Number(year) < 1900) return TEXTS.people.birthYearInvalid;
  if (Number(year) > currentYear) return TEXTS.people.birthYearFuture(currentYear);
  return null;
}

/**
 * «Gibt es diese Person schon?» before a new person is created (PTF-01, E-134): the people who look like her, each
 * with a button to take her instead, and «Trotzdem neu erfassen» for someone else of the same name or e-mail.
 */
@Component({
  selector: 'app-person-duplicates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="duplicates" role="alert" aria-labelledby="person-duplicates-title" data-testid="person-duplicates">
      <h2 id="person-duplicates-title">{{ t.title }}</h2>
      <p>{{ t.text }}</p>
      <ul>
        @for (p of matches(); track p.id) {
          <li [attr.data-testid]="'person-duplicate-' + p.id">
            <span>{{ describe(p) }}</span>
            <button
              type="button"
              class="button button-secondary button-small"
              [attr.aria-label]="useLabel()(name(p))"
              [disabled]="busy()"
              (click)="take.emit(p)"
            >
              {{ useText() }}
            </button>
          </li>
        }
      </ul>
      <div class="buttons">
        <button
          type="button"
          class="button button-primary button-small"
          data-testid="person-duplicates-create"
          [disabled]="busy()"
          [attr.aria-busy]="busy() ? 'true' : null"
          (click)="createAnyway.emit()"
        >
          {{ t.createAnyway }}
        </button>
        <button type="button" class="button button-secondary button-small" [disabled]="busy()" (click)="dismiss.emit()">
          {{ texts.common.cancel }}
        </button>
      </div>
    </section>
  `,
  styles: `
    .duplicates {
      display: grid;
      gap: 10px;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius-card);
    }
    h2,
    p {
      margin: 0;
    }
    h2 {
      font-size: 1rem;
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li,
    .buttons {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
    }
  `,
})
export class PersonDuplicates {
  protected readonly texts = TEXTS;
  protected readonly t = TEXTS.personDuplicates;
  protected readonly name = name;
  readonly matches = input.required<Person[]>();
  readonly busy = input(false);
  /** Text of the button per match, e.g. «Diese nehmen». */
  readonly useText = input<string>(TEXTS.personDuplicates.take);
  readonly useLabel = input<(person: string) => string>(TEXTS.personDuplicates.takeLabel);
  readonly take = output<Person>();
  readonly createAnyway = output<void>();
  readonly dismiss = output<void>();

  protected describe(p: Person): string {
    return [name(p), p.birthYear ? TEXTS.personDuplicates.born(p.birthYear) : null, p.email]
      .filter((part) => !!part)
      .join(' · ');
  }
}
