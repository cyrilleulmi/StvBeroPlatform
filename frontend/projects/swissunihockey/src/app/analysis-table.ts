import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TEXTS } from '@stv/core/texts';
import type { AnalysisRow } from './analysis-rows';

/**
 * A table of the team analysis (SUH-17): one figure per row, the analysed team in a column and, with the comparison
 * on, the own team in a second one. The test ID `analysis-row-<key>` names the row, `data-side` the team of a cell
 * (`team`, `own`).
 */
@Component({
  selector: 'app-analysis-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [attr.aria-label]="label()" [attr.data-columns]="own() ? 2 : 1">
      <thead>
        <tr>
          <th scope="col" class="what">{{ what() ?? t.value }}</th>
          <th scope="col">{{ team() }}</th>
          @if (own(); as ownName) {
            <th scope="col">{{ ownName }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (r of rows(); track r.key) {
          <tr [attr.data-testid]="'analysis-row-' + r.key">
            <th scope="row" class="what">{{ r.label }}</th>
            <td data-side="team">{{ r.team }}</td>
            @if (own()) {
              <td data-side="own">{{ r.own }}</td>
            }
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
    /* One team only: the figure has the room of two columns */
    table[data-columns='1'] .what {
      width: 50%;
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
export class AnalysisTable {
  protected readonly t = TEXTS.analysis;

  /** Name of the table for screen readers and tests. */
  readonly label = input.required<string>();
  /** The analysed team. */
  readonly team = input.required<string>();
  /** The own team, or `null` without the comparison. */
  readonly own = input<string | null>(null);
  readonly rows = input.required<AnalysisRow[]>();
  /** Heading of the first column, «Angabe» by default. */
  readonly what = input<string | null>(null);
}
