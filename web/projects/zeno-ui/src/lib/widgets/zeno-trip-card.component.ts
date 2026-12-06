import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { ZenoNavigationEvent, ZenoWidgetBlock } from '../models/zeno.models';

type TripCardData = Extract<ZenoWidgetBlock, { type: 'trip_card' }>['data'];

@Component({
  selector: 'lib-zeno-trip-card',
  standalone: true,
  template: `
    <article class="trip-card" (click)="openTrip()" role="button" tabindex="0" (keydown.enter)="openTrip()">
      @if (data.coverImageUrl) {
        <div class="cover-wrap">
          <img [src]="data.coverImageUrl" [alt]="data.title" loading="lazy" />
        </div>
      } @else {
        <div class="cover-fallback" aria-hidden="true">
          <span>{{ data.location }}</span>
        </div>
      }

      <div class="trip-body">
        <div class="meta-row">
          <span class="location-badge">● {{ data.location }}</span>
          <span class="dates">{{ data.dates }}</span>
        </div>
        <h4 class="title">{{ data.title }}</h4>
        <p class="excerpt">{{ data.excerpt }}</p>
        <span class="read-more">Read journal entry →</span>
      </div>
    </article>
  `,
  styles: `
    .trip-card {
      display: grid;
      grid-template-columns: 120px 1fr;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      overflow: hidden;
      cursor: pointer;
      transition: border-color 160ms ease, transform 160ms ease;
    }

    .trip-card:hover {
      border-color: var(--accent-bright);
      transform: translateY(-1px);
    }

    @media (max-width: 520px) {
      .trip-card {
        grid-template-columns: 1fr;
      }
      .cover-wrap,
      .cover-fallback {
        height: 140px;
      }
    }

    .cover-wrap {
      background: var(--bg-elevated);
      min-height: 120px;
    }

    .cover-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cover-fallback {
      background: linear-gradient(145deg, var(--accent-primary), var(--bg-elevated));
      display: flex;
      align-items: flex-end;
      padding: 0.75rem;
      min-height: 120px;
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: #ecf1ee;
    }

    .trip-body {
      padding: 0.9rem 1.05rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .location-badge {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--accent-bright);
    }

    .dates {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-secondary);
    }

    .title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
      letter-spacing: -0.015em;
      color: var(--text-primary);
    }

    .excerpt {
      margin: 0;
      font-family: var(--font-serif);
      font-size: 0.94rem;
      line-height: 1.5;
      color: var(--text-secondary);
    }

    .read-more {
      margin-top: 0.25rem;
      font-size: 0.8rem;
      font-weight: 500;
      color: var(--accent-bright);
    }
  `,
})
export class ZenoTripCardComponent {
  @Input({ required: true }) data!: TripCardData;
  @Output() navigateToContent = new EventEmitter<ZenoNavigationEvent>();

  openTrip(): void {
    if (this.data?.slug) {
      this.navigateToContent.emit({ type: 'journal', slug: this.data.slug });
    }
  }
}
