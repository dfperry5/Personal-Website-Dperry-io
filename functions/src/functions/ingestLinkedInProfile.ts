import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import type { Part } from 'genkit';
import { ai, CHAT_MODEL, db, FieldValue } from '../config/firebase.js';
import {
  IngestLinkedInInputSchema,
  LinkedInExtractionOutputSchema,
  type LinkedInStructuredData,
} from '../schemas/zeno.schema.js';
import { assertOwner } from '../utils/auth.js';

export interface IngestLinkedInResponse {
  success: true;
  sourceId: 'linkedin';
  title: string;
  rolesCount: number;
  skillsCount: number;
  rawTextLength: number;
  structuredData: LinkedInStructuredData;
}

function normalizeBase64Pdf(input: string): string {
  const trimmed = input.trim();
  const dataUriPrefix = /^data:application\/pdf;base64,/i;
  return trimmed.replace(dataUriPrefix, '');
}

/**
 * Owner-only callable function that ingests a LinkedIn "Save to PDF" export (base64)
 * or raw text, structures `roles[]` and `skills[]` with Gemini 2.5 Flash, and saves
 * to `knowledge_sources/linkedin` (which automatically triggers `onKnowledgeSourceWrite`).
 */
export const ingestLinkedInProfile = onCall(
  {
    region: 'us-central1',
    enforceAppCheck: true,
    consumeAppCheckToken: false,
    maxInstances: 2,
    timeoutSeconds: 120,
    memory: '512MiB',
    cors: true,
  },
  async (request): Promise<IngestLinkedInResponse> => {
    const ownerUid = await assertOwner(request.auth);

    const parsed = IngestLinkedInInputSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError(
        'invalid-argument',
        'Provide either pdfBase64 or rawText to ingest a LinkedIn profile.',
        parsed.error.flatten()
      );
    }

    const { pdfBase64, rawText, title } = parsed.data;
    const docTitle = title || `LinkedIn Profile Export (${new Date().getUTCFullYear()})`;

    const promptParts: Part[] = [
      {
        text: [
          'You are extracting career history and skills from Dylan Perry’s LinkedIn profile export.',
          'Return:',
          '1. `rawText`: A clean, complete plain-text representation of the profile content (preserving all roles, dates, descriptions, projects, education, and skills).',
          '2. `structuredData`:',
          '   - `summary`: Brief career summary if present.',
          '   - `roles`: Chronological array (most recent first) of `{ period, role, organization, location?, highlights[] }`.',
          '   - `skills`: Array of `{ name, category?, proficiency? }` (estimate proficiency 0-100 only if strongly supported by experience depth, otherwise omit).',
          '   - `education`: Optional array of `{ institution, degree?, period? }`.',
          'Do NOT fabricate any roles, companies, dates, or degrees not present in the source.',
        ].join('\n'),
      },
    ];

    if (pdfBase64) {
      const cleanBase64 = normalizeBase64Pdf(pdfBase64);
      promptParts.push({
        media: {
          url: `data:application/pdf;base64,${cleanBase64}`,
          contentType: 'application/pdf',
        },
      });
    } else if (rawText) {
      promptParts.push({
        text: `\n=== LINKEDIN RAW TEXT ===\n${rawText}`,
      });
    }

    try {
      const response = await ai.generate({
        model: CHAT_MODEL,
        prompt: promptParts,
        output: {
          schema: LinkedInExtractionOutputSchema,
        },
        config: {
          temperature: 0.1,
        },
      });

      const extracted = response.output;
      if (!extracted) {
        throw new Error('Gemini returned empty output while parsing LinkedIn profile.');
      }

      const finalRawText = (rawText?.trim() || extracted.rawText.trim()).trim();
      const structuredData = extracted.structuredData;

      // Writing to `knowledge_sources/linkedin` triggers `onKnowledgeSourceWrite` automatically
      await db.doc('knowledge_sources/linkedin').set({
        id: 'linkedin',
        type: 'linkedin',
        title: docTitle,
        rawText: finalRawText,
        structuredData,
        updatedAt: FieldValue.serverTimestamp(),
      });

      logger.info('Ingested LinkedIn profile into knowledge_sources/linkedin.', {
        ownerUid,
        rolesCount: structuredData.roles.length,
        skillsCount: structuredData.skills.length,
        rawTextLength: finalRawText.length,
      });

      return {
        success: true,
        sourceId: 'linkedin',
        title: docTitle,
        rolesCount: structuredData.roles.length,
        skillsCount: structuredData.skills.length,
        rawTextLength: finalRawText.length,
        structuredData,
      };
    } catch (error) {
      logger.error('Failed to ingest LinkedIn profile.', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw new HttpsError(
        'internal',
        'Failed to parse and store the LinkedIn profile export.'
      );
    }
  }
);
