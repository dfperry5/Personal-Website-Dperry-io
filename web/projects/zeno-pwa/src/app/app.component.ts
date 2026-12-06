import { Component, OnInit, inject, signal } from '@angular/core';
import {
  ThemeService,
  ZenoChatCoreComponent,
  ZenoNavigationEvent,
  ZenoService,
} from 'zeno-ui';
import { environment } from '../environments/environment';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Component({
  selector: 'zeno-root',
  standalone: true,
  imports: [ZenoChatCoreComponent],
  template: `
    <div class="pwa-shell">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand">
            <span class="emblem" aria-hidden="true">Z</span>
            <div>
              <div class="title">Zeno</div>
              <div class="subtitle">Dylan Perry’s AI</div>
            </div>
          </div>

          <div class="actions">
            @if (canInstall() && !isStandalone()) {
              <button type="button" class="pill-btn install" (click)="triggerInstall()">
                Install App
              </button>
            } @else if (isIosSafari() && !isStandalone()) {
              <button type="button" class="pill-btn install" (click)="iosHintOpen.set(true)">
                Install App
              </button>
            }

            <button
              type="button"
              class="pill-btn"
              (click)="zeno.resetChat()"
              [disabled]="zeno.messages().length === 0"
            >
              New Chat
            </button>

            <button
              type="button"
              class="icon-btn"
              (click)="theme.toggle()"
              [attr.aria-label]="'Switch to ' + (theme.theme() === 'dark' ? 'light' : 'dark') + ' theme'"
              title="Toggle theme"
            >
              {{ theme.theme() === 'dark' ? '☀' : '☾' }}
            </button>

            <a
              [href]="portalUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="portal-link"
            >
              dperry.io ↗
            </a>
          </div>
        </div>
      </header>

      <main class="stage">
        <div class="chat-column">
          <lib-zeno-chat-core
            mode="fullscreen"
            (navigateToContent)="onExternalNavigate($event)"
          />
        </div>
      </main>
    </div>

    @if (iosHintOpen()) {
      <div class="modal-backdrop" (click)="iosHintOpen.set(false)" role="dialog" aria-modal="true">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <header class="modal-head">
            <h3>Install Zeno on iOS</h3>
            <button type="button" class="close-btn" (click)="iosHintOpen.set(false)" aria-label="Close">
              ×
            </button>
          </header>
          <p>Add Zeno to your Home Screen for a full-screen native app experience:</p>
          <ol>
            <li>Tap the <strong>Share</strong> icon in Safari’s toolbar.</li>
            <li>Scroll down and select <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> to launch Zeno anytime.</li>
          </ol>
          <button type="button" class="pill-btn install done-btn" (click)="iosHintOpen.set(false)">
            Got it
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    .pwa-shell {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      background: var(--bg-base);
    }

    .topbar {
      flex-shrink: 0;
      background: var(--glass-bg);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border-subtle);
    }

    .topbar-inner {
      max-width: 52rem;
      margin: 0 auto;
      padding: 0.7rem 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }

    .emblem {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--accent-primary), var(--accent-bright));
      color: #ecf1ee;
      font-weight: 700;
      font-size: 1rem;
      display: grid;
      place-items: center;
    }

    .title {
      font-weight: 600;
      font-size: 0.98rem;
      line-height: 1.15;
    }

    .subtitle {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      color: var(--text-secondary);
    }

    .actions {
      display: flex;
      align-items: center;
      gap: 0.45rem;
    }

    .pill-btn {
      height: 34px;
      padding: 0 0.75rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
    }

    .pill-btn:hover:not(:disabled) {
      border-color: var(--accent-bright);
    }

    .pill-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .pill-btn.install {
      background: var(--accent-primary);
      border-color: var(--accent-primary);
      color: #ecf1ee;
    }

    .pill-btn.install:hover {
      background: var(--accent-bright);
      border-color: var(--accent-bright);
      color: #141816;
    }

    .icon-btn {
      width: 34px;
      height: 34px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-size: 0.95rem;
      cursor: pointer;
    }

    .portal-link {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      color: var(--text-secondary);
      padding: 0 0.35rem;
    }

    .portal-link:hover {
      color: var(--accent-bright);
    }

    .stage {
      flex: 1;
      min-height: 0;
      display: flex;
      justify-content: center;
      overflow: hidden;
    }

    .chat-column {
      width: 100%;
      max-width: 48rem;
      height: 100%;
      display: flex;
      flex-direction: column;
      border-left: 1px solid var(--border-subtle);
      border-right: 1px solid var(--border-subtle);
      background: var(--bg-base);
    }

    @media (max-width: 780px) {
      .chat-column {
        border-left: none;
        border-right: none;
      }
      .portal-link {
        display: none;
      }
    }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: rgba(10, 14, 12, 0.7);
      display: grid;
      place-items: center;
      padding: 1rem;
    }

    .modal-card {
      width: min(380px, 100%);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 1.25rem;
    }

    .modal-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.5rem;
    }

    .modal-head h3 {
      margin: 0;
      font-size: 1.05rem;
    }

    .close-btn {
      background: transparent;
      border: none;
      font-size: 1.3rem;
      color: var(--text-secondary);
      cursor: pointer;
    }

    .modal-card p,
    .modal-card ol {
      font-size: 0.9rem;
      color: var(--text-secondary);
    }

    .modal-card ol {
      padding-left: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      margin-bottom: 1rem;
    }

    .done-btn {
      width: 100%;
    }
  `,
})
export class AppComponent implements OnInit {
  readonly theme = inject(ThemeService);
  readonly zeno = inject(ZenoService);

  readonly portalUrl = environment.portalUrl;
  readonly canInstall = signal(false);
  readonly isStandalone = signal(false);
  readonly isIosSafari = signal(false);
  readonly iosHintOpen = signal(false);

  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  ngOnInit(): void {
    this.detectInstallCapabilities();
    void this.handleSessionHandoff();
  }

  async triggerInstall(): Promise<void> {
    if (!this.deferredPrompt) return;
    await this.deferredPrompt.prompt();
    const choice = await this.deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      this.canInstall.set(false);
    }
    this.deferredPrompt = null;
  }

  /**
   * In standalone Zeno PWA (`zeno.dperry.io`), clicking a Project Card, Trip Card,
   * or Map pin opens `https://dperry.io/projects/:slug` or `/journal/:slug` in a new tab.
   */
  onExternalNavigate(event: ZenoNavigationEvent): void {
    const base = this.portalUrl.replace(/\/$/, '');
    const segment = event.type === 'project' ? 'projects' : 'journal';
    window.open(
      `${base}/${segment}/${encodeURIComponent(event.slug)}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  private detectInstallCapabilities(): void {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    this.isStandalone.set(standalone);

    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    this.isIosSafari.set(isIos && isSafari);

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      this.canInstall.set(true);
    });

    window.addEventListener('appinstalled', () => {
      this.canInstall.set(false);
      this.isStandalone.set(true);
      this.deferredPrompt = null;
    });
  }

  private async handleSessionHandoff(): Promise<void> {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const sessionId = url.searchParams.get('s');
    if (!sessionId) return;

    await this.zeno.hydrateFromSession(sessionId);

    // Clean `?s=...` from the address bar after hydrating
    url.searchParams.delete('s');
    window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
  }
}
