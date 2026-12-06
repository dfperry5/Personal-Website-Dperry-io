import { randomUUID } from 'node:crypto';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import type { MessageData } from 'genkit';
import { ai, CHAT_MODEL, db } from '../config/firebase.js';
import {
  AskZenoInputSchema,
  ZenoModelOutputSchema,
  ZenoResponseSchema,
  type ZenoResponse,
} from '../schemas/zeno.schema.js';
import { embedText } from '../utils/indexer.js';
import { checkAndConsumeZenoRateLimit } from '../utils/rateLimit.js';

interface RetrievedChunk {
  sourceCollection: string;
  sourceId: string;
  sourceType: 'project' | 'trip' | 'life' | 'linkedin' | 'persona';
  title: string;
  slug?: string;
  text: string;
  metadata?: Record<string, unknown>;
}

const MAX_HISTORY_MESSAGES = 12; // Last 6 user + assistant turns
const KNN_LIMIT = 8;

function buildSystemPrompt(personaText: string, chunks: RetrievedChunk[]): string {
  const formattedChunks =
    chunks.length > 0
      ? chunks
          .map((chunk, i) => {
            const metaString =
              chunk.metadata && Object.keys(chunk.metadata).length > 0
                ? `\nMetadata: ${JSON.stringify(chunk.metadata)}`
                : '';
            return [
              `[Source ${i + 1}]`,
              `Title: ${chunk.title}`,
              `Type: ${chunk.sourceType}`,
              chunk.slug ? `Slug: ${chunk.slug}` : '',
              metaString.trim(),
              `Content:\n${chunk.text}`,
            ]
              .filter(Boolean)
              .join('\n');
          })
          .join('\n\n---\n\n')
      : 'No matching indexed knowledge chunks were found for this query.';

  return [
    'You are Zeno, Dylan Perry’s AI digital twin on dperry.io and zeno.dperry.io.',
    'Speak in first person as Zeno (representing Dylan warmly, clearly, groundedly, with light wit and conciseness).',
    '',
    'STRICT GROUNDING RULES:',
    '- NEVER invent, fabricate, or guess projects, trips, dates, coordinates (lat/lng), image URLs, repo URLs, live URLs, job roles, or metrics that are not explicitly present in the Persona Context or Retrieved Knowledge below.',
    '- If the user asks about something not covered in the retrieved context, say so honestly and offer related topics you DO know about.',
    '- Keep `replyMarkdown` concise, readable, and conversational. Avoid repeating every detail already displayed inside attached UI widgets.',
    '',
    'GENERATIVE UI WIDGET GUIDELINES:',
    'Actively attach relevant structured `widgets` ONLY when backed by retrieved context:',
    '- `project_card`: When discussing specific engineering projects (use exact slug, title, summary, techStack, year, repoUrl, liveUrl).',
    '- `trip_card`: When highlighting specific travel journal posts (use exact slug, title, location, dates, excerpt, coverImageUrl).',
    '- `trip_map`: When mapping one or more trips (ONLY include pins with exact numeric `lat` and `lng` from retrieved `tripMeta`).',
    '- `photo_carousel`: When showing travel/journal photography (ONLY include exact `url`s from retrieved `gallery` or `coverImageUrl`).',
    '- `career_timeline`: When walking through career roles/experience from LinkedIn/persona data.',
    '- `skills_chart`: When summarizing skills or technical strengths (values 0-100).',
    '- `comparison_table`: When comparing technologies, projects, trips, or trade-offs.',
    '- If no widget adds clear value or lacks grounded data, return an empty `widgets: []` array.',
    '',
    'FOLLOW-UPS & CITATIONS:',
    '- Provide 2-3 helpful, concise `suggestedFollowUps` relevant to the conversation.',
    '- Populate `citations` with the exact titles, sourceTypes, and slugs (when available) of sources you used.',
    '',
    '=== PERSONA CONTEXT (knowledge_sources/persona) ===',
    personaText || 'Dylan Perry is a software engineer, builder, and traveler. (Detailed persona document not yet uploaded.)',
    '',
    '=== RETRIEVED KNOWLEDGE CHUNKS ===',
    formattedChunks,
  ].join('\n');
}

/**
 * Genkit flow implementing RAG retrieval + structured Generative UI generation for Zeno.
 */
export const askZenoFlow = ai.defineFlow(
  {
    name: 'askZenoFlow',
    inputSchema: AskZenoInputSchema,
    outputSchema: ZenoResponseSchema,
  },
  async (input): Promise<ZenoResponse> => {
    const queryEmbedding = await embedText(input.message);

    // Run Firestore KNN vector search + fetch persona doc in parallel
    const vectorQuery = db.collection('knowledge_chunks').findNearest({
      vectorField: 'embedding',
      queryVector: queryEmbedding,
      limit: KNN_LIMIT,
      distanceMeasure: 'COSINE',
      distanceResultField: 'vectorDistance',
    });

    const [knnSnap, personaSnap] = await Promise.all([
      vectorQuery.get(),
      db.doc('knowledge_sources/persona').get(),
    ]);

    const retrievedChunks: RetrievedChunk[] = knnSnap.docs.map((doc) => {
      const data = doc.data();
      return {
        sourceCollection: String(data.sourceCollection ?? ''),
        sourceId: String(data.sourceId ?? doc.id),
        sourceType: (data.sourceType ?? 'persona') as RetrievedChunk['sourceType'],
        title: String(data.title ?? 'Untitled'),
        slug: typeof data.slug === 'string' ? data.slug : undefined,
        text: String(data.text ?? ''),
        metadata:
          data.metadata && typeof data.metadata === 'object'
            ? (data.metadata as Record<string, unknown>)
            : undefined,
      };
    });

    const personaData = personaSnap.exists ? personaSnap.data() : undefined;
    const personaText =
      typeof personaData?.rawText === 'string' ? personaData.rawText.trim() : '';

    const systemPrompt = buildSystemPrompt(personaText, retrievedChunks);

    const trimmedHistory = (input.history ?? []).slice(-MAX_HISTORY_MESSAGES);
    const messages: MessageData[] = [
      ...trimmedHistory.map((turn): MessageData => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        content: [{ text: turn.content }],
      })),
      {
        role: 'user',
        content: [{ text: input.message }],
      },
    ];

    const response = await ai.generate({
      model: CHAT_MODEL,
      system: systemPrompt,
      messages,
      output: {
        schema: ZenoModelOutputSchema,
      },
      config: {
        temperature: 0.4,
      },
    });

    const output = response.output;
    if (!output) {
      throw new Error('Gemini returned an empty structured response for askZenoFlow.');
    }

    return {
      messageId: randomUUID(),
      replyMarkdown: output.replyMarkdown,
      widgets: output.widgets ?? [],
      suggestedFollowUps: output.suggestedFollowUps ?? [],
      citations: output.citations ?? [],
    };
  }
);

function extractClientIp(rawRequest: {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
}): string {
  const forwarded = rawRequest.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0 && forwarded[0].trim()) {
    return forwarded[0].split(',')[0].trim();
  }
  return rawRequest.ip || 'unknown';
}

/**
 * Public callable Cloud Function backing Zeno on both `dperry.io` and `zeno.dperry.io`.
 * Protected by App Check, per-visitor + global Firestore rate limits, concurrency cap, and billing kill-switch.
 */
export const askZeno = onCall(
  {
    region: 'us-central1',
    enforceAppCheck: true,
    consumeAppCheckToken: false,
    maxInstances: 5,
    timeoutSeconds: 30,
    memory: '512MiB',
    cors: true,
  },
  async (request): Promise<ZenoResponse> => {
    const parsed = AskZenoInputSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError(
        'invalid-argument',
        'Invalid askZeno request payload.',
        parsed.error.flatten()
      );
    }

    const clientIp = extractClientIp(request.rawRequest);
    const appId = request.app?.appId ?? 'unknown';

    const limitResult = await checkAndConsumeZenoRateLimit(clientIp, appId);
    if (!limitResult.allowed) {
      if (limitResult.reason === 'paused') {
        logger.info('Zeno request intercepted by kill-switch pause state.');
        return {
          messageId: randomUUID(),
          replyMarkdown: limitResult.message,
          widgets: [],
          suggestedFollowUps: [],
          citations: [],
        };
      }

      logger.warn('Zeno request rate-limited.', { reason: limitResult.reason });
      throw new HttpsError('resource-exhausted', limitResult.message, {
        reason: limitResult.reason,
      });
    }

    try {
      return await askZenoFlow(parsed.data);
    } catch (error) {
      logger.error('askZenoFlow failed.', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw new HttpsError(
        'internal',
        'Zeno hit a brief snag while thinking. Please try again in a moment.'
      );
    }
  }
);
