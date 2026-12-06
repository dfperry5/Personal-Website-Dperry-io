import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ZenoCitation, ZenoNavigationEvent } from '../models/zeno.models';
import { MarkdownService } from '../services/markdown.service';
import { ZenoService } from '../services/zeno.service';
import { ZenoWidgetHostComponent } from './zeno-widget-host.component';

const STARTER_PROMPTS = [
  "Show me Dylan's best engineering projects",
  'Map out his favorite trips',
  'Walk me through his career timeline',
  'Compare his top skills',
];

@Component({
  selector: 'lib-zeno-chat-core',
  standalone: true,
  imports: [FormsModule, ZenoWidgetHostComponent],
  template: `
    <div class="zeno-shell" [class.fullscreen]="mode === 'fullscreen'" [class.drawer]="mode === 'drawer'">
      @if (zeno.handoffNotice(); as notice) {
        <div class="handoff-banner" role="status">
          <span>{{ notice }}</span>
          <button type="button" (click)="zeno.handoffNotice.set(null)" aria-label="Dismiss">×</button>
        </div>
      }

      <div class="messages-scroll" #scrollHost>
        @if (zeno.messages().length === 0) {
          <div class="empty-state">
            <div class="zeno-mark" aria-hidden="true">Z</div>
            <h2 class="empty-title">Ask Zeno anything about Dylan</h2>
            <p class="empty-sub">
              I’m Dylan’s AI digital twin—grounded in his engineering work, travel journal, and career history.
            </p>

            <div class="starter-grid">
              @for (prompt of starterPrompts; track prompt) {
                <button
                  type="button"
                  class="starter-chip"
                  (click)="sendPrompt(prompt)"
                  [disabled]="zeno.isThinking()"
                >
                  <span>{{ prompt }}</span>
                  <span class="arrow">↗</span>
                </button>
              }
            </div>
          </div>
        } @else {
          <div class="thread">
            @for (msg of zeno.messages(); track msg.id) {
              <div class="msg-row" [class.user]="msg.role === 'user'" [class.assistant]="msg.role === 'assistant'">
                @if (msg.role === 'assistant') {
                  <div class="avatar" aria-hidden="true">Z</div>
                }

                <div class="bubble" [class.error-bubble]="!!msg.error" [class.warning-bubble]="msg.error?.kind === 'paused' || msg.error?.kind === 'rate_limit'">
                  @if (msg.role === 'user') {
                    <p class="user-text">{{ msg.markdown }}</p>
                  } @else {
                    <div class="zeno-prose" [innerHTML]="markdown.toHtml(msg.markdown)"></div>

                    @if (msg.widgets && msg.widgets.length > 0) {
                      <div class="widgets-stack">
                        @for (widget of msg.widgets; track $index) {
                          <lib-zeno-widget-host
                            [widget]="widget"
                            (navigateToContent)="navigateToContent.emit($event)"
                          />
                        }
                      </div>
                    }

                    @if (msg.citations && msg.citations.length > 0) {
                      <div class="citations-row">
                        <span class="cite-label">Sources</span>
                        @for (cite of msg.citations; track cite.title + $index) {
                          @if (isNavigableCitation(cite)) {
                            <button type="button" class="cite-pill clickable" (click)="openCitation(cite)">
                              {{ cite.title }} ↗
                            </button>
                          } @else {
                            <span class="cite-pill">{{ cite.title }}</span>
                          }
                        }
                      </div>
                    }

                    @if (msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0) {
                      <div class="followups-row">
                        @for (followUp of msg.suggestedFollowUps; track followUp) {
                          <button
                            type="button"
                            class="followup-chip"
                            (click)="sendPrompt(followUp)"
                            [disabled]="zeno.isThinking()"
                          >
                            {{ followUp }}
                          </button>
                        }
                      </div>
                    }
                  }
                </div>
              </div>
            }

            @if (zeno.isThinking()) {
              <div class="msg-row assistant">
                <div class="avatar thinking-avatar" aria-hidden="true">Z</div>
                <div class="thinking-card" role="status" aria-live="polite">
                  <span class="pulse-dot"></span>
                  <span>Zeno is searching Dylan’s notes...</span>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <form class="composer" (ngSubmit)="submitDraft()">
        <textarea
          name="zenoPrompt"
          rows="1"
          [(ngModel)]="draft"
          (keydown)="onKeydown($event)"
          [disabled]="zeno.isThinking()"
          placeholder="Ask about projects, Patagonia, SwiftUI, career..."
          aria-label="Message Zeno"
        ></textarea>
        <button
          type="submit"
          class="send-btn"
          [disabled]="zeno.isThinking() || !draft.trim()"
          aria-label="Send message"
        >
          Send
        </button>
      </form>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }

    .zeno-shell {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      width: 100%;
    }

    .handoff-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding: 0.55rem 0.9rem;
      margin: 0.65rem 1rem 0;
      border-radius: var(--radius-sm);
      background: var(--accent-muted);
      border: 1px solid var(--accent-bright);
      font-size: 0.82rem;
      color: var(--text-primary);
    }

    .handoff-banner button {
      background: transparent;
      border: none;
      font-size: 1.1rem;
      cursor: pointer;
      color: var(--text-secondary);
    }

    .messages-scroll {
      flex: 1;
      overflow-y: auto;
      padding: 1.15rem 1rem 1.25rem;
      display: flex;
      flex-direction: column;
    }

    .fullscreen .messages-scroll {
      padding: 1.75rem 1rem 1.5rem;
    }

    .empty-state {
      margin: auto 0;
      text-align: center;
      padding: 1.25rem 0.5rem;
    }

    .zeno-mark {
      width: 48px;
      height: 48px;
      margin: 0 auto 0.9rem;
      border-radius: 14px;
      background: linear-gradient(135deg, var(--accent-primary), var(--accent-bright));
      color: #ecf1ee;
      font-weight: 700;
      font-size: 1.35rem;
      display: grid;
      place-items: center;
      letter-spacing: -0.02em;
    }

    .empty-title {
      margin: 0 0 0.45rem;
      font-size: 1.25rem;
      letter-spacing: -0.02em;
    }

    .empty-sub {
      margin: 0 auto 1.4rem;
      max-width: 440px;
      font-size: 0.92rem;
      color: var(--text-secondary);
    }

    .starter-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
      text-align: left;
    }

    .drawer .starter-grid {
      grid-template-columns: 1fr;
    }

    @media (max-width: 580px) {
      .starter-grid {
        grid-template-columns: 1fr;
      }
    }

    .starter-chip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 0.9rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-size: 0.87rem;
      text-align: left;
      cursor: pointer;
      transition: border-color 150ms ease, background-color 150ms ease;
    }

    .starter-chip:hover:not(:disabled) {
      border-color: var(--accent-bright);
      background: var(--bg-elevated);
    }

    .starter-chip .arrow {
      color: var(--accent-bright);
      font-family: var(--font-mono);
    }

    .thread {
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }

    .msg-row {
      display: flex;
      gap: 0.65rem;
      align-items: flex-start;
    }

    .msg-row.user {
      justify-content: flex-end;
    }

    .avatar {
      flex-shrink: 0;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: var(--accent-primary);
      color: #ecf1ee;
      font-family: var(--font-mono);
      font-size: 0.8rem;
      font-weight: 700;
      display: grid;
      place-items: center;
      margin-top: 0.15rem;
    }

    .bubble {
      max-width: 100%;
      min-width: 0;
    }

    .msg-row.user .bubble {
      background: var(--accent-primary);
      color: #ecf1ee;
      padding: 0.68rem 0.95rem;
      border-radius: var(--radius-md) var(--radius-md) 4px var(--radius-md);
      max-width: 82%;
    }

    .user-text {
      margin: 0;
      font-size: 0.93rem;
      white-space: pre-wrap;
    }

    .msg-row.assistant .bubble {
      flex: 1;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      padding: 0.85rem 1rem;
      border-radius: 4px var(--radius-md) var(--radius-md) var(--radius-md);
    }

    .msg-row.assistant .bubble.error-bubble {
      border-color: var(--danger);
      background: var(--danger-muted);
    }

    .msg-row.assistant .bubble.warning-bubble {
      border-color: var(--warning);
      background: var(--warning-muted);
    }

    .widgets-stack {
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
      margin-top: 0.85rem;
    }

    .citations-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem;
      margin-top: 0.85rem;
      padding-top: 0.65rem;
      border-top: 1px solid var(--border-subtle);
    }

    .cite-label {
      font-family: var(--font-mono);
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--text-secondary);
      margin-right: 0.2rem;
    }

    .cite-pill {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      padding: 0.18rem 0.5rem;
      border-radius: var(--radius-pill);
      background: var(--bg-base);
      border: 1px solid var(--border-subtle);
      color: var(--text-secondary);
    }

    .cite-pill.clickable {
      cursor: pointer;
      color: var(--accent-bright);
    }

    .cite-pill.clickable:hover {
      border-color: var(--accent-bright);
      background: var(--accent-muted);
    }

    .followups-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      margin-top: 0.75rem;
    }

    .followup-chip {
      font-size: 0.78rem;
      padding: 0.3rem 0.65rem;
      border-radius: var(--radius-pill);
      border: 1px solid var(--border-subtle);
      background: var(--bg-elevated);
      color: var(--text-primary);
      cursor: pointer;
    }

    .followup-chip:hover:not(:disabled) {
      border-color: var(--accent-bright);
      color: var(--accent-bright);
    }

    .thinking-card {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.65rem 0.9rem;
      border-radius: var(--radius-md);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-family: var(--font-mono);
      font-size: 0.8rem;
      color: var(--text-secondary);
    }

    .pulse-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #52b788;
      animation: zenoPulse 1.2s ease-in-out infinite;
    }

    @keyframes zenoPulse {
      0%,
      100% {
        opacity: 0.35;
        transform: scale(0.85);
      }
      50% {
        opacity: 1;
        transform: scale(1.2);
      }
    }

    .composer {
      display: flex;
      gap: 0.55rem;
      align-items: flex-end;
      padding: 0.8rem 1rem 0.95rem;
      border-top: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }

    .composer textarea {
      flex: 1;
      resize: none;
      min-height: 42px;
      max-height: 130px;
      padding: 0.6rem 0.8rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      color: var(--text-primary);
      font-size: 0.92rem;
      line-height: 1.45;
    }

    .composer textarea:focus {
      outline: none;
      border-color: var(--accent-bright);
    }

    .send-btn {
      height: 42px;
      padding: 0 1.05rem;
      border-radius: var(--radius-md);
      border: none;
      background: var(--accent-primary);
      color: #ecf1ee;
      font-weight: 600;
      font-size: 0.88rem;
      cursor: pointer;
      transition: background-color 150ms ease;
    }

    .send-btn:hover:not(:disabled) {
      background: var(--accent-bright);
      color: #141816;
    }

    .send-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `,
})
export class ZenoChatCoreComponent {
  @Input() mode: 'drawer' | 'fullscreen' = 'drawer';
  @Output() navigateToContent = new EventEmitter<ZenoNavigationEvent>();

  @ViewChild('scrollHost') private scrollHost?: ElementRef<HTMLDivElement>;

  readonly zeno = inject(ZenoService);
  readonly markdown = inject(MarkdownService);

  readonly starterPrompts = STARTER_PROMPTS;
  draft = '';

  private readonly messageCount = signal(0);

  constructor() {
    effect(() => {
      const count = this.zeno.messages().length + (this.zeno.isThinking() ? 1 : 0);
      if (count !== this.messageCount()) {
        this.messageCount.set(count);
        queueMicrotask(() => this.scrollToBottom());
      }
    });
  }

  submitDraft(): void {
    const text = this.draft.trim();
    if (!text) return;
    this.draft = '';
    void this.zeno.sendMessage(text);
  }

  sendPrompt(prompt: string): void {
    void this.zeno.sendMessage(prompt);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submitDraft();
    }
  }

  isNavigableCitation(cite: ZenoCitation): boolean {
    return Boolean(
      cite.slug && (cite.sourceType === 'project' || cite.sourceType === 'trip' || cite.sourceType === 'life')
    );
  }

  openCitation(cite: ZenoCitation): void {
    if (!cite.slug) return;
    const type = cite.sourceType === 'project' ? 'project' : 'journal';
    this.navigateToContent.emit({ type, slug: cite.slug });
  }

  private scrollToBottom(): void {
    const el = this.scrollHost?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }
}
