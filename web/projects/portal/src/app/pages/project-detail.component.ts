import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarkdownService, ProjectItem } from 'zeno-ui';
import { ContentService } from '../services/content.service';

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-container narrow">
      <a routerLink="/projects" class="back-link">← All Projects</a>

      @if (loading()) {
        <div class="empty-panel">Loading project…</div>
      } @else {
        @if (project(); as p) {
          <article>
          <header class="header">
            <div class="meta-row">
              <span class="mono-label">PROJECT</span>
              <span class="year">{{ p.year }}</span>
            </div>
            <h1>{{ p.title }}</h1>
            <p class="summary">{{ p.summary }}</p>

            <div class="stack">
              @for (tech of p.techStack; track tech) {
                <span class="pill">{{ tech }}</span>
              }
            </div>

            <div class="links">
              @if (p.repoUrl) {
                <a [href]="p.repoUrl" target="_blank" rel="noopener noreferrer" class="btn">
                  View on GitHub ↗
                </a>
              }
              @if (p.liveUrl) {
                <a [href]="p.liveUrl" target="_blank" rel="noopener noreferrer" class="btn primary">
                  Open Live Site ↗
                </a>
              }
            </div>
          </header>

          @if (p.coverImageUrl) {
            <img [src]="p.coverImageUrl" [alt]="p.title" class="cover" />
          }

          <div class="editorial-prose" [innerHTML]="markdown.toHtml(p.bodyMarkdown)"></div>
          </article>
        } @else {
          <div class="empty-panel">Project not found.</div>
        }
      }
    </div>
  `,
  styles: `
    .narrow {
      max-width: 780px;
    }

    .back-link {
      display: inline-block;
      font-family: var(--font-mono);
      font-size: 0.8rem;
      margin-bottom: 1.5rem;
    }

    .header {
      padding-bottom: 1.75rem;
      margin-bottom: 2rem;
      border-bottom: 1px solid var(--border-subtle);
    }

    .meta-row {
      display: flex;
      gap: 0.75rem;
      align-items: center;
    }

    .year {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--text-secondary);
    }

    h1 {
      margin: 0.5rem 0 0.75rem;
      font-size: clamp(1.9rem, 4vw, 2.6rem);
      letter-spacing: -0.025em;
    }

    .summary {
      margin: 0 0 1.15rem;
      font-size: 1.05rem;
      color: var(--text-secondary);
    }

    .stack {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin-bottom: 1.25rem;
    }

    .links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
    }

    .cover {
      width: 100%;
      max-height: 420px;
      object-fit: cover;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      margin-bottom: 2rem;
    }
  `,
})
export class ProjectDetailComponent implements OnChanges {
  @Input() slug = '';

  private readonly content = inject(ContentService);
  readonly markdown = inject(MarkdownService);

  readonly loading = signal(true);
  readonly project = signal<ProjectItem | null>(null);

  async ngOnChanges(): Promise<void> {
    if (!this.slug) return;
    this.loading.set(true);
    try {
      this.project.set(await this.content.getProjectBySlug(this.slug));
    } catch {
      this.project.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
