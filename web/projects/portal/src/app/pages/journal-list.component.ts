import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { JournalPostItem } from 'zeno-ui';
import { ContentService } from '../services/content.service';

type JournalFilter = 'all' | 'travel' | 'life' | 'engineering';

@Component({
  selector: 'app-journal-list',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-container">
      <header class="page-header">
        <span class="mono-label">LIFE &amp; TRAVEL JOURNAL</span>
        <h1>Journal</h1>
        <p class="lead">
          Field notes from trails, long trips, engineering reflections, and photography.
        </p>
      </header>

      <div class="filters" role="tablist" aria-label="Journal categories">
        @for (tab of tabs; track tab.value) {
          <button
            type="button"
            role="tab"
            class="filter-tab"
            [class.active]="activeCategory() === tab.value"
            [attr.aria-selected]="activeCategory() === tab.value"
            (click)="activeCategory.set(tab.value)"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      @if (loading()) {
        <div class="empty-panel">Loading journal entries…</div>
      } @else if (filteredPosts().length === 0) {
        <div class="empty-panel">No published entries in this category yet.</div>
      } @else {
        <div class="posts-grid">
          @for (post of filteredPosts(); track post.slug) {
            <a [routerLink]="['/journal', post.slug]" class="surface-card interactive post-card">
              @if (post.coverImageUrl) {
                <img [src]="post.coverImageUrl" [alt]="post.title" class="cover" loading="lazy" />
              }
              <div class="post-body">
                <div class="meta">
                  <span class="pill accent">{{ post.category }}</span>
                  @if (post.tripMeta?.country) {
                    <span class="mono-meta">
                      ● {{ post.tripMeta?.region ? post.tripMeta?.region + ', ' : '' }}{{ post.tripMeta?.country }}
                    </span>
                  }
                  @if (post.tripMeta?.dates) {
                    <span class="mono-meta">{{ post.tripMeta?.dates }}</span>
                  }
                </div>
                <h2>{{ post.title }}</h2>
                <p class="subtitle">{{ post.subtitle }}</p>
                @if (post.tags.length > 0) {
                  <div class="tags">
                    @for (tag of post.tags.slice(0, 4); track tag) {
                      <span class="pill">#{{ tag }}</span>
                    }
                  </div>
                }
              </div>
            </a>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page-header {
      margin-bottom: 1.5rem;
    }

    .page-header h1 {
      margin: 0.4rem 0 0.45rem;
      font-size: 2.2rem;
      letter-spacing: -0.025em;
    }

    .lead {
      margin: 0;
      font-family: var(--font-serif);
      font-size: 1.12rem;
      color: var(--text-secondary);
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      margin-bottom: 1.75rem;
    }

    .filter-tab {
      padding: 0.4rem 0.9rem;
      border-radius: var(--radius-pill);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      font-size: 0.86rem;
      font-weight: 500;
      cursor: pointer;
    }

    .filter-tab.active {
      background: var(--accent-primary);
      border-color: var(--accent-primary);
      color: #ecf1ee;
    }

    .posts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1.2rem;
    }

    .post-card {
      overflow: hidden;
      display: flex;
      flex-direction: column;
      color: inherit;
      text-decoration: none;
    }

    .post-card:hover {
      text-decoration: none;
    }

    .cover {
      width: 100%;
      height: 190px;
      object-fit: cover;
      border-bottom: 1px solid var(--border-subtle);
    }

    .post-body {
      padding: 1.2rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      flex: 1;
    }

    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }

    .mono-meta {
      font-family: var(--font-mono);
      font-size: 0.74rem;
      color: var(--text-secondary);
    }

    h2 {
      margin: 0.1rem 0 0;
      font-size: 1.2rem;
      letter-spacing: -0.015em;
    }

    .subtitle {
      margin: 0;
      font-family: var(--font-serif);
      font-size: 1rem;
      color: var(--text-secondary);
      flex: 1;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-top: 0.4rem;
    }
  `,
})
export class JournalListComponent implements OnInit {
  private readonly content = inject(ContentService);

  readonly tabs: Array<{ label: string; value: JournalFilter }> = [
    { label: 'All', value: 'all' },
    { label: 'Travel', value: 'travel' },
    { label: 'Life', value: 'life' },
    { label: 'Engineering', value: 'engineering' },
  ];

  readonly loading = signal(true);
  readonly posts = signal<JournalPostItem[]>([]);
  readonly activeCategory = signal<JournalFilter>('all');

  readonly filteredPosts = computed(() => {
    const filter = this.activeCategory();
    if (filter === 'all') return this.posts();
    return this.posts().filter((p) => p.category === filter);
  });

  async ngOnInit(): Promise<void> {
    try {
      this.posts.set(await this.content.getPublishedJournalPosts());
    } catch {
      // Graceful fallback
    } finally {
      this.loading.set(false);
    }
  }
}
