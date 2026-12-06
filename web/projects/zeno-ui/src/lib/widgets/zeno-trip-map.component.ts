import { Component, EventEmitter, Input, OnChanges, Output, signal } from '@angular/core';
import type { ZenoNavigationEvent, ZenoWidgetBlock } from '../models/zeno.models';

type TripMapData = Extract<ZenoWidgetBlock, { type: 'trip_map' }>['data'];
type TripPin = TripMapData['pins'][number];

@Component({
  selector: 'lib-zeno-trip-map',
  standalone: true,
  template: `
    <section class="trip-map-card">
      <header class="map-header">
        <div>
          <span class="eyebrow">TRIP MAP</span>
          <h4 class="title">{{ data.title }}</h4>
        </div>
        <span class="pin-count">{{ data.pins.length }} {{ data.pins.length === 1 ? 'stop' : 'stops' }}</span>
      </header>

      <div class="svg-frame">
        <svg viewBox="0 0 720 360" class="world-svg" role="img" [attr.aria-label]="data.title">
          <!-- Graticule latitude/longitude lines -->
          <g class="graticule">
            <line x1="0" y1="90" x2="720" y2="90" />
            <line x1="0" y1="180" x2="720" y2="180" />
            <line x1="0" y1="270" x2="720" y2="270" />
            <line x1="180" y1="0" x2="180" y2="360" />
            <line x1="360" y1="0" x2="360" y2="360" />
            <line x1="540" y1="0" x2="540" y2="360" />
          </g>

          <!-- Stylized equirectangular continent silhouettes -->
          <g class="continents">
            <!-- North America -->
            <path d="M52,58 L140,42 L205,52 L238,88 L222,126 L186,154 L165,176 L142,164 L125,134 L84,116 L60,84 Z" />
            <!-- Greenland -->
            <path d="M242,24 L292,20 L306,48 L272,68 L244,50 Z" />
            <!-- South America -->
            <path d="M186,184 L228,194 L258,228 L246,274 L218,322 L198,332 L188,286 L174,230 Z" />
            <!-- Europe -->
            <path d="M332,54 L394,44 L434,62 L426,96 L388,108 L352,102 L334,82 Z" />
            <!-- Africa -->
            <path d="M334,116 L396,112 L442,146 L432,206 L402,268 L374,274 L350,222 L322,166 Z" />
            <!-- Asia -->
            <path d="M430,44 L558,42 L646,66 L642,126 L596,162 L542,172 L494,158 L448,136 L430,96 Z" />
            <!-- SE Asia / Japan islands -->
            <path d="M642,106 L658,102 L654,126 L640,122 Z" />
            <path d="M558,184 L608,192 L602,206 L552,198 Z" />
            <!-- Australia -->
            <path d="M578,226 L650,224 L668,264 L644,296 L588,290 L570,256 Z" />
            <!-- New Zealand -->
            <path d="M680,290 L694,284 L698,308 L682,312 Z" />
          </g>

          <!-- Connecting route path when multiple pins exist -->
          @if (data.pins.length > 1) {
            <polyline class="route-line" [attr.points]="routePolyline()" fill="none" />
          }

          <!-- Interactive Forest Green pins -->
          @for (pin of data.pins; track pin.label + pin.lat + pin.lng; let idx = $index) {
            <g
              class="pin-group"
              [class.active]="selectedIndex() === idx"
              [attr.transform]="'translate(' + projectX(pin.lng) + ',' + projectY(pin.lat) + ')'"
              (click)="selectPin(idx)"
              role="button"
              tabindex="0"
              (keydown.enter)="selectPin(idx)"
            >
              <circle class="pin-pulse" r="12" />
              <circle class="pin-dot" [attr.r]="selectedIndex() === idx ? 7 : 5.5" />
              <text class="pin-label" y="-11" text-anchor="middle">{{ pin.label }}</text>
            </g>
          }
        </svg>
      </div>

      <!-- Pin chips bar -->
      @if (data.pins.length > 0) {
        <div class="pin-chips">
          @for (pin of data.pins; track pin.label + idx; let idx = $index) {
            <button
              type="button"
              class="pin-chip"
              [class.active]="selectedIndex() === idx"
              (click)="selectPin(idx)"
            >
              <span class="dot"></span>
              {{ pin.label }}
            </button>
          }
        </div>
      }

      <!-- Selected pin detail panel -->
      @if (activePin(); as pin) {
        <div class="pin-detail">
          <div class="detail-top">
            <div>
              <strong>{{ pin.label }}</strong>
              <span class="country"> · {{ pin.country }}</span>
            </div>
            <span class="coords">{{ pin.lat.toFixed(2) }}°, {{ pin.lng.toFixed(2) }}°</span>
          </div>
          <p class="highlight">{{ pin.highlight }}</p>
          @if (pin.postSlug) {
            <button type="button" class="open-post-btn" (click)="openPost(pin.postSlug)">
              Open journal post →
            </button>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .trip-map-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      overflow: hidden;
    }

    .map-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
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
      font-weight: 600;
    }

    .pin-count {
      font-family: var(--font-mono);
      font-size: 0.74rem;
      color: var(--text-secondary);
      background: var(--bg-elevated);
      padding: 0.2rem 0.55rem;
      border-radius: var(--radius-pill);
    }

    .svg-frame {
      background: var(--bg-base);
      padding: 0.5rem;
    }

    .world-svg {
      width: 100%;
      height: auto;
      display: block;
    }

    .graticule line {
      stroke: var(--border-subtle);
      stroke-width: 0.6;
      stroke-dasharray: 3 4;
      opacity: 0.65;
    }

    .continents path {
      fill: var(--bg-elevated);
      stroke: var(--border-subtle);
      stroke-width: 1;
    }

    .route-line {
      stroke: #52b788;
      stroke-width: 1.4;
      stroke-dasharray: 4 4;
      opacity: 0.65;
    }

    .pin-group {
      cursor: pointer;
    }

    .pin-pulse {
      fill: rgba(82, 183, 136, 0.2);
      transition: transform 180ms ease;
    }

    .pin-group.active .pin-pulse {
      fill: rgba(82, 183, 136, 0.36);
    }

    .pin-dot {
      fill: #52b788;
      stroke: var(--bg-base);
      stroke-width: 2;
      transition: r 150ms ease;
    }

    .pin-label {
      font-family: var(--font-mono);
      font-size: 10px;
      fill: var(--text-primary);
      font-weight: 500;
      paint-order: stroke;
      stroke: var(--bg-base);
      stroke-width: 3px;
    }

    .pin-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      padding: 0.65rem 1rem 0.25rem;
    }

    .pin-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-family: var(--font-mono);
      font-size: 0.74rem;
      padding: 0.25rem 0.6rem;
      border-radius: var(--radius-pill);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      color: var(--text-secondary);
      cursor: pointer;
    }

    .pin-chip.active,
    .pin-chip:hover {
      border-color: var(--accent-bright);
      color: var(--text-primary);
      background: var(--accent-muted);
    }

    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #52b788;
    }

    .pin-detail {
      margin: 0.65rem 1rem 0.95rem;
      padding: 0.75rem 0.9rem;
      background: var(--bg-elevated);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
    }

    .detail-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 0.5rem;
      margin-bottom: 0.35rem;
    }

    .country {
      color: var(--text-secondary);
      font-size: 0.86rem;
    }

    .coords {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-secondary);
    }

    .highlight {
      margin: 0 0 0.55rem;
      font-size: 0.88rem;
      color: var(--text-secondary);
    }

    .open-post-btn {
      background: var(--accent-primary);
      color: #ecf1ee;
      border: none;
      border-radius: var(--radius-sm);
      padding: 0.35rem 0.75rem;
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
    }

    .open-post-btn:hover {
      background: var(--accent-bright);
      color: #141816;
    }
  `,
})
export class ZenoTripMapComponent implements OnChanges {
  @Input({ required: true }) data!: TripMapData;
  @Output() navigateToContent = new EventEmitter<ZenoNavigationEvent>();

  readonly selectedIndex = signal(0);

  ngOnChanges(): void {
    this.selectedIndex.set(0);
  }

  activePin(): TripPin | null {
    const pins = this.data?.pins ?? [];
    if (pins.length === 0) return null;
    const idx = Math.min(this.selectedIndex(), pins.length - 1);
    return pins[idx] ?? null;
  }

  selectPin(index: number): void {
    this.selectedIndex.set(index);
  }

  projectX(lng: number): number {
    const clamped = Math.max(-180, Math.min(180, lng));
    return ((clamped + 180) / 360) * 720;
  }

  projectY(lat: number): number {
    const clamped = Math.max(-90, Math.min(90, lat));
    return ((90 - clamped) / 180) * 360;
  }

  routePolyline(): string {
    return (this.data?.pins ?? [])
      .map((p) => `${this.projectX(p.lng).toFixed(1)},${this.projectY(p.lat).toFixed(1)}`)
      .join(' ');
  }

  openPost(slug: string): void {
    this.navigateToContent.emit({ type: 'journal', slug });
  }
}
