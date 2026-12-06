import { createHash } from 'node:crypto';
import { db, FieldValue } from '../config/firebase.js';

export interface ZenoLimitsConfig {
  enabled: boolean;
  hourlyPerVisitorLimit: number;
  dailyPerVisitorLimit: number;
  dailyLimit: number;
  pauseMessage: string;
}

export type RateLimitCheckResult =
  | { allowed: true }
  | { allowed: false; reason: 'paused'; message: string }
  | { allowed: false; reason: 'visitor_hourly_limit' | 'visitor_daily_limit' | 'global_daily_limit'; message: string };

const DEFAULT_LIMITS: ZenoLimitsConfig = {
  enabled: true,
  hourlyPerVisitorLimit: 15,
  dailyPerVisitorLimit: 40,
  dailyLimit: 500,
  pauseMessage:
    'Zeno is resting until next month to stay within budget. Feel free to browse Dylan’s projects and journal in the meantime!',
};

const RATE_LIMITS_COLLECTION = 'zeno_rate_limits';
const GLOBAL_KEY = '__global__';

/**
 * Produces a privacy-preserving deterministic key from client IP + Firebase App Check appId.
 */
export function buildClientKey(clientIp: string, appId: string): string {
  return createHash('sha256')
    .update(`${clientIp.trim().toLowerCase()}::${appId.trim()}`)
    .digest('hex');
}

function getUtcBuckets(now: Date): { hourBucket: string; dayBucket: string } {
  const iso = now.toISOString(); // e.g. 2026-12-06T01:23:45.678Z
  return {
    hourBucket: iso.slice(0, 13), // YYYY-MM-DDTHH
    dayBucket: iso.slice(0, 10), // YYYY-MM-DD
  };
}

/**
 * Checks kill-switch (`config/zeno_limits.enabled`), per-visitor hourly/daily limits,
 * and global daily circuit breaker atomically inside a Firestore transaction.
 */
export async function checkAndConsumeZenoRateLimit(
  clientIp: string,
  appId: string
): Promise<RateLimitCheckResult> {
  const clientKey = buildClientKey(clientIp, appId);
  const limitsRef = db.doc('config/zeno_limits');
  const visitorRef = db.collection(RATE_LIMITS_COLLECTION).doc(clientKey);
  const globalRef = db.collection(RATE_LIMITS_COLLECTION).doc(GLOBAL_KEY);
  const { hourBucket, dayBucket } = getUtcBuckets(new Date());

  return db.runTransaction(async (tx) => {
    const [limitsSnap, visitorSnap, globalSnap] = await Promise.all([
      tx.get(limitsRef),
      tx.get(visitorRef),
      tx.get(globalRef),
    ]);

    const rawLimits = limitsSnap.exists ? limitsSnap.data() : undefined;
    const limits: ZenoLimitsConfig = {
      enabled: rawLimits?.enabled !== false,
      hourlyPerVisitorLimit:
        typeof rawLimits?.hourlyPerVisitorLimit === 'number' && rawLimits.hourlyPerVisitorLimit > 0
          ? rawLimits.hourlyPerVisitorLimit
          : DEFAULT_LIMITS.hourlyPerVisitorLimit,
      dailyPerVisitorLimit:
        typeof rawLimits?.dailyPerVisitorLimit === 'number' && rawLimits.dailyPerVisitorLimit > 0
          ? rawLimits.dailyPerVisitorLimit
          : DEFAULT_LIMITS.dailyPerVisitorLimit,
      dailyLimit:
        typeof rawLimits?.dailyLimit === 'number' && rawLimits.dailyLimit > 0
          ? rawLimits.dailyLimit
          : DEFAULT_LIMITS.dailyLimit,
      pauseMessage:
        typeof rawLimits?.pauseMessage === 'string' && rawLimits.pauseMessage.trim()
          ? rawLimits.pauseMessage.trim()
          : DEFAULT_LIMITS.pauseMessage,
    };

    if (!limits.enabled) {
      return {
        allowed: false,
        reason: 'paused',
        message: limits.pauseMessage,
      };
    }

    const globalData = globalSnap.exists ? globalSnap.data() : undefined;
    const globalDayCount =
      globalData?.dayBucket === dayBucket && typeof globalData?.dayCount === 'number'
        ? globalData.dayCount
        : 0;

    if (globalDayCount >= limits.dailyLimit) {
      return {
        allowed: false,
        reason: 'global_daily_limit',
        message:
          'Zeno has reached its daily conversation limit for the site. Please check back tomorrow!',
      };
    }

    const visitorData = visitorSnap.exists ? visitorSnap.data() : undefined;
    const visitorHourCount =
      visitorData?.hourBucket === hourBucket && typeof visitorData?.hourCount === 'number'
        ? visitorData.hourCount
        : 0;
    const visitorDayCount =
      visitorData?.dayBucket === dayBucket && typeof visitorData?.dayCount === 'number'
        ? visitorData.dayCount
        : 0;

    if (visitorHourCount >= limits.hourlyPerVisitorLimit) {
      return {
        allowed: false,
        reason: 'visitor_hourly_limit',
        message: `You’ve reached the hourly limit (${limits.hourlyPerVisitorLimit} messages/hour). Please try again in a bit.`,
      };
    }

    if (visitorDayCount >= limits.dailyPerVisitorLimit) {
      return {
        allowed: false,
        reason: 'visitor_daily_limit',
        message: `You’ve reached the daily limit (${limits.dailyPerVisitorLimit} messages/day). Please come back tomorrow!`,
      };
    }

    tx.set(
      visitorRef,
      {
        hourBucket,
        hourCount: visitorHourCount + 1,
        dayBucket,
        dayCount: visitorDayCount + 1,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      globalRef,
      {
        dayBucket,
        dayCount: globalDayCount + 1,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return { allowed: true };
  });
}
