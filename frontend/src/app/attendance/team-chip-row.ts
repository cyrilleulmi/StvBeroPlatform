import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from '../core/icon';
import { TEXTS } from '../core/texts';
import type { TeamOption } from './team-chips';

let next = 0;

/**
 * The team chips of the event list and the calendar view (E-111, E-187): one chip per team in a row, a real checkbox
 * each, with a tick when on. The last team that is on cannot be switched off (`locked`). The parent puts the chips
 * into its row `.chip-row` (styles.css) and writes the choice into the URL (`team-chips.ts`).
 */
@Component({
  selector: 'app-team-chip-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { role: 'group', '[attr.aria-label]': 'label' },
  template: `
    @for (t of options(); track t.id) {
      <label class="toggle-chip">
        <input
          type="checkbox"
          [name]="name()"
          [value]="t.id"
          [attr.data-testid]="testIdPrefix() + t.id"
          [checked]="selected().includes(t.id)"
          [disabled]="locked() === t.id"
          [attr.aria-describedby]="locked() === t.id ? hintId : null"
          (change)="toggled.emit({ id: t.id, on: $any($event.target).checked })"
        />
        <span class="bubble"><app-icon class="tick" name="check" [size]="14" />{{ t.name }}</span>
      </label>
    }
    <span [id]="hintId" class="visually-hidden">{{ lastTeam }}</span>
  `,
  // The chips are entries of the parent's row, next to its other chips
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class TeamChipRow {
  protected readonly label = TEXTS.events.teams;
  protected readonly lastTeam = TEXTS.events.lastTeam;
  protected readonly hintId = `team-chips-last-${next++}`;

  readonly options = input.required<readonly TeamOption[]>();
  /** IDs of the teams that are on. */
  readonly selected = input.required<readonly string[]>();
  /** The team that cannot be switched off, see `lockedTeam`. */
  readonly locked = input<string | null>(null);
  /** `name` of the checkboxes. */
  readonly name = input.required<string>();
  /** The test ID of a chip is this prefix and the team ID: `team-chip-<id>`, `calendar-team-<id>`. */
  readonly testIdPrefix = input.required<string>();

  readonly toggled = output<{ id: string; on: boolean }>();
}
