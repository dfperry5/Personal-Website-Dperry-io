import { Component, Input, OnChanges, signal } from '@angular/core';
import type { ZenoWidgetBlock } from '../models/zeno.models';

type PhotoCarouselData = Extract<ZenoWidgetBlock, { type: 'photo_carousel' }>['data'];

@Component({
  selector: 'lib-zeno-photo-carousel',
  standalone: true,
  template: `
    <section class="carousel-card">
      <header class="carousel-header">
        <div>
          <span class="eyebrow">GALLERY</span>
          <h4 class="title">{{ data.title }}</h4>
        </div>
        @if (data.photos.length > 0) {
          <span class="counter">{{ currentIndex() + 1 }} / {{ data.photos.length }}</span>
        }
      </header>

      @if (currentPhoto(); as photo) {
        <div class="stage">
          <img
            [src]="photo.url"
            [alt]="photo.caption"
            class="stage-img"
            loading="lazy"
            (click)="lightboxOpen.set(true)"
          />

          @if (data.photos.length > 1) {
            <button type="button" class="nav-btn prev" (click)="prev()" aria-label="Previous photo">‹</button>
            <button type="button" class="nav-btn next" (click)="next()" aria-label="Next photo">›</button>
          }

          <button type="button" class="expand-btn" (click)="lightboxOpen.set(true)" aria-label="Open full-screen lightbox">
            ⤢ Lightbox
          </button>
        </div>

        <footer class="caption-bar">
          <p class="caption">{{ photo.caption }}</p>
          @if (photo.location) {
            <span class="location">{{ photo.location }}</span>
          }
        </footer>

        @if (data.photos.length > 1) {
          <div class="dots">
            @for (item of data.photos; track item.url + idx; let idx = $index) {
              <button
                type="button"
                class="dot"
                [class.active]="currentIndex() === idx"
                (click)="currentIndex.set(idx)"
                [attr.aria-label]="'Go to photo ' + (idx + 1)"
              ></button>
            }
          </div>
        }
      }
    </section>

    @if (lightboxOpen() && currentPhoto(); as photo) {
      <div class="lightbox-backdrop" (click)="lightboxOpen.set(false)" role="dialog" aria-modal="true">
        <div class="lightbox-inner" (click)="$event.stopPropagation()">
          <button type="button" class="lb-close" (click)="lightboxOpen.set(false)" aria-label="Close lightbox">×</button>
          <img [src]="photo.url" [alt]="photo.caption" class="lb-img" />
          <div class="lb-footer">
            <span>{{ photo.caption }}</span>
            @if (photo.location) {
              <span class="location">{{ photo.location }}</span>
            }
          </div>
          @if (data.photos.length > 1) {
            <div class="lb-nav">
              <button type="button" (click)="prev()">← Prev</button>
              <button type="button" (click)="next()">Next →</button>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .carousel-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      overflow: hidden;
    }

    .carousel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.8rem 1rem 0.6rem;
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
      margin: 0.1rem 0 0;
      font-size: 0.96rem;
    }

    .counter {
      font-family: var(--font-mono);
      font-size: 0.74rem;
      color: var(--text-secondary);
    }

    .stage {
      position: relative;
      background: var(--bg-base);
      aspect-ratio: 16 / 10;
      overflow: hidden;
    }

    .stage-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      cursor: zoom-in;
    }

    .nav-btn {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid var(--border-subtle);
      background: rgba(20, 24, 22, 0.78);
      color: #ecf1ee;
      font-size: 1.3rem;
      line-height: 1;
      cursor: pointer;
    }

    .nav-btn.prev {
      left: 0.65rem;
    }

    .nav-btn.next {
      right: 0.65rem;
    }

    .expand-btn {
      position: absolute;
      bottom: 0.65rem;
      right: 0.65rem;
      font-family: var(--font-mono);
      font-size: 0.72rem;
      padding: 0.25rem 0.55rem;
      border-radius: var(--radius-sm);
      border: 1px solid rgba(236, 241, 238, 0.2);
      background: rgba(20, 24, 22, 0.78);
      color: #ecf1ee;
      cursor: pointer;
    }

    .caption-bar {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 0.75rem;
      padding: 0.7rem 1rem 0.5rem;
    }

    .caption {
      margin: 0;
      font-size: 0.86rem;
      color: var(--text-primary);
    }

    .location {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--accent-bright);
      white-space: nowrap;
    }

    .dots {
      display: flex;
      justify-content: center;
      gap: 0.4rem;
      padding: 0 1rem 0.8rem;
    }

    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      border: none;
      padding: 0;
      background: var(--border-subtle);
      cursor: pointer;
    }

    .dot.active {
      background: var(--accent-bright);
      transform: scale(1.2);
    }

    .lightbox-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2000;
      background: rgba(10, 14, 12, 0.9);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
    }

    .lightbox-inner {
      position: relative;
      max-width: min(92vw, 960px);
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .lb-close {
      align-self: flex-end;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(27, 33, 30, 0.9);
      color: #ecf1ee;
      font-size: 1.25rem;
      cursor: pointer;
    }

    .lb-img {
      max-width: 100%;
      max-height: 72vh;
      object-fit: contain;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
    }

    .lb-footer {
      display: flex;
      justify-content: space-between;
      color: #ecf1ee;
      font-size: 0.9rem;
    }

    .lb-nav {
      display: flex;
      justify-content: center;
      gap: 0.75rem;
    }

    .lb-nav button {
      background: var(--bg-elevated);
      border: 1px solid var(--border-subtle);
      color: var(--text-primary);
      padding: 0.35rem 0.85rem;
      border-radius: var(--radius-sm);
      cursor: pointer;
    }
  `,
})
export class ZenoPhotoCarouselComponent implements OnChanges {
  @Input({ required: true }) data!: PhotoCarouselData;

  readonly currentIndex = signal(0);
  readonly lightboxOpen = signal(false);

  ngOnChanges(): void {
    this.currentIndex.set(0);
    this.lightboxOpen.set(false);
  }

  currentPhoto() {
    const photos = this.data?.photos ?? [];
    if (photos.length === 0) return null;
    return photos[this.currentIndex() % photos.length] ?? null;
  }

  next(): void {
    const len = this.data?.photos?.length ?? 0;
    if (len > 1) {
      this.currentIndex.update((i) => (i + 1) % len);
    }
  }

  prev(): void {
    const len = this.data?.photos?.length ?? 0;
    if (len > 1) {
      this.currentIndex.update((i) => (i - 1 + len) % len);
    }
  }
}
