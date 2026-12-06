import * as logger from 'firebase-functions/logger';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { db, FieldValue } from '../config/firebase.js';

interface BillingAlertPayload {
  budgetDisplayName?: string;
  alertThresholdExceeded?: number;
  costAmount?: number;
  costIntervalStart?: string;
  budgetAmount?: number;
  budgetAmountType?: string;
  currencyCode?: string;
}

/**
 * Listens to GCP Cloud Billing Budget Pub/Sub notifications on `billing-alerts`.
 * When `costAmount >= budgetAmount` (or 100% threshold is exceeded), flips
 * `config/zeno_limits.enabled = false` to gracefully pause Zeno without affecting static hosting.
 */
export const billingKillSwitch = onMessagePublished(
  {
    topic: 'billing-alerts',
    region: 'us-central1',
    memory: '256MiB',
    timeoutSeconds: 30,
    maxInstances: 2,
  },
  async (event) => {
    let payload: BillingAlertPayload | undefined;

    try {
      payload = event.data.message.json as BillingAlertPayload;
    } catch {
      const rawData = event.data.message.data;
      if (rawData) {
        const decoded = Buffer.from(rawData, 'base64').toString('utf8');
        payload = JSON.parse(decoded) as BillingAlertPayload;
      }
    }

    if (!payload || typeof payload !== 'object') {
      logger.warn('Received empty or invalid billing alert Pub/Sub payload.');
      return;
    }

    const costAmount = typeof payload.costAmount === 'number' ? payload.costAmount : 0;
    const budgetAmount = typeof payload.budgetAmount === 'number' ? payload.budgetAmount : 0;
    const threshold =
      typeof payload.alertThresholdExceeded === 'number' ? payload.alertThresholdExceeded : 0;
    const currencyCode = payload.currencyCode || 'USD';

    const budgetExceeded =
      (budgetAmount > 0 && costAmount >= budgetAmount) || threshold >= 1.0;

    if (budgetExceeded) {
      logger.warn('GCP billing budget reached or exceeded — disabling Zeno via kill-switch.', {
        budgetDisplayName: payload.budgetDisplayName ?? 'default',
        costAmount,
        budgetAmount,
        currencyCode,
        threshold,
      });

      await db.doc('config/zeno_limits').set(
        {
          enabled: false,
          reason: `Monthly budget threshold reached (${costAmount} ${currencyCode} / ${budgetAmount} ${currencyCode})`,
          pausedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return;
    }

    logger.info('Recorded non-terminal billing alert threshold.', {
      budgetDisplayName: payload.budgetDisplayName ?? 'default',
      costAmount,
      budgetAmount,
      currencyCode,
      threshold,
      costIntervalStart: payload.costIntervalStart ?? null,
    });
  }
);
