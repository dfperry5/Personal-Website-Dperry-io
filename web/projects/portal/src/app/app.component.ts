import { Component, HostListener, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from 'zeno-ui';
import { ZenoDrawerComponent } from './components/zeno-drawer.component';
import { DrawerStateService } from './services/drawer-state.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ZenoDrawerComponent],
  template: `
    <header class="navbar">
      <div class="nav-inner">
        <a routerLink="/" class="wordmark">
          <span class="dot" aria-hidden="true"></span>
          dperry.io
        </a>

        <nav class="nav-links" aria-label="Primary">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">About</a>
          <a routerLink="/projects" routerLinkActive="active">Projects</a>
          <a routerLink="/journal" routerLinkActive="active">Journal</a>
        </nav>

        <div class="nav-actions">
          <button
            type="button"
            class="theme-btn"
            (click)="theme.toggle()"
            [attr.aria-label]="'Switch to ' + (theme.theme() === 'dark' ? 'light' : 'dark') + ' theme'"
            title="Toggle Dark / Light theme"
          >
            {{ theme.theme() === 'dark' ? '☀' : '☾' }}
          </button>

          <button type="button" class="zeno-trigger" (click)="drawer.toggle()">
            <span>Ask Zeno</span>
            <kbd>⌘K</kbd>
          </button>
        </div>
      </div>
    </header>

    <main class="main-stage">
      <router-outlet />
    </main>

    <footer class="site-footer">
      <div class="footer-inner">
        <span>© {{ year }} Dylan Perry</span>
        <div class="footer-links">
          <a href="https://zeno.dperry.io" target="_blank" rel="noopener noreferrer">zeno.dperry.io ↗</a>
          <a routerLink="/admin">Admin</a>
        </div>
      </div>
    </footer>

    <!-- Persistent root-level Zeno Slide-Over Drawer -->
    <app-zeno-drawer [open]="drawer.isOpen()" (closeDrawer)="drawer.close()" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }

    .navbar {
      position: sticky;
      top: 0;
      z-index: 400;
      background: var(--glass-bg);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border-subtle);
    }

    .nav-inner {
      max-width: 1080px;
      margin: 0 auto;
      padding: 0.75rem 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .wordmark {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-family: var(--font-mono);
      font-weight: 600;
      font-size: 0.95rem;
      color: var(--text-primary);
      text-decoration: none;
    }

    .wordmark:hover {
      text-decoration: none;
      color: var(--accent-bright);
    }

    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--accent-bright);
    }

    .nav-links {
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }

    .nav-links a {
      font-size: 0.9rem;
      font-weight: 500;
      color: var(--text-secondary);
      text-decoration: none;
      padding: 0.25rem 0;
      border-bottom: 2px solid transparent;
    }

    .nav-links a:hover,
    .nav-links a.active {
      color: var(--text-primary);
      border-bottom-color: var(--accent-bright);
    }

    .nav-actions {
      display: flex;
      align-items: center;
      gap: 0.55rem;
    }

    .theme-btn {
      width: 36px;
      height: 36px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-size: 1rem;
      cursor: pointer;
    }

    .theme-btn:hover {
      border-color: var(--accent-bright);
    }

    .zeno-trigger {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      height: 36px;
      padding: 0 0.85rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--accent-primary);
      background: var(--accent-primary);
      color: #ecf1ee;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 150ms ease, color 150ms ease;
    }

    .zeno-trigger:hover {
      background: var(--accent-bright);
      border-color: var(--accent-bright);
      color: #141816;
    }

    .zeno-trigger kbd {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: rgba(255, 255, 255, 0.16);
    }

    .main-stage {
      flex: 1;
    }

    .site-footer {
      border-top: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }

    .footer-inner {
      max-width: 1080px;
      margin: 0 auto;
      padding: 1.25rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--text-secondary);
    }

    .footer-links {
      display: flex;
      gap: 1.25rem;
    }

    @media (max-width: 600px) {
      .nav-links {
        gap: 0.75rem;
      }
      .zeno-trigger kbd {
        display: none;
      }
    }
  `,
})
export class AppComponent {
  readonly theme = inject(ThemeService);
  readonly drawer = inject(DrawerStateService);
  readonly year = new Date().getFullYear();

  @HostListener('window:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.drawer.toggle();
    } else if (event.key === 'Escape' && this.drawer.isOpen()) {
      this.drawer.close();
    }
  }
}
