import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Storage, getDownloadURL, ref, uploadBytes } from '@angular/fire/storage';
import type {
  JournalPostItem,
  KnowledgeSourceItem,
  ProjectItem,
  ZenoLimitsDoc,
} from 'zeno-ui';

export interface IngestLinkedInResult {
  success: boolean;
  sourceId: string;
  title: string;
  rolesCount: number;
  skillsCount: number;
  rawTextLength: number;
}

@Injectable({
  providedIn: 'root',
})
export class ContentService {
  private readonly firestore = inject(Firestore);
  private readonly storage = inject(Storage);
  private readonly functions = inject(Functions);

  // ---------- Public Portfolio & Journal Queries ----------

  async getPublishedProjects(onlyFeatured = false): Promise<ProjectItem[]> {
    const col = collection(this.firestore, 'projects');
    const q = onlyFeatured
      ? query(
          col,
          where('status', '==', 'published'),
          where('featured', '==', true),
          orderBy('year', 'desc')
        )
      : query(col, where('status', '==', 'published'), orderBy('year', 'desc'));

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ProjectItem) }));
  }

  async getProjectBySlug(slug: string): Promise<ProjectItem | null> {
    const q = query(
      collection(this.firestore, 'projects'),
      where('status', '==', 'published'),
      where('slug', '==', slug),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as ProjectItem) };
  }

  async getPublishedJournalPosts(maxItems?: number): Promise<JournalPostItem[]> {
    const col = collection(this.firestore, 'journal_posts');
    const constraints = [
      where('status', '==', 'published'),
      orderBy('publishedAt', 'desc'),
      ...(maxItems ? [limit(maxItems)] : []),
    ];
    const snap = await getDocs(query(col, ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as JournalPostItem) }));
  }

  async getJournalPostBySlug(slug: string): Promise<JournalPostItem | null> {
    const q = query(
      collection(this.firestore, 'journal_posts'),
      where('status', '==', 'published'),
      where('slug', '==', slug),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as JournalPostItem) };
  }

  // ---------- Owner CMS Queries & Mutations ----------

  async getAllProjectsForAdmin(): Promise<ProjectItem[]> {
    const q = query(collection(this.firestore, 'projects'), orderBy('updatedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ProjectItem) }));
  }

  async getAllJournalPostsForAdmin(): Promise<JournalPostItem[]> {
    const q = query(collection(this.firestore, 'journal_posts'), orderBy('updatedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as JournalPostItem) }));
  }

  async saveProject(project: ProjectItem): Promise<string> {
    const id = project.id?.trim() || project.slug;
    const refDoc = doc(this.firestore, `projects/${id}`);
    const existing = await getDoc(refDoc);

    const payload: Record<string, unknown> = {
      id,
      slug: project.slug,
      title: project.title,
      summary: project.summary,
      bodyMarkdown: project.bodyMarkdown,
      techStack: project.techStack,
      repoUrl: project.repoUrl?.trim() || null,
      liveUrl: project.liveUrl?.trim() || null,
      coverImageUrl: project.coverImageUrl?.trim() || null,
      featured: Boolean(project.featured),
      status: project.status,
      year: Number(project.year),
      updatedAt: serverTimestamp(),
    };

    if (!existing.exists()) {
      payload['createdAt'] = serverTimestamp();
    } else if (existing.data()?.['createdAt']) {
      payload['createdAt'] = existing.data()?.['createdAt'];
    }

    await setDoc(refDoc, payload);
    return id;
  }

  async deleteProject(id: string): Promise<void> {
    await deleteDoc(doc(this.firestore, `projects/${id}`));
  }

  async saveJournalPost(post: JournalPostItem): Promise<string> {
    const id = post.id?.trim() || post.slug;
    const refDoc = doc(this.firestore, `journal_posts/${id}`);
    const existing = await getDoc(refDoc);

    const payload: Record<string, unknown> = {
      id,
      slug: post.slug,
      title: post.title,
      subtitle: post.subtitle ?? '',
      category: post.category,
      tags: post.tags ?? [],
      bodyMarkdown: post.bodyMarkdown ?? '',
      coverImageUrl: post.coverImageUrl?.trim() || null,
      gallery: post.gallery && post.gallery.length > 0 ? post.gallery : null,
      tripMeta: post.tripMeta ?? null,
      status: post.status,
      updatedAt: serverTimestamp(),
    };

    if (!existing.exists()) {
      payload['createdAt'] = serverTimestamp();
    } else if (existing.data()?.['createdAt']) {
      payload['createdAt'] = existing.data()?.['createdAt'];
    }

    if (post.status === 'published') {
      payload['publishedAt'] = existing.data()?.['publishedAt'] ?? serverTimestamp();
    } else if (existing.data()?.['publishedAt']) {
      payload['publishedAt'] = existing.data()?.['publishedAt'];
    }

    await setDoc(refDoc, payload);
    return id;
  }

  async deleteJournalPost(id: string): Promise<void> {
    await deleteDoc(doc(this.firestore, `journal_posts/${id}`));
  }

  async uploadMediaFile(
    targetCollection: 'projects' | 'journal_posts',
    docId: string,
    file: File
  ): Promise<string> {
    const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
    const storagePath = `media/${targetCollection}/${docId}/${Date.now()}_${safeName}`;
    const storageRef = ref(this.storage, storagePath);
    await uploadBytes(storageRef, file, {
      contentType: file.type || 'image/jpeg',
    });
    return getDownloadURL(storageRef);
  }

  // ---------- Zeno Knowledge Base & Limits ----------

  async getAllKnowledgeSources(): Promise<KnowledgeSourceItem[]> {
    const snap = await getDocs(collection(this.firestore, 'knowledge_sources'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as KnowledgeSourceItem) }));
  }

  async saveKnowledgeSource(source: KnowledgeSourceItem): Promise<void> {
    const id = source.id?.trim() || 'persona';
    const refDoc = doc(this.firestore, `knowledge_sources/${id}`);
    const existing = await getDoc(refDoc);

    const payload: Record<string, unknown> = {
      id,
      type: source.type || 'persona',
      title: source.title,
      rawText: source.rawText,
      updatedAt: serverTimestamp(),
    };
    if (source.structuredData) {
      payload['structuredData'] = source.structuredData;
    }
    if (!existing.exists()) {
      payload['createdAt'] = serverTimestamp();
    } else if (existing.data()?.['createdAt']) {
      payload['createdAt'] = existing.data()?.['createdAt'];
    }

    await setDoc(refDoc, payload);
  }

  async ingestLinkedIn(input: {
    pdfBase64?: string;
    rawText?: string;
    title?: string;
  }): Promise<IngestLinkedInResult> {
    const callable = httpsCallable<typeof input, IngestLinkedInResult>(
      this.functions,
      'ingestLinkedInProfile'
    );
    const res = await callable(input);
    return res.data;
  }

  async getZenoLimits(): Promise<ZenoLimitsDoc> {
    const snap = await getDoc(doc(this.firestore, 'config/zeno_limits'));
    if (!snap.exists()) {
      return {
        enabled: true,
        dailyLimit: 500,
        hourlyPerVisitorLimit: 15,
        dailyPerVisitorLimit: 40,
      };
    }
    return snap.data() as ZenoLimitsDoc;
  }

  async saveZenoLimits(limits: ZenoLimitsDoc): Promise<void> {
    const payload: Record<string, unknown> = {
      enabled: Boolean(limits.enabled),
      updatedAt: serverTimestamp(),
    };
    if (typeof limits.dailyLimit === 'number') payload['dailyLimit'] = limits.dailyLimit;
    if (typeof limits.hourlyPerVisitorLimit === 'number') {
      payload['hourlyPerVisitorLimit'] = limits.hourlyPerVisitorLimit;
    }
    if (typeof limits.dailyPerVisitorLimit === 'number') {
      payload['dailyPerVisitorLimit'] = limits.dailyPerVisitorLimit;
    }
    if (limits.pauseMessage !== undefined) payload['pauseMessage'] = limits.pauseMessage;
    if (limits.reason !== undefined) payload['reason'] = limits.reason;

    await setDoc(doc(this.firestore, 'config/zeno_limits'), payload, { merge: true });
  }

  async reindexAllPublishedContent(): Promise<number> {
    let touched = 0;
    const [projects, posts, sources] = await Promise.all([
      this.getAllProjectsForAdmin(),
      this.getAllJournalPostsForAdmin(),
      this.getAllKnowledgeSources(),
    ]);

    for (const p of projects) {
      if (p.status === 'published' && p.id) {
        await this.saveProject(p);
        touched++;
      }
    }
    for (const post of posts) {
      if (post.status === 'published' && post.id) {
        await this.saveJournalPost(post);
        touched++;
      }
    }
    for (const src of sources) {
      if (src.id) {
        await this.saveKnowledgeSource(src);
        touched++;
      }
    }
    return touched;
  }
}
