import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { LeagueScorer } from '@stv/api/types';
import { TEXTS } from '@stv/core/texts';

/** A table of scorers (SUH-18): rank, name with the team below, goals, assists, points. Fits into 375px. */
@Component({
  selector: 'app-scorer-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table [attr.aria-label]="label()">
      <thead>
        <tr>
          <th scope="col" class="rank">{{ t.column.rank }}</th>
          <th scope="col" class="name">{{ t.column.name }}</th>
          <th scope="col">{{ t.column.goals }}</th>
          <th scope="col">{{ t.column.assists }}</th>
          <th scope="col">{{ t.column.points }}</th>
        </tr>
      </thead>
      <tbody>
        @for (s of scorers(); track s.team + s.name) {
          <tr [class.own]="markOwn() && s.own" [attr.data-own]="s.own ? 'true' : null">
            <td data-column="rank" class="rank">{{ s.rank }}</td>
            <th scope="row" class="name">
              {{ s.name }}
              @if (markOwn()) {
                <span class="team">{{ s.team }}</span>
              }
            </th>
            <td data-column="goals">{{ s.goals }}</td>
            <td data-column="assists">{{ s.assists }}</td>
            <td data-column="points" class="points">{{ s.points }}</td>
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
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      padding: 9px 5px;
      text-align: right;
      border-bottom: 1px solid var(--border);
    }
    thead th {
      font-size: 12px;
      font-weight: 700;
      color: var(--muted);
    }
    .rank {
      width: 1%;
    }
    .name {
      text-align: left;
      overflow-wrap: anywhere;
    }
    tbody .name {
      font-weight: 600;
    }
    .team {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: var(--muted);
    }
    .points {
      font-weight: 700;
    }
    /* The own team: a bar at the start and bold, not only a colour */
    tr.own td,
    tr.own th {
      background: var(--primary-soft);
      font-weight: 700;
    }
    tr.own .team {
      color: var(--text);
    }
    tr.own td.rank {
      box-shadow: inset 4px 0 0 var(--primary);
    }
    tbody tr:last-child th,
    tbody tr:last-child td {
      border-bottom: 0;
    }
  `,
})
export class ScorerTable {
  protected readonly t = TEXTS.scorers;

  /** Name of the table for screen readers and tests. */
  readonly label = input.required<string>();
  readonly scorers = input.required<LeagueScorer[]>();
  /** The whole group: with the team of each one, the own team marked. */
  readonly markOwn = input(false);
}
