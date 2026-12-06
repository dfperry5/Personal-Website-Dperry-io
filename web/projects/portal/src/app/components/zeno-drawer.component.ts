import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  ZenoChatCoreComponent,
  ZenoNavigationEvent,
  ZenoService,
} from 'zeno-ui';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-zeno-drawer',
  standalone: true,
  imports: [ZenoChatCoreComponent],
  template: `
    @if (open) {
      <div class="drawer-backdrop" (click)="closeDrawer.emit()" aria-hidden="true"></div>
    }

    <aside
      class="drawer-panel"
      [class.open]="open"
      role="dialog"
      aria-label="Zeno AI Assistant"
      [attr.aria-hidden]="!open"
    >
      <header class="drawer-header">
        <div class="brand">
          <span class="badge-z">Z</span>
          <div>
            <div class="name">Zeno</div>
            <div class="sub">Dylan’s AI Twin</div>
          </div>
        </div>

        <div class="header-actions">
          @if (zeno.messages().length > 0) {
            <button
              type="button"
              class="icon-btn"
              (click)="zeno.resetChat()"
              title="Start a new chat"
            >
              New
            </button>
          }
          <button
            type="button"
            class="handoff-btn"
            (click)="openInStandaloneZeno()"
            [disabled]="zeno.isHandingOff()"
            title="Open this conversation in standalone Zeno (zeno.dperry.io)"
          >
            {{ zeno.isHandingOff() ? 'Opening…' : 'Open in Zeno ↗' }}
          </button>
          <button
            type="button"
            class="icon-btn close"
            (click)="closeDrawer.emit()"
            aria-label="Close Zeno drawer"
          >
            ×
          </button>
        </div>
      </header>

      <div class="drawer-body">
        <lib-zeno-chat-core
          mode="drawer"
          (navigateToContent)="onNavigateToContent($event)"
        />
      </div>
    </aside>
  `,
  styles: `
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 900;
      background: rgba(10, 14, 12, 0.45);
      backdrop-filter: blur(2px);
    }

    .drawer-panel {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      z-index: 950;
      width: min(460px, 100vw);
      background: var(--bg-surface);
      border-left: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-drawer);
      display: flex;
      flex-direction: column;
      transform: translateX(100%);
      transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
      pointer-events: none;
    }

    .drawer-panel.open {
      transform: translateX(0);
      pointer-events: auto;
    }

    .drawer-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding: 0.85rem 1rem;
      border-bottom: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }

    .badge-z {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: linear-gradient(135deg, var(--accent-primary), var(--accent-bright));
      color: #ecf1ee;
      font-weight: 700;
      display: grid;
      place-items: center;
    }

    .name {
      font-weight: 600;
      font-size: 0.95rem;
      line-height: 1.15;
    }

    .sub {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      color: var(--text-secondary);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    .handoff-btn {
      font-family: var(--font-mono);
      font-size: 0.74rem;
      padding: 0.35rem 0.65rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--accent-bright);
      background: var(--accent-muted);
      color: var(--accent-bright);
      cursor: pointer;
    }

    .handoff-btn:hover:not(:disabled) {
      background: var(--accent-primary);
      border-color: var(--accent-primary);
      color: #ecf1ee;
    }

    .icon-btn {
      font-family: var(--font-mono);
      font-size: 0.74rem;
      padding: 0.35rem 0.6rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      color: var(--text-secondary);
      cursor: pointer;
    }

    .icon-btn:hover {
      border-color: var(--accent-bright);
      color: var(--text-primary);
    }

    .icon-btn.close {
      font-size: 1.15rem;
      line-height: 1;
      padding: 0.25rem 0.55rem;
    }

    .drawer-body {
      flex: 1;
      min-height: 0;
      background: var(--bg-base);
    }
  `,
})
export class ZenoDrawerComponent {
  @Input() open = false;
  @Output() closeDrawer = new EventEmitter<void>();

  readonly zeno = inject(ZenoService);
  private readonly router = inject(Router);

  /**
   * In `portal` (drawer mode), clicking a Project Card, Trip Card, or Map pin routes the
   * background Angular Router while keeping the drawer open (Spec 03 §3).
   */
  onNavigateToContent(event: ZenoNavigationEvent): void {
    const target = event.type === 'project' ? ['/projects', event.slug] : ['/journal', event.slug];
    void this.router.navigate(target);
  }

  /**
   * Snapshots active chat thread into `zeno_sessions/{sessionId}` and opens
   * `https://zeno.dperry.io/?s={sessionId}` in a new tab.
   */
  async openInStandaloneZeno(): Promise<void> {
    const baseUrl = environment.zenoPwaUrl.replace(/\/$/, '');
    if (this.zeno.messages().length === 0) {
      window.open(baseUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    try {
      const sessionId = await this.zeno.createHandoffSession();
      window.open(`${baseUrl}/?s=${encodeURIComponent(sessionId)}`, '_blank', 'noopener,noreferrer');
    } catch {
      window.open(baseUrl, '_blank', 'noopener,noreferrer');
    }
  }
}
