import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GalleryPhoto, JournalPostItem, MarkdownService } from 'zeno-ui';
import { ContentService } from '../services/content.service';

@Component({
  selector: 'app-journal-detail',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-container narrow">
      <a routerLink="/journal" class="back-link">← All Journal Entries</a>

      @if (loading()) {
        <div class="empty-panel">Loading journal entry…</div>
      } @else {
        @if (post(); as entry) {
          <article>
          <header class="entry-header">
            <div class="meta-bar">
              <span class="pill accent">{{ entry.category }}</span>
              @if (entry.tripMeta?.dates) {
                <span class="mono-dim">{{ entry.tripMeta?.dates }}</span>
              }
              @if (entry.tripMeta?.distanceMiles) {
                <span class="mono-dim">{{ entry.tripMeta?.distanceMiles }} mi</span>
              }
            </div>

            <h1>{{ entry.title }}</h1>
            @if (entry.subtitle) {
              <p class="subtitle">{{ entry.subtitle }}</p>
            }

            @if (entry.tripMeta?.country || entry.tripMeta?.lat !== undefined) {
              <div class="map-badge">
                <span class="pin-dot"></span>
                <strong>
                  {{ entry.tripMeta?.region ? entry.tripMeta?.region + ', ' : '' }}{{ entry.tripMeta?.country }}
                </strong>
                @if (entry.tripMeta?.lat !== undefined && entry.tripMeta?.lng !== undefined) {
                  <span class="coords">
                    ({{ entry.tripMeta?.lat?.toFixed(4) }}°, {{ entry.tripMeta?.lng?.toFixed(4) }}°)
                  </span>
                }
              </div>
            }
          </header>

          @if (entry.coverImageUrl) {
            <img [src]="entry.coverImageUrl" [alt]="entry.title" class="cover" />
          }

          <div class="editorial-prose" [innerHTML]="markdown.toHtml(entry.bodyMarkdown)"></div>

          @if (entry.gallery && entry.gallery.length > 0) {
            <section class="gallery-section">
              <h2>Photo Gallery</h2>
              <div class="gallery-grid">
                @for (photo of entry.gallery; track photo.url + $index) {
                  <figure class="gallery-item" (click)="lightboxPhoto.set(photo)">
                    <img [src]="photo.url" [alt]="photo.caption || entry.title" loading="lazy" />
                    @if (photo.caption || photo.location) {
                      <figcaption>
                        <span>{{ photo.caption }}</span>
                        @if (photo.location) {
                          <span class="loc">{{ photo.location }}</span>
                        }
                      </figcaption>
                    }
                  </figure>
                }
              </div>
            </section>
          }
          </article>
        } @else {
          <div class="empty-panel">Journal entry not found.</div>
        }
      }
    </div>

    @if (lightboxPhoto(); as photo) {
      <div class="lightbox" (click)="lightboxPhoto.set(null)" role="dialog" aria-modal="true">
        <div class="lightbox-card" (click)="$event.stopPropagation()">
          <button type="button" class="lb-close" (click)="lightboxPhoto.set(null)" aria-label="Close">×</button>
          <img [src]="photo.url" [alt]="photo.caption || ''" />
          @if (photo.caption || photo.location) {
            <div class="lb-cap">
              <span>{{ photo.caption }}</span>
              @if (photo.location) {
                <span class="loc">{{ photo.location }}</span>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .narrow {
      max-width: 760px;
    }

    .back-link {
      display: inline-block;
      font-family: var(--font-mono);
      font-size: 0.8rem;
      margin-bottom: 1.5rem;
    }

    .entry-header {
      padding-bottom: 1.5rem;
      margin-bottom: 2rem;
      border-bottom: 1px solid var(--border-subtle);
    }

    .meta-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.6rem;
      margin-bottom: 0.7rem;
    }

    .mono-dim {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--text-secondary);
    }

    h1 {
      margin: 0 0 0.6rem;
      font-size: clamp(2rem, 4.5vw, 2.75rem);
      letter-spacing: -0.025em;
      line-height: 1.15;
    }

    .subtitle {
      margin: 0 0 1.1rem;
      font-family: var(--font-serif);
      font-size: 1.22rem;
      color: var(--text-secondary);
    }

    .map-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.75rem;
      border-radius: var(--radius-pill);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 0.84rem;
    }

    .pin-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #52b788;
    }

    .coords {
      font-family: var(--font-mono);
      font-size: 0.74rem;
      color: var(--text-secondary);
    }

    .cover {
      width: 100%;
      max-height: 460px;
      object-fit: cover;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      margin-bottom: 2rem;
    }

    .gallery-section {
      margin-top: 3rem;
      padding-top: 2rem;
      border-top: 1px solid var(--border-subtle);
    }

    .gallery-section h2 {
      margin: 0 0 1rem;
      font-size: 1.3rem;
    }

    .gallery-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 0.9rem;
    }

    .gallery-item {
      margin: 0;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      overflow: hidden;
      cursor: zoom-in;
    }

    .gallery-item img {
      width: 100%;
      height: 170px;
      object-fit: cover;
      display: block;
    }

    .gallery-item figcaption {
      padding: 0.55rem 0.7rem;
      font-size: 0.82rem;
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      color: var(--text-secondary);
    }

    .loc {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--accent-bright);
    }

    .lightbox {
      position: fixed;
      inset: 0;
      z-index: 2000;
      background: rgba(10, 14, 12, 0.9);
      display: grid;
      place-items: center;
      padding: 1.5rem;
    }

    .lightbox-card {
      max-width: min(92vw, 960px);
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .lb-close {
      align-self: flex-end;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(20, 24, 22, 0.9);
      color: #ecf1ee;
      font-size: 1.25rem;
      cursor: pointer;
    }

    .lightbox-card img {
      max-width: 100%;
      max-height: 75vh;
      object-fit: contain;
      border-radius: var(--radius-md);
    }

    .lb-cap {
      display: flex;
      justify-content: space-between;
      color: #ecf1ee;
      font-size: 0.9rem;
    }
  `,
})
export class JournalDetailComponent implements OnChanges {
  @Input() slug = '';

  private readonly content = inject(ContentService);
  readonly markdown = inject(MarkdownService);

  readonly loading = signal(true);
  readonly post = signal<JournalPostItem | null>(null);
  readonly lightboxPhoto = signal<GalleryPhoto | null>(null);

  async ngOnChanges(): Promise<void> {
    if (!this.slug) return;
    this.loading.set(true);
    try {
      this.post.set(await this.content.getJournalPostBySlug(this.slug));
    } catch {
      this.post.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
