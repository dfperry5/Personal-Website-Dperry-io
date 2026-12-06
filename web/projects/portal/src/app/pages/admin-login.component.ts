import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { OwnerAuthService } from '../services/owner-auth.service';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="login-wrap">
      <div class="surface-card login-card">
        <span class="mono-label">OWNER CMS</span>
        <h1>Sign in to dperry.io</h1>
        <p class="sub">
          Locked to the single authorized owner UID in <code>config/owner</code>.
        </p>

        @if (ownerAuth.error(); as err) {
          <div class="error-box" role="alert">{{ err }}</div>
        }

        <form (ngSubmit)="submitEmail()" class="login-form">
          <label>
            <span>Email</span>
            <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" />
          </label>
          <label>
            <span>Password</span>
            <input
              type="password"
              name="password"
              [(ngModel)]="password"
              required
              autocomplete="current-password"
            />
          </label>
          <button type="submit" class="btn primary full" [disabled]="busy()">
            {{ busy() ? 'Verifying…' : 'Sign in with Email' }}
          </button>
        </form>

        <div class="divider"><span>or</span></div>

        <button type="button" class="btn full" (click)="signInGoogle()" [disabled]="busy()">
          Continue with Google
        </button>

        <a routerLink="/" class="back">← Return to dperry.io</a>
      </div>
    </div>
  `,
  styles: `
    .login-wrap {
      min-height: calc(100vh - 140px);
      display: grid;
      place-items: center;
      padding: 2rem 1rem;
    }

    .login-card {
      width: min(420px, 100%);
      padding: 2rem;
    }

    h1 {
      margin: 0.45rem 0 0.4rem;
      font-size: 1.5rem;
      letter-spacing: -0.02em;
    }

    .sub {
      margin: 0 0 1.25rem;
      font-size: 0.88rem;
      color: var(--text-secondary);
    }

    .error-box {
      padding: 0.7rem 0.85rem;
      margin-bottom: 1rem;
      border-radius: var(--radius-sm);
      background: var(--danger-muted);
      border: 1px solid var(--danger);
      color: var(--danger);
      font-size: 0.85rem;
    }

    .login-form {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    label {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.84rem;
      color: var(--text-secondary);
    }

    input {
      padding: 0.6rem 0.75rem;
      border-radius: var(--radius-sm);
      border: 1px solid var(--border-subtle);
      background: var(--bg-base);
      color: var(--text-primary);
    }

    .full {
      width: 100%;
    }

    .divider {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin: 1.1rem 0;
      color: var(--text-secondary);
      font-size: 0.78rem;
    }

    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--border-subtle);
    }

    .back {
      display: block;
      margin-top: 1.25rem;
      text-align: center;
      font-family: var(--font-mono);
      font-size: 0.78rem;
    }
  `,
})
export class AdminLoginComponent {
  readonly ownerAuth = inject(OwnerAuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  readonly busy = signal(false);

  async submitEmail(): Promise<void> {
    this.busy.set(true);
    try {
      const ok = await this.ownerAuth.signInWithEmail(this.email, this.password);
      if (ok) {
        void this.router.navigate(['/admin']);
      }
    } finally {
      this.busy.set(false);
    }
  }

  async signInGoogle(): Promise<void> {
    this.busy.set(true);
    try {
      const ok = await this.ownerAuth.signInWithGoogle();
      if (ok) {
        void this.router.navigate(['/admin']);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
