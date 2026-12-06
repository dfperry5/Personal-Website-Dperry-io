import * as logger from 'firebase-functions/logger';
import {
  ai,
  db,
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  FieldValue,
} from '../config/firebase.js';
import type { ZenoCitationSourceType } from '../schemas/zeno.schema.js';
import { chunkText } from './chunker.js';

export type SourceCollectionName = 'projects' | 'journal_posts' | 'knowledge_sources';

export interface IndexDocumentParams {
  sourceCollection: SourceCollectionName;
  sourceId: string;
  sourceType: ZenoCitationSourceType;
  title: string;
  slug?: string;
  content: string;
  metadata?: Record<string, unknown>;
}

const KNOWLEDGE_CHUNKS_COLLECTION = 'knowledge_chunks';
const FIRESTORE_BATCH_LIMIT = 400;

/**
 * Embeds a single text string into a 768-dimensional float vector via Vertex AI `text-embedding-004`.
 */
export async function embedText(text: string): Promise<number[]> {
  const results = await ai.embed({
    embedder: EMBEDDING_MODEL,
    content: text,
  });

  const vector = results[0]?.embedding;
  if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Unexpected embedding vector length: expected ${EMBEDDING_DIMENSIONS}, got ${vector?.length ?? 0}`
    );
  }
  return vector;
}

/**
 * Deletes all `knowledge_chunks` belonging to a given source document.
 */
export async function deleteChunksForSource(
  sourceCollection: SourceCollectionName,
  sourceId: string
): Promise<number> {
  const snapshot = await db
    .collection(KNOWLEDGE_CHUNKS_COLLECTION)
    .where('sourceCollection', '==', sourceCollection)
    .where('sourceId', '==', sourceId)
    .get();

  if (snapshot.empty) {
    return 0;
  }

  let deleted = 0;
  for (let i = 0; i < snapshot.docs.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = db.batch();
    const slice = snapshot.docs.slice(i, i + FIRESTORE_BATCH_LIMIT);
    for (const doc of slice) {
      batch.delete(doc.ref);
      deleted++;
    }
    await batch.commit();
  }

  return deleted;
}

/**
 * Chunks, embeds, and replaces all vector chunks for a source document in `knowledge_chunks`.
 */
export async function indexDocumentChunks(params: IndexDocumentParams): Promise<number> {
  const { sourceCollection, sourceId, sourceType, title, slug, content, metadata = {} } = params;

  const chunks = chunkText(content, { targetTokens: 500, overlapTokens: 80 });

  // Always clear stale chunks first so shrinking documents leave no orphans
  const removed = await deleteChunksForSource(sourceCollection, sourceId);

  if (chunks.length === 0) {
    logger.info('No indexable text produced; cleared existing chunks.', {
      sourceCollection,
      sourceId,
      removed,
    });
    return 0;
  }

  // Embed all chunks (sequentially or small concurrency to respect Vertex AI rate limits)
  const embeddings: number[][] = [];
  for (const chunk of chunks) {
    const vector = await embedText(chunk);
    embeddings.push(vector);
  }

  // Batch upsert new chunks with deterministic IDs
  for (let i = 0; i < chunks.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = db.batch();
    const end = Math.min(i + FIRESTORE_BATCH_LIMIT, chunks.length);

    for (let idx = i; idx < end; idx++) {
      const chunkId = `${sourceCollection}__${sourceId}__${idx}`;
      const docRef = db.collection(KNOWLEDGE_CHUNKS_COLLECTION).doc(chunkId);

      const payload: Record<string, unknown> = {
        sourceCollection,
        sourceId,
        sourceType,
        title,
        chunkIndex: idx,
        text: chunks[idx],
        metadata,
        embedding: FieldValue.vector(embeddings[idx]),
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (slug) {
        payload.slug = slug;
      }

      batch.set(docRef, payload);
    }

    await batch.commit();
  }

  logger.info('Indexed document chunks into knowledge_chunks.', {
    sourceCollection,
    sourceId,
    removed,
    indexed: chunks.length,
  });

  return chunks.length;
}
