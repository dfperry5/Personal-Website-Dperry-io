import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { enableFirebaseTelemetry } from '@genkit-ai/firebase';
import { vertexAI } from '@genkit-ai/vertexai';
import { genkit } from 'genkit';

if (!getApps().length) {
  initializeApp();
}

// Export Genkit traces & metrics to Firebase / GCP Cloud Observability only when deployed on Cloud Run/Functions
if (process.env.K_SERVICE && process.env.FUNCTIONS_EMULATOR !== 'true') {
  void enableFirebaseTelemetry().catch(() => {
    // Non-fatal if telemetry cannot initialize in restricted environments
  });
}

export const db = getFirestore();
export { FieldValue, Timestamp };

export const VERTEX_LOCATION = process.env.VERTEX_AI_LOCATION || 'us-central1';

export const ai = genkit({
  plugins: [
    vertexAI({
      location: VERTEX_LOCATION,
    }),
  ],
});

export const CHAT_MODEL = vertexAI.model('gemini-2.5-flash');
export const EMBEDDING_MODEL = vertexAI.embedder('text-embedding-004');
export const EMBEDDING_DIMENSIONS = 768;
