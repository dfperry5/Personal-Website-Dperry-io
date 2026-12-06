import { Component, Input, OnChanges, computed, signal } from '@angular/core';
import type { ZenoWidgetBlock } from '../models/zeno.models';

type SkillsChartData = Extract<ZenoWidgetBlock, { type: 'skills_chart' }>['data'];

@Component({
  selector: 'lib-zeno-skills-chart',
  standalone: true,
  template: `
    <section class="skills-card">
      <header class="card-header">
        <div>
          <span class="eyebrow">SKILLS</span>
          <h4 class="title">{{ data.title }}</h4>
        </div>
        <span class="metric-label">{{ data.metricLabel }}</span>
      </header>

      @if (categories().length > 1) {
        <div class="filters">
          <button
            type="button"
            class="filter-chip"
            [class.active]="selectedCategory() === 'All'"
            (click)="selectedCategory.set('All')"
          >
            All
          </button>
          @for (cat of categories(); track cat) {
            <button
              type="button"
              class="filter-chip"
              [class.active]="selectedCategory() === cat"
              (click)="selectedCategory.set(cat)"
            >
              {{ cat }}
            </button>
          }
        </div>
      }

      <div class="bars">
        @for (bar of visibleBars(); track bar.label) {
          <div class="bar-row">
            <div class="bar-meta">
              <span class="bar-label">{{ bar.label }}</span>
              <span class="bar-value">{{ clamp(bar.value) }}%</span>
            </div>
            <div class="track" role="progressbar" [attr.aria-valuenow]="clamp(bar.value)" aria-valuemin="0" aria-valuemax="100">
              <div class="fill" [style.width.%]="clamp(bar.value)"></div>
            </div>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .skills-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 0.95rem 1.1rem;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 0.75rem;
      margin-bottom: 0.8rem;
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

    .metric-label {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-secondary);
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-bottom: 0.85rem;
    }

    .filter-chip {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      padding: 0.2rem 0.55rem;
      border-radius: var(--radius-pill);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      color: var(--text-secondary);
      cursor: pointer;
    }

    .filter-chip.active {
      background: var(--accent-muted);
      border-color: var(--accent-bright);
      color: var(--accent-bright);
    }

    .bars {
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
    }

    .bar-meta {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      margin-bottom: 0.28rem;
    }

    .bar-label {
      font-weight: 500;
      color: var(--text-primary);
    }

    .bar-value {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      color: var(--accent-bright);
    }

    .track {
      height: 8px;
      border-radius: var(--radius-pill);
      background: var(--bg-base);
      border: 1px solid var(--border-subtle);
      overflow: hidden;
    }

    .fill {
      height: 100%;
      border-radius: var(--radius-pill);
      background: linear-gradient(90deg, var(--accent-primary), var(--accent-bright));
      animation: growBar 500ms cubic-bezier(0.2, 0.8, 0.2, 1);
      transform-origin: left;
    }

    @keyframes growBar {
      from {
        transform: scaleX(0);
      }
      to {
        transform: scaleX(1);
      }
    }
  `,
})
export class ZenoSkillsChartComponent implements OnChanges {
  @Input({ required: true }) data!: SkillsChartData;

  private readonly barsSignal = signal<SkillsChartData['bars']>([]);
  readonly selectedCategory = signal<string>('All');

  readonly categories = computed(() => {
    const set = new Set<string>();
    for (const bar of this.barsSignal()) {
      if (bar.category) {
        set.add(bar.category);
      }
    }
    return Array.from(set);
  });

  readonly visibleBars = computed(() => {
    const cat = this.selectedCategory();
    const bars = this.barsSignal();
    return cat === 'All' ? bars : bars.filter((b) => b.category === cat);
  });

  ngOnChanges(): void {
    this.barsSignal.set(this.data?.bars ?? []);
    this.selectedCategory.set('All');
  }

  clamp(value: number): number {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
}
