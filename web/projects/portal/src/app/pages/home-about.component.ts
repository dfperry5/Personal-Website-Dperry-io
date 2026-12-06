import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { JournalPostItem, ProjectItem } from 'zeno-ui';
import { ContentService } from '../services/content.service';
import { DrawerStateService } from '../services/drawer-state.service';

@Component({
  selector: 'app-home-about',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-container">
      <!-- Hero / Bio -->
      <section class="hero">
        <span class="mono-label">ENGINEERING · TRAVEL · AI SYSTEMS</span>
        <h1 class="hero-title">Dylan Perry</h1>
        <p class="hero-bio">
          Software engineer building resilient cloud platforms, native Apple experiences, and grounded
          conversational AI. When I’m away from the keyboard, I’m usually chasing granite ridgelines,
          endurance trails, and quiet corners of the map.
        </p>

        <div class="hero-actions">
          <button type="button" class="btn primary" (click)="drawer.open()">
            Ask Zeno <span class="kbd">⌘K</span>
          </button>
          <a routerLink="/projects" class="btn">Explore Projects</a>
          <a routerLink="/journal" class="btn">Read the Journal</a>
        </div>
      </section>

      <!-- Featured Projects -->
      <section class="section">
        <div class="section-heading">
          <h2>Featured Projects</h2>
          <a routerLink="/projects" class="mono-link">All projects →</a>
        </div>

        @if (loading()) {
          <div class="skeleton-grid">
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
          </div>
        } @else if (featuredProjects().length === 0) {
          <div class="empty-panel">
            No featured projects published yet. Publish projects in <a routerLink="/admin">/admin</a> to display them here.
          </div>
        } @else {
          <div class="card-grid">
            @for (project of featuredProjects(); track project.slug) {
              <a [routerLink]="['/projects', project.slug]" class="surface-card interactive project-tile">
                <div class="tile-meta">
                  <span class="pill accent">Featured</span>
                  <span class="mono-dim">{{ project.year }}</span>
                </div>
                <h3>{{ project.title }}</h3>
                <p>{{ project.summary }}</p>
                <div class="tags">
                  @for (tech of project.techStack.slice(0, 4); track tech) {
                    <span class="pill">{{ tech }}</span>
                  }
                </div>
              </a>
            }
          </div>
        }
      </section>

      <!-- Latest Journal Preview -->
      <section class="section">
        <div class="section-heading">
          <h2>Latest from the Journal</h2>
          <a routerLink="/journal" class="mono-link">All entries →</a>
        </div>

        @if (loading()) {
          <div class="skeleton-grid">
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
          </div>
        } @else if (latestPosts().length === 0) {
          <div class="empty-panel">
            No journal entries published yet. Capture travel and life notes in <a routerLink="/admin">/admin</a>.
          </div>
        } @else {
          <div class="journal-list">
            @for (post of latestPosts(); track post.slug) {
              <a [routerLink]="['/journal', post.slug]" class="surface-card interactive journal-row">
                <div class="journal-info">
                  <div class="tile-meta">
                    <span class="pill accent">{{ post.category }}</span>
                    @if (post.tripMeta?.country) {
                      <span class="mono-dim">
                        {{ post.tripMeta?.region ? post.tripMeta?.region + ', ' : '' }}{{ post.tripMeta?.country }}
                      </span>
                    }
                    @if (post.tripMeta?.dates) {
                      <span class="mono-dim">{{ post.tripMeta?.dates }}</span>
                    }
                  </div>
                  <h3>{{ post.title }}</h3>
                  <p class="subtitle">{{ post.subtitle }}</p>
                </div>
                @if (post.coverImageUrl) {
                  <img [src]="post.coverImageUrl" [alt]="post.title" class="journal-thumb" loading="lazy" />
                }
              </a>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .hero {
      padding: 2.25rem 0 3.25rem;
      border-bottom: 1px solid var(--border-subtle);
      margin-bottom: 3rem;
    }

    .hero-title {
      margin: 0.6rem 0 1rem;
      font-size: clamp(2.25rem, 5vw, 3.4rem);
      letter-spacing: -0.03em;
      line-height: 1.08;
    }

    .hero-bio {
      margin: 0 0 1.75rem;
      max-width: 650px;
      font-family: var(--font-serif);
      font-size: 1.2rem;
      line-height: 1.7;
      color: var(--text-secondary);
    }

    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
    }

    .kbd {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.14);
    }

    .section {
      margin-bottom: 3.25rem;
    }

    .mono-link {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      color: var(--accent-bright);
    }

    .card-grid,
    .skeleton-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 1rem;
    }

    .project-tile {
      display: flex;
      flex-direction: column;
      padding: 1.25rem;
      color: inherit;
      text-decoration: none;
    }

    .project-tile:hover {
      text-decoration: none;
    }

    .tile-meta {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      margin-bottom: 0.6rem;
      flex-wrap: wrap;
    }

    .mono-dim {
      font-family: var(--font-mono);
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .project-tile h3,
    .journal-row h3 {
      margin: 0 0 0.45rem;
      font-size: 1.12rem;
      letter-spacing: -0.015em;
    }

    .project-tile p {
      margin: 0 0 1rem;
      font-size: 0.9rem;
      color: var(--text-secondary);
      flex: 1;
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
    }

    .journal-list {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .journal-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.25rem;
      padding: 1.2rem 1.35rem;
      color: inherit;
      text-decoration: none;
    }

    .journal-row:hover {
      text-decoration: none;
    }

    .subtitle {
      margin: 0;
      font-family: var(--font-serif);
      font-size: 1rem;
      color: var(--text-secondary);
    }

    .journal-thumb {
      width: 112px;
      height: 76px;
      border-radius: var(--radius-sm);
      object-fit: cover;
      border: 1px solid var(--border-subtle);
      flex-shrink: 0;
    }

    .skeleton-card {
      height: 170px;
      border-radius: var(--radius-md);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      opacity: 0.6;
    }
  `,
})
export class HomeAboutComponent implements OnInit {
  private readonly content = inject(ContentService);
  readonly drawer = inject(DrawerStateService);

  readonly loading = signal(true);
  readonly featuredProjects = signal<ProjectItem[]>([]);
  readonly latestPosts = signal<JournalPostItem[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const [projects, posts] = await Promise.all([
        this.content.getPublishedProjects(true),
        this.content.getPublishedJournalPosts(3),
      ]);
      this.featuredProjects.set(projects);
      this.latestPosts.set(posts);
    } catch {
      // Allow graceful rendering before Firestore credentials are configured
    } finally {
      this.loading.set(false);
    }
  }
}
