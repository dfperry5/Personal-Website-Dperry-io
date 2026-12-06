import { Component, Input, OnChanges, signal } from '@angular/core';
import type { ZenoWidgetBlock } from '../models/zeno.models';

type CareerTimelineData = Extract<ZenoWidgetBlock, { type: 'career_timeline' }>['data'];

@Component({
  selector: 'lib-zeno-career-timeline',
  standalone: true,
  template: `
    <section class="timeline-card">
      <header class="card-header">
        <span class="eyebrow">CAREER TIMELINE</span>
        <h4 class="title">{{ data.title }}</h4>
      </header>

      <ol class="timeline">
        @for (item of data.items; track item.period + item.role + idx; let idx = $index) {
          <li class="milestone">
            <span class="node" aria-hidden="true"></span>
            <div class="milestone-body">
              <button
                type="button"
                class="milestone-toggle"
                (click)="toggleItem(idx)"
                [attr.aria-expanded]="isExpanded(idx)"
              >
                <div class="milestone-head">
                  <span class="period">{{ item.period }}</span>
                  <h5 class="role">{{ item.role }}</h5>
                  <span class="org">{{ item.organization }}</span>
                </div>
                @if (item.highlights.length > 0) {
                  <span class="chevron">{{ isExpanded(idx) ? '−' : '+' }}</span>
                }
              </button>

              @if (isExpanded(idx) && item.highlights.length > 0) {
                <ul class="highlights">
                  @for (point of item.highlights; track point) {
                    <li>{{ point }}</li>
                  }
                </ul>
              }
            </div>
          </li>
        }
      </ol>
    </section>
  `,
  styles: `
    .timeline-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 0.95rem 1.1rem;
    }

    .card-header {
      margin-bottom: 0.9rem;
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

    .timeline {
      list-style: none;
      margin: 0;
      padding: 0 0 0 0.5rem;
      border-left: 2px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .milestone {
      position: relative;
      padding-left: 1rem;
    }

    .node {
      position: absolute;
      left: -0.46rem;
      top: 0.35rem;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: #52b788;
      box-shadow: 0 0 0 3px var(--bg-surface);
    }

    .milestone-body {
      background: var(--bg-base);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      padding: 0.65rem 0.85rem;
    }

    .milestone-toggle {
      width: 100%;
      background: transparent;
      border: none;
      padding: 0;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
      text-align: left;
      cursor: pointer;
    }

    .period {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--accent-bright);
      display: block;
    }

    .role {
      margin: 0.15rem 0 0.1rem;
      font-size: 0.94rem;
      font-weight: 600;
      color: var(--text-primary);
    }

    .org {
      font-size: 0.82rem;
      color: var(--text-secondary);
    }

    .chevron {
      font-family: var(--font-mono);
      font-size: 1rem;
      color: var(--text-secondary);
      padding: 0 0.25rem;
    }

    .highlights {
      margin: 0.65rem 0 0;
      padding-left: 1.15rem;
      border-top: 1px solid var(--border-subtle);
      padding-top: 0.55rem;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      font-size: 0.85rem;
      color: var(--text-secondary);
    }
  `,
})
export class ZenoCareerTimelineComponent implements OnChanges {
  @Input({ required: true }) data!: CareerTimelineData;

  private readonly expandedSet = signal<Set<number>>(new Set([0]));

  ngOnChanges(): void {
    // Expand the most recent role by default
    this.expandedSet.set(new Set([0]));
  }

  isExpanded(index: number): boolean {
    return this.expandedSet().has(index);
  }

  toggleItem(index: number): void {
    this.expandedSet.update((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }
}
