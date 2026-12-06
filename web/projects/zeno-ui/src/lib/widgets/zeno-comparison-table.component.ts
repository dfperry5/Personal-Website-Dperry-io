import { Component, Input } from '@angular/core';
import type { ZenoWidgetBlock } from '../models/zeno.models';

type ComparisonTableData = Extract<ZenoWidgetBlock, { type: 'comparison_table' }>['data'];

@Component({
  selector: 'lib-zeno-comparison-table',
  standalone: true,
  template: `
    <section class="table-card">
      <header class="card-header">
        <span class="eyebrow">COMPARISON</span>
        <h4 class="title">{{ data.title }}</h4>
      </header>

      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              @for (col of data.columns; track col + $index) {
                <th scope="col">{{ col }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of data.rows; track $index) {
              <tr>
                @for (cell of row; track $index; let isFirst = $first) {
                  <td [class.lead]="isFirst">{{ cell }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .table-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      overflow: hidden;
    }

    .card-header {
      padding: 0.85rem 1rem 0.65rem;
      border-bottom: 1px solid var(--border-subtle);
    }

    .eyebrow {
      font-family: var(--font-mono);
      font-size: 0.68rem;
      letter-spacing: 0.08em;
      color: var(--accent-bright);
      display: block;
    }

    .title {
      margin: 0.15rem 0 0;
      font-size: 0.98rem;
    }

    .table-scroll {
      width: 100%;
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.85rem;
    }

    th {
      text-align: left;
      font-family: var(--font-mono);
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text-secondary);
      background: var(--bg-elevated);
      padding: 0.6rem 0.85rem;
      border-bottom: 1px solid var(--border-subtle);
      white-space: nowrap;
    }

    td {
      padding: 0.6rem 0.85rem;
      border-bottom: 1px solid var(--border-subtle);
      color: var(--text-secondary);
      vertical-align: top;
    }

    td.lead {
      font-weight: 600;
      color: var(--text-primary);
    }

    tbody tr:last-child td {
      border-bottom: none;
    }

    tbody tr:hover td {
      background: var(--accent-muted);
    }
  `,
})
export class ZenoComparisonTableComponent {
  @Input({ required: true }) data!: ComparisonTableData;
}
