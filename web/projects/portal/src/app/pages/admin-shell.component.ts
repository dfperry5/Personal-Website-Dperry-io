import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  GalleryPhoto,
  JournalPostItem,
  KnowledgeSourceItem,
  MarkdownService,
  ProjectItem,
  ZenoLimitsDoc,
} from 'zeno-ui';
import { ContentService } from '../services/content.service';
import { OwnerAuthService } from '../services/owner-auth.service';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="admin-wrap">
      <header class="admin-header">
        <div>
          <span class="mono-label">ADMIN CMS STUDIO</span>
          <h1>Content &amp; Zeno Knowledge Base</h1>
        </div>
        <div class="header-right">
          <div class="tab-bar">
            <button
              type="button"
              class="btn"
              [class.primary]="activeTab() === 'content'"
              (click)="activeTab.set('content')"
            >
              Journal &amp; Projects
            </button>
            <button
              type="button"
              class="btn"
              [class.primary]="activeTab() === 'knowledge'"
              (click)="activeTab.set('knowledge')"
            >
              Zeno Knowledge &amp; LinkedIn
            </button>
          </div>
          <button type="button" class="btn" (click)="logout()">Sign Out</button>
        </div>
      </header>

      @if (toast(); as msg) {
        <div class="toast" role="status">{{ msg }}</div>
      }

      @if (activeTab() === 'content') {
        <div class="cms-grid">
          <!-- Sidebar list -->
          <aside class="surface-card sidebar">
            <div class="mode-switch">
              <button
                type="button"
                class="subtab"
                [class.active]="editorType() === 'journal'"
                (click)="switchEditorType('journal')"
              >
                Journal ({{ posts().length }})
              </button>
              <button
                type="button"
                class="subtab"
                [class.active]="editorType() === 'project'"
                (click)="switchEditorType('project')"
              >
                Projects ({{ projects().length }})
              </button>
            </div>

            <button type="button" class="btn primary new-btn" (click)="createNewEntry()">
              + New {{ editorType() === 'journal' ? 'Journal Post' : 'Project' }}
            </button>

            <div class="item-list">
              @if (editorType() === 'journal') {
                @for (post of posts(); track post.id || post.slug) {
                  <button
                    type="button"
                    class="item-row"
                    [class.selected]="selectedPost().slug === post.slug && selectedPost().id === post.id"
                    (click)="selectPost(post)"
                  >
                    <span class="item-title">{{ post.title || '(Untitled)' }}</span>
                    <span class="item-meta">{{ post.status }} · {{ post.category }}</span>
                  </button>
                }
              } @else {
                @for (project of projects(); track project.id || project.slug) {
                  <button
                    type="button"
                    class="item-row"
                    [class.selected]="selectedProject().slug === project.slug && selectedProject().id === project.id"
                    (click)="selectProject(project)"
                  >
                    <span class="item-title">{{ project.title || '(Untitled)' }}</span>
                    <span class="item-meta">{{ project.status }} · {{ project.year }}</span>
                  </button>
                }
              }
            </div>
          </aside>

          <!-- Main Split-Pane Editor -->
          <section class="surface-card editor-pane">
            @if (editorType() === 'journal') {
              <div class="form-row two-col">
                <label>
                  <span>Title</span>
                  <input type="text" [(ngModel)]="postDraft.title" (blur)="syncPostSlug()" />
                </label>
                <label>
                  <span>Slug (kebab-case)</span>
                  <input type="text" [(ngModel)]="postDraft.slug" />
                </label>
              </div>

              <div class="form-row two-col">
                <label>
                  <span>Subtitle</span>
                  <input type="text" [(ngModel)]="postDraft.subtitle" />
                </label>
                <label>
                  <span>Category</span>
                  <select [(ngModel)]="postDraft.category">
                    <option value="travel">Travel</option>
                    <option value="life">Life</option>
                    <option value="engineering">Engineering</option>
                  </select>
                </label>
              </div>

              <div class="form-row two-col">
                <label>
                  <span>Tags (comma-separated)</span>
                  <input type="text" [(ngModel)]="postTagsCsv" placeholder="hiking, south-america, reflection" />
                </label>
                <label>
                  <span>Cover Image URL</span>
                  <input type="url" [(ngModel)]="postDraft.coverImageUrl" placeholder="https://..." />
                </label>
              </div>

              <!-- Optional Trip Metadata Drawer -->
              <details class="trip-drawer" [open]="postDraft.category === 'travel'">
                <summary>Trip Metadata (for Zeno Interactive Trip Map)</summary>
                <div class="trip-fields">
                  <label><span>Country</span><input type="text" [(ngModel)]="tripMetaDraft.country" /></label>
                  <label><span>Region</span><input type="text" [(ngModel)]="tripMetaDraft.region" /></label>
                  <label><span>Dates</span><input type="text" [(ngModel)]="tripMetaDraft.dates" placeholder="Nov 2025" /></label>
                  <label><span>Latitude</span><input type="number" step="0.0001" [(ngModel)]="tripMetaDraft.lat" /></label>
                  <label><span>Longitude</span><input type="number" step="0.0001" [(ngModel)]="tripMetaDraft.lng" /></label>
                  <label><span>Distance (mi)</span><input type="number" step="0.1" [(ngModel)]="tripMetaDraft.distanceMiles" /></label>
                </div>
              </details>

              <!-- Drag-and-drop Media Uploader -->
              <div
                class="dropzone"
                [class.dragging]="isDragging()"
                (dragover)="onDragOver($event)"
                (dragleave)="isDragging.set(false)"
                (drop)="onDropMedia($event, 'journal_posts')"
              >
                <span>
                  {{ uploadingMedia() ? 'Uploading image to Firebase Storage…' : 'Drag & drop photos here (or choose files) to upload to media/journal_posts/' }}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  (change)="onFileInputMedia($event, 'journal_posts')"
                />
              </div>

              @if (postGallery.length > 0) {
                <div class="gallery-editor">
                  @for (photo of postGallery; track photo.url + $index; let idx = $index) {
                    <div class="gallery-row">
                      <img [src]="photo.url" alt="" />
                      <input type="text" [(ngModel)]="photo.caption" placeholder="Caption" />
                      <input type="text" [(ngModel)]="photo.location" placeholder="Location" />
                      <button type="button" class="btn" (click)="postDraft.coverImageUrl = photo.url">Set Cover</button>
                      <button type="button" class="btn danger" (click)="removeGalleryPhoto(idx)">×</button>
                    </div>
                  }
                </div>
              }

              <!-- Split-Pane Markdown Editor & Live Preview -->
              <div class="split-editor">
                <div class="pane">
                  <span class="pane-label">Markdown</span>
                  <textarea rows="14" [(ngModel)]="postDraft.bodyMarkdown" placeholder="Write editorial reflections in Markdown..."></textarea>
                </div>
                <div class="pane preview-pane">
                  <span class="pane-label">Live Editorial Preview</span>
                  <div class="editorial-prose" [innerHTML]="markdown.toHtml(postDraft.bodyMarkdown)"></div>
                </div>
              </div>

              <div class="editor-actions">
                <div class="left-actions">
                  <button type="button" class="btn" (click)="saveCurrentPost('draft')" [disabled]="saving()">
                    Save Draft
                  </button>
                  <button type="button" class="btn primary" (click)="saveCurrentPost('published')" [disabled]="saving()">
                    Publish Live
                  </button>
                </div>
                @if (postDraft.id) {
                  <button type="button" class="btn danger" (click)="deleteCurrentPost()" [disabled]="saving()">
                    Delete Post
                  </button>
                }
              </div>
            } @else {
              <!-- Project Editor -->
              <div class="form-row two-col">
                <label>
                  <span>Project Title</span>
                  <input type="text" [(ngModel)]="projectDraft.title" (blur)="syncProjectSlug()" />
                </label>
                <label>
                  <span>Slug (kebab-case)</span>
                  <input type="text" [(ngModel)]="projectDraft.slug" />
                </label>
              </div>

              <label class="form-row">
                <span>Summary</span>
                <input type="text" [(ngModel)]="projectDraft.summary" />
              </label>

              <div class="form-row three-col">
                <label>
                  <span>Tech Stack (comma-separated)</span>
                  <input type="text" [(ngModel)]="projectTechCsv" placeholder="Angular, Firebase Genkit, Gemini 2.5" />
                </label>
                <label>
                  <span>Year</span>
                  <input type="number" [(ngModel)]="projectDraft.year" />
                </label>
                <label class="checkbox-label">
                  <input type="checkbox" [(ngModel)]="projectDraft.featured" />
                  <span>Featured on Home</span>
                </label>
              </div>

              <div class="form-row three-col">
                <label><span>Repo URL</span><input type="url" [(ngModel)]="projectDraft.repoUrl" /></label>
                <label><span>Live URL</span><input type="url" [(ngModel)]="projectDraft.liveUrl" /></label>
                <label><span>Cover Image URL</span><input type="url" [(ngModel)]="projectDraft.coverImageUrl" /></label>
              </div>

              <div
                class="dropzone"
                [class.dragging]="isDragging()"
                (dragover)="onDragOver($event)"
                (dragleave)="isDragging.set(false)"
                (drop)="onDropMedia($event, 'projects')"
              >
                <span>
                  {{ uploadingMedia() ? 'Uploading cover image…' : 'Drag & drop cover image here (uploads to media/projects/)' }}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  (change)="onFileInputMedia($event, 'projects')"
                />
              </div>

              <div class="split-editor">
                <div class="pane">
                  <span class="pane-label">Architecture Notes (Markdown)</span>
                  <textarea rows="14" [(ngModel)]="projectDraft.bodyMarkdown"></textarea>
                </div>
                <div class="pane preview-pane">
                  <span class="pane-label">Live Preview</span>
                  <div class="editorial-prose" [innerHTML]="markdown.toHtml(projectDraft.bodyMarkdown)"></div>
                </div>
              </div>

              <div class="editor-actions">
                <div class="left-actions">
                  <button type="button" class="btn" (click)="saveCurrentProject('draft')" [disabled]="saving()">
                    Save Draft
                  </button>
                  <button type="button" class="btn primary" (click)="saveCurrentProject('published')" [disabled]="saving()">
                    Publish Live
                  </button>
                </div>
                @if (projectDraft.id) {
                  <button type="button" class="btn danger" (click)="deleteCurrentProject()" [disabled]="saving()">
                    Delete Project
                  </button>
                }
              </div>
            }
          </section>
        </div>
      } @else {
        <!-- Tab 2: Zeno Knowledge Base & LinkedIn Manager -->
        <div class="knowledge-grid">
          <!-- Persona & FAQ Editor -->
          <section class="surface-card panel">
            <span class="mono-label">KNOWLEDGE_SOURCES/PERSONA</span>
            <h2>Persona &amp; FAQ Editor</h2>
            <p class="hint">
              Always injected into Zeno’s system context (voice, bio facts, opinions, boundaries).
            </p>
            <label class="form-row">
              <span>Title</span>
              <input type="text" [(ngModel)]="personaTitle" />
            </label>
            <label class="form-row">
              <span>Persona &amp; FAQ Raw Text</span>
              <textarea rows="12" [(ngModel)]="personaText"></textarea>
            </label>
            <button type="button" class="btn primary" (click)="savePersona()" [disabled]="saving()">
              Save Persona (Auto-Indexes)
            </button>
          </section>

          <!-- LinkedIn Uploader -->
          <section class="surface-card panel">
            <span class="mono-label">INGESTLINKEDINPROFILE</span>
            <h2>LinkedIn Profile Uploader</h2>
            <p class="hint">
              Upload a LinkedIn "Save to PDF" export or paste raw profile text. Gemini extracts
              structured <code>roles[]</code> and <code>skills[]</code> into <code>knowledge_sources/linkedin</code>.
            </p>

            <label class="form-row">
              <span>Upload LinkedIn PDF</span>
              <input type="file" accept="application/pdf" (change)="onLinkedInPdfSelected($event)" />
            </label>

            @if (linkedInFileName()) {
              <div class="pill accent">Selected PDF: {{ linkedInFileName() }}</div>
            }

            <label class="form-row">
              <span>Or Paste Raw LinkedIn Text / JSON</span>
              <textarea rows="8" [(ngModel)]="linkedInRawText" placeholder="Paste career roles, skills, education..."></textarea>
            </label>

            <button
              type="button"
              class="btn primary"
              (click)="submitLinkedIn()"
              [disabled]="ingestingLinkedIn() || (!linkedInPdfBase64 && !linkedInRawText.trim())"
            >
              {{ ingestingLinkedIn() ? 'Extracting with Gemini 2.5…' : 'Ingest LinkedIn Profile' }}
            </button>

            @if (linkedInStatus(); as status) {
              <p class="status-note">{{ status }}</p>
            }
          </section>

          <!-- Index Health & Kill-Switch Panel -->
          <section class="surface-card panel full-width">
            <span class="mono-label">INDEX HEALTH &amp; BILLING KILL-SWITCH</span>
            <h2>Zeno Runtime Controls</h2>

            <div class="health-stats">
              <div class="stat-box">
                <span class="stat-label">Zeno Status</span>
                <strong [class.ok]="limitsDraft.enabled" [class.paused]="!limitsDraft.enabled">
                  {{ limitsDraft.enabled ? 'Enabled (Live)' : 'Paused (Kill-Switch Active)' }}
                </strong>
              </div>
              <div class="stat-box">
                <span class="stat-label">Published Content</span>
                <strong>{{ publishedProjectsCount() }} projects · {{ publishedPostsCount() }} posts</strong>
              </div>
              <div class="stat-box">
                <span class="stat-label">Knowledge Sources</span>
                <strong>{{ knowledgeSources().length }} documents</strong>
              </div>
            </div>

            <div class="form-row three-col">
              <label class="checkbox-label">
                <input type="checkbox" [(ngModel)]="limitsDraft.enabled" />
                <span>Zeno Enabled</span>
              </label>
              <label>
                <span>Global Daily Limit</span>
                <input type="number" [(ngModel)]="limitsDraft.dailyLimit" />
              </label>
              <label>
                <span>Hourly / Visitor</span>
                <input type="number" [(ngModel)]="limitsDraft.hourlyPerVisitorLimit" />
              </label>
            </div>

            <div class="editor-actions">
              <button type="button" class="btn primary" (click)="saveLimits()" [disabled]="saving()">
                Save Limits &amp; Kill-Switch
              </button>
              <button type="button" class="btn" (click)="reindexAll()" [disabled]="reindexing()">
                {{ reindexing() ? 'Triggering Re-index…' : 'Re-index All Published Content' }}
              </button>
            </div>
          </section>
        </div>
      }
    </div>
  `,
  styles: `
    .admin-wrap {
      max-width: 1280px;
      margin: 0 auto;
      padding: 2rem 1.25rem 4rem;
    }

    .admin-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .admin-header h1 {
      margin: 0.35rem 0 0;
      font-size: 1.75rem;
      letter-spacing: -0.02em;
    }

    .header-right {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
      align-items: center;
    }

    .tab-bar {
      display: flex;
      gap: 0.45rem;
    }

    .toast {
      padding: 0.65rem 1rem;
      margin-bottom: 1.25rem;
      border-radius: var(--radius-sm);
      background: var(--accent-muted);
      border: 1px solid var(--accent-bright);
      color: var(--text-primary);
      font-size: 0.88rem;
    }

    .cms-grid {
      display: grid;
      grid-template-columns: 270px 1fr;
      gap: 1.15rem;
      align-items: start;
    }

    @media (max-width: 900px) {
      .cms-grid {
        grid-template-columns: 1fr;
      }
    }

    .sidebar {
      padding: 0.9rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .mode-switch {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.35rem;
    }

    .subtab {
      padding: 0.45rem 0.5rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      font-size: 0.8rem;
      cursor: pointer;
    }

    .subtab.active {
      background: var(--accent-muted);
      border-color: var(--accent-bright);
      color: var(--accent-bright);
      font-weight: 600;
    }

    .new-btn {
      width: 100%;
    }

    .item-list {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      max-height: 520px;
      overflow-y: auto;
    }

    .item-row {
      text-align: left;
      padding: 0.55rem 0.7rem;
      border-radius: var(--radius-sm);
      border: 1px solid transparent;
      background: var(--bg-base);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .item-row.selected,
    .item-row:hover {
      border-color: var(--accent-bright);
      background: var(--bg-elevated);
    }

    .item-title {
      font-size: 0.86rem;
      font-weight: 500;
    }

    .item-meta {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      color: var(--text-secondary);
    }

    .editor-pane,
    .panel {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .form-row {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.85rem;
    }

    .three-col {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.85rem;
    }

    @media (max-width: 720px) {
      .two-col,
      .three-col {
        grid-template-columns: 1fr;
      }
    }

    label {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      font-size: 0.82rem;
      color: var(--text-secondary);
    }

    input[type='text'],
    input[type='url'],
    input[type='number'],
    select,
    textarea {
      width: 100%;
      padding: 0.55rem 0.7rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      color: var(--text-primary);
      font-size: 0.88rem;
    }

    .checkbox-label {
      flex-direction: row;
      align-items: center;
      gap: 0.5rem;
      align-self: end;
      padding-bottom: 0.45rem;
    }

    .trip-drawer {
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      padding: 0.75rem 0.9rem;
      background: var(--bg-base);
    }

    .trip-drawer summary {
      cursor: pointer;
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--accent-bright);
    }

    .trip-fields {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.7rem;
      margin-top: 0.85rem;
    }

    .dropzone {
      border: 1.5px dashed var(--border-subtle);
      border-radius: var(--radius-sm);
      padding: 0.9rem 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.82rem;
      color: var(--text-secondary);
      background: var(--bg-base);
    }

    .dropzone.dragging {
      border-color: var(--accent-bright);
      background: var(--accent-muted);
    }

    .gallery-editor {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .gallery-row {
      display: grid;
      grid-template-columns: 56px 1fr 1fr auto auto;
      gap: 0.5rem;
      align-items: center;
    }

    .gallery-row img {
      width: 56px;
      height: 40px;
      object-fit: cover;
      border-radius: 4px;
    }

    .split-editor {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.85rem;
    }

    @media (max-width: 820px) {
      .split-editor {
        grid-template-columns: 1fr;
      }
    }

    .pane {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .pane-label {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-secondary);
      text-transform: uppercase;
    }

    .preview-pane {
      padding: 0.8rem 1rem;
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      background: var(--bg-base);
      max-height: 360px;
      overflow-y: auto;
    }

    .editor-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding-top: 0.5rem;
      border-top: 1px solid var(--border-subtle);
    }

    .left-actions {
      display: flex;
      gap: 0.55rem;
    }

    .knowledge-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.15rem;
    }

    @media (max-width: 900px) {
      .knowledge-grid {
        grid-template-columns: 1fr;
      }
    }

    .full-width {
      grid-column: 1 / -1;
    }

    .panel h2 {
      margin: 0;
      font-size: 1.2rem;
    }

    .hint {
      margin: 0;
      font-size: 0.85rem;
      color: var(--text-secondary);
    }

    .status-note {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 0.8rem;
      color: var(--accent-bright);
    }

    .health-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.85rem;
    }

    .stat-box {
      padding: 0.85rem 1rem;
      background: var(--bg-base);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-sm);
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .stat-label {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-secondary);
    }

    .ok {
      color: var(--accent-bright);
    }

    .paused {
      color: var(--warning);
    }
  `,
})
export class AdminShellComponent implements OnInit {
  private readonly content = inject(ContentService);
  private readonly ownerAuth = inject(OwnerAuthService);
  private readonly router = inject(Router);
  readonly markdown = inject(MarkdownService);

  readonly activeTab = signal<'content' | 'knowledge'>('content');
  readonly editorType = signal<'journal' | 'project'>('journal');
  readonly toast = signal<string | null>(null);
  readonly saving = signal(false);
  readonly uploadingMedia = signal(false);
  readonly isDragging = signal(false);
  readonly ingestingLinkedIn = signal(false);
  readonly reindexing = signal(false);

  readonly posts = signal<JournalPostItem[]>([]);
  readonly projects = signal<ProjectItem[]>([]);
  readonly knowledgeSources = signal<KnowledgeSourceItem[]>([]);
  readonly selectedPost = signal<JournalPostItem>(this.emptyPost());
  readonly selectedProject = signal<ProjectItem>(this.emptyProject());
  readonly linkedInFileName = signal<string | null>(null);
  readonly linkedInStatus = signal<string | null>(null);

  postDraft: JournalPostItem = this.emptyPost();
  postTagsCsv = '';
  postGallery: GalleryPhoto[] = [];
  tripMetaDraft: {
    country?: string;
    region?: string;
    dates?: string;
    lat?: number | null;
    lng?: number | null;
    distanceMiles?: number | null;
  } = {};

  projectDraft: ProjectItem = this.emptyProject();
  projectTechCsv = '';

  personaTitle = 'Dylan Perry — Persona & Core Bio';
  personaText = '';
  linkedInPdfBase64: string | null = null;
  linkedInRawText = '';

  limitsDraft: ZenoLimitsDoc = {
    enabled: true,
    dailyLimit: 500,
    hourlyPerVisitorLimit: 15,
    dailyPerVisitorLimit: 40,
  };

  async ngOnInit(): Promise<void> {
    await this.reloadAll();
  }

  publishedProjectsCount(): number {
    return this.projects().filter((p) => p.status === 'published').length;
  }

  publishedPostsCount(): number {
    return this.posts().filter((p) => p.status === 'published').length;
  }

  switchEditorType(type: 'journal' | 'project'): void {
    this.editorType.set(type);
  }

  createNewEntry(): void {
    if (this.editorType() === 'journal') {
      this.selectPost(this.emptyPost());
    } else {
      this.selectProject(this.emptyProject());
    }
  }

  selectPost(post: JournalPostItem): void {
    this.selectedPost.set(post);
    this.postDraft = { ...post };
    this.postTagsCsv = (post.tags ?? []).join(', ');
    this.postGallery = (post.gallery ?? []).map((g) => ({ ...g }));
    this.tripMetaDraft = { ...(post.tripMeta ?? {}) };
  }

  selectProject(project: ProjectItem): void {
    this.selectedProject.set(project);
    this.projectDraft = { ...project };
    this.projectTechCsv = (project.techStack ?? []).join(', ');
  }

  syncPostSlug(): void {
    if (!this.postDraft.slug && this.postDraft.title) {
      this.postDraft.slug = this.slugify(this.postDraft.title);
    }
  }

  syncProjectSlug(): void {
    if (!this.projectDraft.slug && this.projectDraft.title) {
      this.projectDraft.slug = this.slugify(this.projectDraft.title);
    }
  }

  async saveCurrentPost(status: 'draft' | 'published'): Promise<void> {
    this.syncPostSlug();
    if (!this.postDraft.title.trim() || !this.postDraft.slug.trim()) {
      this.showToast('Title and slug are required.');
      return;
    }

    this.saving.set(true);
    try {
      const cleanedTripMeta = this.buildTripMeta();
      const toSave: JournalPostItem = {
        ...this.postDraft,
        slug: this.slugify(this.postDraft.slug),
        status,
        tags: this.parseCsv(this.postTagsCsv),
        gallery: this.postGallery.length > 0 ? this.postGallery : null,
        tripMeta: cleanedTripMeta,
      };
      const id = await this.content.saveJournalPost(toSave);
      this.postDraft.id = id;
      this.postDraft.status = status;
      await this.reloadAll();
      this.showToast(
        status === 'published'
          ? 'Journal post published (Zeno auto-indexing triggered).'
          : 'Journal draft saved.'
      );
    } catch (err: unknown) {
      this.showToast(err instanceof Error ? err.message : 'Failed to save journal post.');
    } finally {
      this.saving.set(false);
    }
  }

  async deleteCurrentPost(): Promise<void> {
    if (!this.postDraft.id) return;
    this.saving.set(true);
    try {
      await this.content.deleteJournalPost(this.postDraft.id);
      this.selectPost(this.emptyPost());
      await this.reloadAll();
      this.showToast('Journal post deleted.');
    } finally {
      this.saving.set(false);
    }
  }

  async saveCurrentProject(status: 'draft' | 'published'): Promise<void> {
    this.syncProjectSlug();
    if (!this.projectDraft.title.trim() || !this.projectDraft.slug.trim()) {
      this.showToast('Title and slug are required.');
      return;
    }

    this.saving.set(true);
    try {
      const toSave: ProjectItem = {
        ...this.projectDraft,
        slug: this.slugify(this.projectDraft.slug),
        status,
        techStack: this.parseCsv(this.projectTechCsv),
      };
      const id = await this.content.saveProject(toSave);
      this.projectDraft.id = id;
      this.projectDraft.status = status;
      await this.reloadAll();
      this.showToast(
        status === 'published'
          ? 'Project published (Zeno auto-indexing triggered).'
          : 'Project draft saved.'
      );
    } catch (err: unknown) {
      this.showToast(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      this.saving.set(false);
    }
  }

  async deleteCurrentProject(): Promise<void> {
    if (!this.projectDraft.id) return;
    this.saving.set(true);
    try {
      await this.content.deleteProject(this.projectDraft.id);
      this.selectProject(this.emptyProject());
      await this.reloadAll();
      this.showToast('Project deleted.');
    } finally {
      this.saving.set(false);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(true);
  }

  onDropMedia(event: DragEvent, target: 'projects' | 'journal_posts'): void {
    event.preventDefault();
    this.isDragging.set(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      void this.uploadFiles(Array.from(files), target);
    }
  }

  onFileInputMedia(event: Event, target: 'projects' | 'journal_posts'): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      void this.uploadFiles(Array.from(input.files), target);
      input.value = '';
    }
  }

  removeGalleryPhoto(index: number): void {
    this.postGallery.splice(index, 1);
  }

  async savePersona(): Promise<void> {
    this.saving.set(true);
    try {
      await this.content.saveKnowledgeSource({
        id: 'persona',
        type: 'persona',
        title: this.personaTitle.trim() || 'Dylan Perry — Persona & FAQ',
        rawText: this.personaText,
      });
      await this.reloadAll();
      this.showToast('Saved knowledge_sources/persona (Zeno auto-indexing triggered).');
    } catch (err: unknown) {
      this.showToast(err instanceof Error ? err.message : 'Failed to save persona.');
    } finally {
      this.saving.set(false);
    }
  }

  onLinkedInPdfSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.linkedInFileName.set(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      this.linkedInPdfBase64 = result;
    };
    reader.readAsDataURL(file);
  }

  async submitLinkedIn(): Promise<void> {
    this.ingestingLinkedIn.set(true);
    this.linkedInStatus.set(null);
    try {
      const res = await this.content.ingestLinkedIn({
        pdfBase64: this.linkedInPdfBase64 ?? undefined,
        rawText: this.linkedInRawText.trim() || undefined,
      });
      this.linkedInStatus.set(
        `Indexed ${res.rolesCount} roles and ${res.skillsCount} skills (${res.rawTextLength} chars).`
      );
      this.linkedInPdfBase64 = null;
      this.linkedInFileName.set(null);
      await this.reloadAll();
    } catch (err: unknown) {
      this.linkedInStatus.set(
        err instanceof Error ? err.message : 'LinkedIn ingestion failed.'
      );
    } finally {
      this.ingestingLinkedIn.set(false);
    }
  }

  async saveLimits(): Promise<void> {
    this.saving.set(true);
    try {
      await this.content.saveZenoLimits(this.limitsDraft);
      this.showToast('Updated config/zeno_limits.');
    } catch (err: unknown) {
      this.showToast(err instanceof Error ? err.message : 'Failed to update limits.');
    } finally {
      this.saving.set(false);
    }
  }

  async reindexAll(): Promise<void> {
    this.reindexing.set(true);
    try {
      const count = await this.content.reindexAllPublishedContent();
      this.showToast(`Triggered re-indexing across ${count} published documents and knowledge sources.`);
    } finally {
      this.reindexing.set(false);
    }
  }

  async logout(): Promise<void> {
    await this.ownerAuth.logout();
    void this.router.navigate(['/']);
  }

  private async reloadAll(): Promise<void> {
    try {
      const [posts, projects, sources, limits] = await Promise.all([
        this.content.getAllJournalPostsForAdmin(),
        this.content.getAllProjectsForAdmin(),
        this.content.getAllKnowledgeSources(),
        this.content.getZenoLimits(),
      ]);
      this.posts.set(posts);
      this.projects.set(projects);
      this.knowledgeSources.set(sources);
      this.limitsDraft = { ...limits };

      const persona = sources.find((s) => s.id === 'persona');
      if (persona) {
        this.personaTitle = persona.title;
        this.personaText = persona.rawText;
      }
    } catch {
      // Allow UI to render cleanly even if collections are empty
    }
  }

  private async uploadFiles(files: File[], target: 'projects' | 'journal_posts'): Promise<void> {
    this.uploadingMedia.set(true);
    const docId =
      target === 'journal_posts'
        ? this.postDraft.id || this.slugify(this.postDraft.slug || this.postDraft.title || 'draft')
        : this.projectDraft.id ||
          this.slugify(this.projectDraft.slug || this.projectDraft.title || 'draft');

    try {
      for (const file of files) {
        const url = await this.content.uploadMediaFile(target, docId, file);
        if (target === 'projects') {
          this.projectDraft.coverImageUrl = url;
        } else {
          if (!this.postDraft.coverImageUrl) {
            this.postDraft.coverImageUrl = url;
          }
          this.postGallery.push({ url, caption: '', location: this.tripMetaDraft.country || '' });
        }
      }
      this.showToast(`Uploaded ${files.length} image(s) to Cloud Storage.`);
    } catch (err: unknown) {
      this.showToast(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      this.uploadingMedia.set(false);
    }
  }

  private buildTripMeta() {
    const m = this.tripMetaDraft;
    const hasAny = Boolean(
      m.country?.trim() ||
        m.region?.trim() ||
        m.dates?.trim() ||
        typeof m.lat === 'number' ||
        typeof m.lng === 'number' ||
        typeof m.distanceMiles === 'number'
    );
    if (!hasAny) return null;

    const out: Record<string, unknown> = {};
    if (m.country?.trim()) out['country'] = m.country.trim();
    if (m.region?.trim()) out['region'] = m.region.trim();
    if (m.dates?.trim()) out['dates'] = m.dates.trim();
    if (typeof m.lat === 'number' && !Number.isNaN(m.lat)) out['lat'] = m.lat;
    if (typeof m.lng === 'number' && !Number.isNaN(m.lng)) out['lng'] = m.lng;
    if (typeof m.distanceMiles === 'number' && !Number.isNaN(m.distanceMiles)) {
      out['distanceMiles'] = m.distanceMiles;
    }
    return out;
  }

  private emptyPost(): JournalPostItem {
    return {
      slug: '',
      title: '',
      subtitle: '',
      category: 'travel',
      tags: [],
      bodyMarkdown: '',
      coverImageUrl: '',
      gallery: [],
      tripMeta: null,
      status: 'draft',
    };
  }

  private emptyProject(): ProjectItem {
    return {
      slug: '',
      title: '',
      summary: '',
      bodyMarkdown: '',
      techStack: [],
      repoUrl: '',
      liveUrl: '',
      coverImageUrl: '',
      featured: false,
      status: 'draft',
      year: new Date().getFullYear(),
    };
  }

  private parseCsv(csv: string): string[] {
    return csv
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }

  private slugify(input: string): string {
    return input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private showToast(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => {
      if (this.toast() === msg) this.toast.set(null);
    }, 4500);
  }
}
