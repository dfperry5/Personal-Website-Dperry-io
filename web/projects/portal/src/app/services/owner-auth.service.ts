import { Injectable, inject, signal } from '@angular/core';
import {
  Auth,
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from '@angular/fire/auth';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';

@Injectable({
  providedIn: 'root',
})
export class OwnerAuthService {
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);

  readonly user = signal<User | null>(null);
  readonly isOwner = signal(false);
  readonly authReady = signal(false);
  readonly error = signal<string | null>(null);

  private readonly readyPromise: Promise<void>;

  constructor() {
    let resolveReady!: () => void;
    this.readyPromise = new Promise<void>((res) => {
      resolveReady = res;
    });

    onAuthStateChanged(this.auth, async (currentUser) => {
      this.user.set(currentUser);
      if (currentUser) {
        const verified = await this.verifyOwnerUid(currentUser.uid);
        this.isOwner.set(verified);
      } else {
        this.isOwner.set(false);
      }
      if (!this.authReady()) {
        this.authReady.set(true);
        resolveReady();
      }
    });
  }

  async waitForOwnerCheck(): Promise<boolean> {
    await this.readyPromise;
    return this.isOwner();
  }

  async signInWithEmail(email: string, password: string): Promise<boolean> {
    this.error.set(null);
    try {
      const cred = await signInWithEmailAndPassword(this.auth, email.trim(), password);
      const verified = await this.verifyOwnerUid(cred.user.uid);
      this.isOwner.set(verified);
      if (!verified) {
        await signOut(this.auth);
        this.error.set('This account is not authorized as the site owner.');
        return false;
      }
      return true;
    } catch (err: unknown) {
      this.error.set(err instanceof Error ? err.message : 'Sign-in failed.');
      return false;
    }
  }

  async signInWithGoogle(): Promise<boolean> {
    this.error.set(null);
    try {
      const cred = await signInWithPopup(this.auth, new GoogleAuthProvider());
      const verified = await this.verifyOwnerUid(cred.user.uid);
      this.isOwner.set(verified);
      if (!verified) {
        await signOut(this.auth);
        this.error.set('This Google account does not match config/owner.uid.');
        return false;
      }
      return true;
    } catch (err: unknown) {
      this.error.set(err instanceof Error ? err.message : 'Google sign-in failed.');
      return false;
    }
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
    this.isOwner.set(false);
  }

  private async verifyOwnerUid(uid: string): Promise<boolean> {
    try {
      const snap = await getDoc(doc(this.firestore, 'config/owner'));
      return snap.exists() && snap.data()?.['uid'] === uid;
    } catch {
      return false;
    }
  }
}
