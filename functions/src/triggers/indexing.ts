import * as logger from 'firebase-functions/logger';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { deleteChunksForSource, indexDocumentChunks } from '../utils/indexer.js';

const TRIGGER_OPTIONS = {
  region: 'us-central1' as const,
  memory: '512MiB' as const,
  timeoutSeconds: 120,
  maxInstances: 5,
};

interface ProjectDoc {
  slug?: string;
  title?: string;
  summary?: string;
  bodyMarkdown?: string;
  techStack?: string[];
  repoUrl?: string;
  liveUrl?: string;
  coverImageUrl?: string;
  featured?: boolean;
  status?: string;
  year?: number;
}

interface TripMeta {
  country?: string;
  region?: string;
  lat?: number;
  lng?: number;
  dates?: string;
  distanceMiles?: number;
}

interface GalleryPhoto {
  url?: string;
  caption?: string;
  location?: string;
}

interface JournalPostDoc {
  slug?: string;
  title?: string;
  subtitle?: string;
  category?: string;
  tags?: string[];
  bodyMarkdown?: string;
  coverImageUrl?: string;
  gallery?: GalleryPhoto[];
  tripMeta?: TripMeta;
  status?: string;
}

interface KnowledgeSourceDoc {
  type?: string;
  title?: string;
  rawText?: string;
  structuredData?: Record<string, unknown>;
}

/**
 * Auto-indexes published projects into `knowledge_chunks` and removes chunks on unpublish/delete.
 */
export const onProjectWrite = onDocumentWritten(
  { document: 'projects/{projectId}', ...TRIGGER_OPTIONS },
  async (event) => {
    const projectId = event.params.projectId;
    const afterSnap = event.data?.after;

    if (!afterSnap?.exists) {
      const removed = await deleteChunksForSource('projects', projectId);
      logger.info('Deleted chunks for removed project.', { projectId, removed });
      return;
    }

    const project = afterSnap.data() as ProjectDoc;
    if (project.status !== 'published') {
      const removed = await deleteChunksForSource('projects', projectId);
      logger.info('Deleted chunks for unpublished project.', {
        projectId,
        status: project.status,
        removed,
      });
      return;
    }

    const title = project.title?.trim() || projectId;
    const techStack = Array.isArray(project.techStack) ? project.techStack : [];
    const lines = [
      `Project: ${title}`,
      project.year ? `Year: ${project.year}` : '',
      project.summary ? `Summary: ${project.summary}` : '',
      techStack.length > 0 ? `Tech Stack: ${techStack.join(', ')}` : '',
      project.repoUrl ? `Repository URL: ${project.repoUrl}` : '',
      project.liveUrl ? `Live URL: ${project.liveUrl}` : '',
      project.bodyMarkdown ? `\n${project.bodyMarkdown}` : '',
    ].filter(Boolean);

    const metadata: Record<string, unknown> = {
      slug: project.slug ?? projectId,
      summary: project.summary ?? '',
      techStack,
      year: project.year ?? null,
      featured: Boolean(project.featured),
    };
    if (project.repoUrl) metadata.repoUrl = project.repoUrl;
    if (project.liveUrl) metadata.liveUrl = project.liveUrl;
    if (project.coverImageUrl) metadata.coverImageUrl = project.coverImageUrl;

    await indexDocumentChunks({
      sourceCollection: 'projects',
      sourceId: projectId,
      sourceType: 'project',
      title,
      slug: project.slug,
      content: lines.join('\n'),
      metadata,
    });
  }
);

/**
 * Auto-indexes published journal posts into `knowledge_chunks`, preserving `tripMeta`,
 * `coverImageUrl`, and `gallery` metadata for Trip Cards, Trip Maps, and Photo Carousels.
 */
export const onJournalPostWrite = onDocumentWritten(
  { document: 'journal_posts/{postId}', ...TRIGGER_OPTIONS },
  async (event) => {
    const postId = event.params.postId;
    const afterSnap = event.data?.after;

    if (!afterSnap?.exists) {
      const removed = await deleteChunksForSource('journal_posts', postId);
      logger.info('Deleted chunks for removed journal post.', { postId, removed });
      return;
    }

    const post = afterSnap.data() as JournalPostDoc;
    if (post.status !== 'published') {
      const removed = await deleteChunksForSource('journal_posts', postId);
      logger.info('Deleted chunks for unpublished journal post.', {
        postId,
        status: post.status,
        removed,
      });
      return;
    }

    const title = post.title?.trim() || postId;
    const category = post.category ?? 'life';
    const sourceType = category === 'travel' ? 'trip' : 'life';
    const tags = Array.isArray(post.tags) ? post.tags : [];
    const tripMeta = post.tripMeta;
    const gallery = Array.isArray(post.gallery) ? post.gallery : [];

    const lines = [
      `Journal Post: ${title}`,
      post.subtitle ? `Subtitle: ${post.subtitle}` : '',
      `Category: ${category}`,
      tags.length > 0 ? `Tags: ${tags.join(', ')}` : '',
      tripMeta?.country ? `Country: ${tripMeta.country}` : '',
      tripMeta?.region ? `Region: ${tripMeta.region}` : '',
      tripMeta?.dates ? `Dates: ${tripMeta.dates}` : '',
      typeof tripMeta?.distanceMiles === 'number'
        ? `Distance: ${tripMeta.distanceMiles} miles`
        : '',
      typeof tripMeta?.lat === 'number' && typeof tripMeta?.lng === 'number'
        ? `Coordinates: ${tripMeta.lat}, ${tripMeta.lng}`
        : '',
      gallery.length > 0
        ? `Photos:\n${gallery
            .map(
              (p) =>
                `- ${p.caption ?? 'Photo'}${p.location ? ` (${p.location})` : ''}: ${p.url ?? ''}`
            )
            .join('\n')}`
        : '',
      post.bodyMarkdown ? `\n${post.bodyMarkdown}` : '',
    ].filter(Boolean);

    const metadata: Record<string, unknown> = {
      slug: post.slug ?? postId,
      category,
      tags,
    };
    if (post.subtitle) metadata.subtitle = post.subtitle;
    if (post.coverImageUrl) metadata.coverImageUrl = post.coverImageUrl;
    if (gallery.length > 0) metadata.gallery = gallery;
    if (tripMeta) {
      metadata.tripMeta = tripMeta;
      if (typeof tripMeta.lat === 'number') metadata.lat = tripMeta.lat;
      if (typeof tripMeta.lng === 'number') metadata.lng = tripMeta.lng;
      if (tripMeta.country) metadata.country = tripMeta.country;
      if (tripMeta.region) metadata.region = tripMeta.region;
      if (tripMeta.dates) metadata.dates = tripMeta.dates;
    }

    await indexDocumentChunks({
      sourceCollection: 'journal_posts',
      sourceId: postId,
      sourceType,
      title,
      slug: post.slug,
      content: lines.join('\n'),
      metadata,
    });
  }
);

/**
 * Auto-indexes persona docs, FAQs, quick notes, and parsed LinkedIn data into `knowledge_chunks`.
 */
export const onKnowledgeSourceWrite = onDocumentWritten(
  { document: 'knowledge_sources/{sourceId}', ...TRIGGER_OPTIONS },
  async (event) => {
    const sourceId = event.params.sourceId;
    const afterSnap = event.data?.after;

    if (!afterSnap?.exists) {
      const removed = await deleteChunksForSource('knowledge_sources', sourceId);
      logger.info('Deleted chunks for removed knowledge source.', { sourceId, removed });
      return;
    }

    const source = afterSnap.data() as KnowledgeSourceDoc;
    const title = source.title?.trim() || sourceId;
    const sourceType = source.type === 'linkedin' ? 'linkedin' : 'persona';

    const sections: string[] = [`Knowledge Source: ${title}`];
    if (source.type) {
      sections.push(`Type: ${source.type}`);
    }
    if (source.rawText?.trim()) {
      sections.push(`\n${source.rawText.trim()}`);
    }
    if (source.structuredData && Object.keys(source.structuredData).length > 0) {
      sections.push(`\nStructured Data:\n${JSON.stringify(source.structuredData, null, 2)}`);
    }

    const metadata: Record<string, unknown> = {
      type: source.type ?? 'persona',
    };
    if (source.structuredData) {
      metadata.structuredData = source.structuredData;
    }

    await indexDocumentChunks({
      sourceCollection: 'knowledge_sources',
      sourceId,
      sourceType,
      title,
      content: sections.join('\n'),
      metadata,
    });
  }
);
