import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TEXTS } from '../core/texts';
import type { ComparisonRow } from './comparison-rows';

/**
 * A table of the team comparison (SUH-17): one figure per row, the own team and the opponent in a column each.
 * The test ID `comparison-row-<key>` names the row, `data-side` the team of a cell.
 */
@Component({
  selector: 'app-comparison-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [attr.aria-label]="label()">
      <thead>
        <tr>
          <th scope="col" class="what">{{ what() ?? t.value }}</th>
          <th scope="col">{{ own() }}</th>
          <th scope="col">{{ opponent() }}</th>
        </tr>
      </thead>
      <tbody>
        @for (r of rows(); track r.key) {
          <tr [attr.data-testid]="'comparison-row-' + r.key">
            <th scope="row" class="what">{{ r.label }}</th>
            <td data-side="own">{{ r.own }}</td>
            <td data-side="opponent">{{ r.opponent }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    table {
      border-collapse: separate;
      border-spacing: 0;
      width: 100%;
      table-layout: fixed;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 9px 4px;
      text-align: right;
      vertical-align: top;
      border-bottom: 1px solid var(--border);
      overflow-wrap: anywhere;
    }
    thead th {
      font-size: 12px;
      font-weight: 700;
      color: var(--muted);
      vertical-align: bottom;
    }
    .what {
      width: 36%;
      text-align: left;
      padding-left: 0;
    }
    tbody .what {
      font-weight: 500;
      color: var(--muted);
      font-size: 14px;
    }
    td {
      font-weight: 600;
    }
    td:last-child,
    th:last-child {
      padding-right: 0;
    }
    tbody tr:last-child th,
    tbody tr:last-child td {
      border-bottom: 0;
    }
  `,
})
export class ComparisonTable {
  protected readonly t = TEXTS.comparison;

  /** Name of the table for screen readers and tests. */
  readonly label = input.required<string>();
  readonly own = input.required<string>();
  readonly opponent = input.required<string>();
  readonly rows = input.required<ComparisonRow[]>();
  /** Heading of the first column, «Angabe» by default. */
  readonly what = input<string | null>(null);
}
