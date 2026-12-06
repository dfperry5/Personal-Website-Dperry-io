import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore,
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import type {
  ZenoChatMessage,
  ZenoChatTurn,
  ZenoResponse,
} from '../models/zeno.models';

interface AskZenoPayload {
  message: string;
  history: ZenoChatTurn[];
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable({
  providedIn: 'root',
})
export class ZenoService {
  private readonly functions = inject(Functions);
  private readonly firestore = inject(Firestore);

  readonly messages = signal<ZenoChatMessage[]>([]);
  readonly isThinking = signal(false);
  readonly isHandingOff = signal(false);
  readonly handoffNotice = signal<string | null>(null);

  async sendMessage(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text || this.isThinking()) {
      return;
    }

    const userMsg: ZenoChatMessage = {
      id: this.generateId(),
      role: 'user',
      markdown: text,
      timestamp: Date.now(),
    };

    const history: ZenoChatTurn[] = this.messages()
      .filter((m) => !m.error)
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.markdown,
      }));

    this.messages.update((list) => [...list, userMsg]);
    this.isThinking.set(true);

    try {
      const callable = httpsCallable<AskZenoPayload, ZenoResponse>(
        this.functions,
        'askZeno'
      );
      const result = await callable({ message: text, history });
      const data = result.data;

      const assistantMsg: ZenoChatMessage = {
        id: data.messageId || this.generateId(),
        role: 'assistant',
        markdown: data.replyMarkdown,
        widgets: data.widgets ?? [],
        suggestedFollowUps: data.suggestedFollowUps ?? [],
        citations: data.citations ?? [],
        timestamp: Date.now(),
      };

      this.messages.update((list) => [...list, assistantMsg]);
    } catch (err: unknown) {
      const classified = this.classifyError(err);
      const errorMsg: ZenoChatMessage = {
        id: this.generateId(),
        role: 'assistant',
        markdown: classified.text,
        timestamp: Date.now(),
        error: classified,
      };
      this.messages.update((list) => [...list, errorMsg]);
    } finally {
      this.isThinking.set(false);
    }
  }

  resetChat(): void {
    this.messages.set([]);
    this.handoffNotice.set(null);
  }

  /**
   * Snapshots the current conversation to `zeno_sessions/{sessionId}` (24h TTL)
   * so the user can seamlessly continue on `zeno.dperry.io/?s={sessionId}`.
   */
  async createHandoffSession(): Promise<string> {
    const sessionId = this.generateSessionId();
    const currentMessages = this.messages().slice(-50).map((m) => ({
      id: m.id,
      role: m.role,
      markdown: m.markdown,
      widgets: m.widgets ?? [],
      suggestedFollowUps: m.suggestedFollowUps ?? [],
      citations: m.citations ?? [],
      timestamp: m.timestamp,
    }));

    this.isHandingOff.set(true);
    try {
      const ref = doc(this.firestore, `zeno_sessions/${sessionId}`);
      await setDoc(ref, {
        messages: currentMessages,
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + SESSION_TTL_MS),
      });
      return sessionId;
    } finally {
      this.isHandingOff.set(false);
    }
  }

  /**
   * Hydrates chat state from `zeno_sessions/{sessionId}` when opened via `?s={sessionId}`.
   */
  async hydrateFromSession(sessionId: string): Promise<boolean> {
    const cleanId = sessionId.trim();
    if (!cleanId || cleanId.length < 16 || cleanId.length > 128) {
      return false;
    }

    try {
      const ref = doc(this.firestore, `zeno_sessions/${cleanId}`);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        this.handoffNotice.set('That Zeno session link has expired or could not be found.');
        return false;
      }

      const data = snap.data() as { messages?: ZenoChatMessage[] };
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        this.messages.set(data.messages);
        this.handoffNotice.set('Continued your conversation from dperry.io.');
        setTimeout(() => this.handoffNotice.set(null), 5000);
        return true;
      }
      return false;
    } catch {
      this.handoffNotice.set('Could not restore the handed-off Zeno session.');
      return false;
    }
  }

  private classifyError(err: unknown): NonNullable<ZenoChatMessage['error']> {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const message =
      typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : '';

    if (code.includes('resource-exhausted') || message.includes('429')) {
      return {
        kind: 'rate_limit',
        text:
          message ||
          'You’ve reached the temporary rate limit for Zeno. Take a breather and try again soon!',
      };
    }

    if (
      code.includes('unauthenticated') ||
      code.includes('failed-precondition') ||
      message.toLowerCase().includes('app check')
    ) {
      return {
        kind: 'app_check',
        text: 'App Check verification could not be completed. Please refresh the page and try again.',
      };
    }

    if (message.toLowerCase().includes('resting') || code.includes('unavailable')) {
      return {
        kind: 'paused',
        text:
          message ||
          'Zeno is resting right now to stay within its monthly budget. Browse Dylan’s projects and journal in the meantime!',
      };
    }

    return {
      kind: 'generic',
      text: 'Zeno couldn’t reach the backend just now. Please try again in a moment.',
    };
  }

  private generateId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  private generateSessionId(): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const bytes = new Uint8Array(24);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
}
