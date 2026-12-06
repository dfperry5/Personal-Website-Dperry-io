import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ProjectItem } from 'zeno-ui';
import { ContentService } from '../services/content.service';

@Component({
  selector: 'app-projects-list',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-container">
      <header class="page-header">
        <span class="mono-label">PORTFOLIO</span>
        <h1>Engineering Projects</h1>
        <p class="lead">
          Selected systems, full-stack web apps, mobile tools, and AI architectures I’ve built.
        </p>
      </header>

      @if (allTags().length > 0) {
        <div class="filter-bar">
          <button
            type="button"
            class="filter-pill"
            [class.active]="selectedTech() === 'All'"
            (click)="selectedTech.set('All')"
          >
            All
          </button>
          @for (tech of allTags(); track tech) {
            <button
              type="button"
              class="filter-pill"
              [class.active]="selectedTech() === tech"
              (click)="selectedTech.set(tech)"
            >
              {{ tech }}
            </button>
          }
        </div>
      }

      @if (loading()) {
        <div class="empty-panel">Loading projects…</div>
      } @else if (filteredProjects().length === 0) {
        <div class="empty-panel">No published projects found yet.</div>
      } @else {
        <div class="grid">
          @for (project of filteredProjects(); track project.slug) {
            <article class="surface-card interactive card">
              @if (project.coverImageUrl) {
                <a [routerLink]="['/projects', project.slug]" class="cover-link">
                  <img [src]="project.coverImageUrl" [alt]="project.title" loading="lazy" />
                </a>
              }
              <div class="card-body">
                <div class="meta">
                  <span class="year">{{ project.year }}</span>
                  @if (project.featured) {
                    <span class="pill accent">Featured</span>
                  }
                </div>
                <h2>
                  <a [routerLink]="['/projects', project.slug]">{{ project.title }}</a>
                </h2>
                <p class="summary">{{ project.summary }}</p>

                <div class="stack">
                  @for (tech of project.techStack; track tech) {
                    <span class="pill">{{ tech }}</span>
                  }
                </div>

                <div class="actions">
                  <a [routerLink]="['/projects', project.slug]" class="detail-link">Read notes →</a>
                  <div class="ext">
                    @if (project.repoUrl) {
                      <a [href]="project.repoUrl" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
                    }
                    @if (project.liveUrl) {
                      <a [href]="project.liveUrl" target="_blank" rel="noopener noreferrer">Live ↗</a>
                    }
                  </div>
                </div>
              </div>
            </article>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page-header {
      margin-bottom: 1.75rem;
    }

    .page-header h1 {
      margin: 0.4rem 0 0.5rem;
      font-size: 2.2rem;
      letter-spacing: -0.025em;
    }

    .lead {
      margin: 0;
      color: var(--text-secondary);
      max-width: 600px;
    }

    .filter-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      margin-bottom: 1.5rem;
    }

    .filter-pill {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      padding: 0.3rem 0.7rem;
      border-radius: var(--radius-pill);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      cursor: pointer;
    }

    .filter-pill.active {
      background: var(--accent-primary);
      border-color: var(--accent-primary);
      color: #ecf1ee;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
      gap: 1.15rem;
    }

    .card {
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .cover-link img {
      width: 100%;
      height: 170px;
      object-fit: cover;
      display: block;
      border-bottom: 1px solid var(--border-subtle);
    }

    .card-body {
      padding: 1.2rem;
      display: flex;
      flex-direction: column;
      flex: 1;
    }

    .meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.45rem;
    }

    .year {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--text-secondary);
    }

    h2 {
      margin: 0 0 0.45rem;
      font-size: 1.15rem;
      letter-spacing: -0.015em;
    }

    h2 a {
      color: var(--text-primary);
    }

    .summary {
      margin: 0 0 0.9rem;
      font-size: 0.9rem;
      color: var(--text-secondary);
      flex: 1;
    }

    .stack {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-bottom: 0.95rem;
    }

    .actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 0.75rem;
      border-top: 1px solid var(--border-subtle);
      font-size: 0.84rem;
    }

    .ext {
      display: flex;
      gap: 0.75rem;
      font-family: var(--font-mono);
      font-size: 0.76rem;
    }
  `,
})
export class ProjectsListComponent implements OnInit {
  private readonly content = inject(ContentService);

  readonly loading = signal(true);
  readonly projects = signal<ProjectItem[]>([]);
  readonly selectedTech = signal('All');

  readonly allTags = computed(() => {
    const set = new Set<string>();
    for (const p of this.projects()) {
      for (const t of p.techStack ?? []) set.add(t);
    }
    return Array.from(set).sort();
  });

  readonly filteredProjects = computed(() => {
    const tech = this.selectedTech();
    if (tech === 'All') return this.projects();
    return this.projects().filter((p) => p.techStack?.includes(tech));
  });

  async ngOnInit(): Promise<void> {
    try {
      this.projects.set(await this.content.getPublishedProjects(false));
    } catch {
      // Graceful fallback
    } finally {
      this.loading.set(false);
    }
  }
}
