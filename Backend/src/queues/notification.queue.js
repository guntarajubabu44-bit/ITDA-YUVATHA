import { Queue, Worker } from 'bullmq';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { createRedisConnection, probeRedisAvailability } from '../config/redis.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { User } from '../models/User.model.js';
import { dispatchChannel } from '../services/notifications/channelProviders.js';

export const NOTIFICATION_QUEUE_NAME = 'notifications';
export const NOTIFICATION_DLQ_NAME = 'notifications-dlq';

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BACKOFF_DELAY_MS = 2000;

let queueConnection = null;
let workerConnection = null;
let notificationQueue = null;
let notificationDlq = null;
let notificationWorker = null;
let redisActive = false;

const inMemoryDlq = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function buildNotificationJobId({ opportunityId, userId, channel, kind }) {
  return `${opportunityId}_${userId}_${channel}_${kind}`;
}

/**
 * Processes a single channel delivery job and updates NotificationLog state.
 */
export async function processNotificationJob(jobData, attemptNumber = 1) {
  const { logId, userId, channel, payload } = jobData;

  try {
    const result = await dispatchChannel(channel, payload);

    // Clean up invalid FCM tokens reported by push provider
    if (channel === 'push' && Array.isArray(result?.invalidTokens) && result.invalidTokens.length) {
      await User.findByIdAndUpdate(userId, {
        $pull: { deviceTokens: { $in: result.invalidTokens } },
      });
    }

    const now = new Date();
    await NotificationLog.findByIdAndUpdate(logId, {
      $set: {
        status: 'sent',
        attempts: attemptNumber,
        provider: result?.provider || channel,
        providerMessageId: result?.messageId || '',
        error: '',
        deadLettered: false,
        sentAt: now,
        deliveredAt: now,
      },
    });

    return { ok: true, result };
  } catch (error) {
    await NotificationLog.findByIdAndUpdate(logId, {
      $set: {
        status: 'failed',
        attempts: attemptNumber,
        error: error.message,
        failedAt: new Date(),
      },
    });
    throw error;
  }
}

async function sendToDeadLetter(jobData, errorMessage) {
  await NotificationLog.findByIdAndUpdate(jobData.logId, {
    $set: {
      status: 'failed',
      deadLettered: true,
      error: errorMessage,
      failedAt: new Date(),
    },
  });

  const dlqEntry = {
    ...jobData,
    failedAt: new Date().toISOString(),
    error: errorMessage,
  };

  if (redisActive && notificationDlq) {
    await notificationDlq.add('dead-letter', dlqEntry, {
      removeOnComplete: 1000,
    });
  } else {
    inMemoryDlq.push(dlqEntry);
  }

  logger.error('Notification job moved to dead-letter queue', {
    logId: jobData.logId,
    channel: jobData.channel,
    userId: jobData.userId,
    opportunityId: jobData.opportunityId,
    error: errorMessage,
  });
}

async function runInProcessWithBackoff(
  jobData,
  {
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    baseDelayMs = env.isTest ? 5 : DEFAULT_BACKOFF_DELAY_MS,
  } = {}
) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await processNotificationJob(jobData, attempt);
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        const delayMs = baseDelayMs * 2 ** (attempt - 1);
        await sleep(delayMs);
      }
    }
  }

  await sendToDeadLetter(jobData, lastError?.message || 'Unknown delivery failure');
  return { ok: false, deadLettered: true, error: lastError?.message };
}

/**
 * Initializes BullMQ Queue, DLQ, and Worker when Redis is reachable.
 */
export async function initNotificationQueue() {
  if (notificationQueue && redisActive) {
    return { redisActive: true };
  }

  const reachable = await probeRedisAvailability();
  if (!reachable) {
    redisActive = false;
    logger.warn('Redis unavailable; notifications will run via in-process retry/DLQ fallback');
    return { redisActive: false };
  }

  queueConnection = createRedisConnection();
  workerConnection = createRedisConnection();

  notificationQueue = new Queue(NOTIFICATION_QUEUE_NAME, {
    connection: queueConnection,
    defaultJobOptions: {
      attempts: DEFAULT_MAX_ATTEMPTS,
      backoff: {
        type: 'exponential',
        delay: DEFAULT_BACKOFF_DELAY_MS,
      },
      removeOnComplete: 500,
      removeOnFail: false,
    },
  });

  notificationDlq = new Queue(NOTIFICATION_DLQ_NAME, {
    connection: queueConnection,
  });

  notificationWorker = new Worker(
    NOTIFICATION_QUEUE_NAME,
    async (job) => processNotificationJob(job.data, job.attemptsMade + 1),
    {
      connection: workerConnection,
      concurrency: 10,
    }
  );

  notificationWorker.on('failed', async (job, error) => {
    if (!job) return;
    const maxAttempts = job.opts?.attempts || DEFAULT_MAX_ATTEMPTS;
    if (job.attemptsMade >= maxAttempts) {
      await sendToDeadLetter(job.data, error.message);
    }
  });

  notificationWorker.on('error', (error) => {
    logger.error('BullMQ notification worker error', { error: error.message });
  });

  redisActive = true;
  logger.info('BullMQ notification queue and worker initialized');
  return { redisActive: true };
}

/**
 * Enqueues a single notification delivery job into BullMQ (with deterministic dedupe jobId),
 * or runs via the exponential-backoff fallback if Redis is unavailable.
 */
export async function enqueueNotificationDelivery(jobData, options = {}) {
  const jobId = buildNotificationJobId(jobData);

  if (redisActive && notificationQueue) {
    await notificationQueue.add('deliver', jobData, {
      jobId,
      attempts: options.maxAttempts || DEFAULT_MAX_ATTEMPTS,
      backoff: {
        type: 'exponential',
        delay: options.baseDelayMs || DEFAULT_BACKOFF_DELAY_MS,
      },
    });
    return { queued: true, mode: 'bullmq', jobId };
  }

  if (options.awaitFallback) {
    const result = await runInProcessWithBackoff(jobData, options);
    return { queued: true, mode: 'in-process', jobId, result };
  }

  // Fire-and-forget in-process execution with exponential retry + DLQ when Redis is down
  setImmediate(() => {
    runInProcessWithBackoff(jobData, options).catch((err) => {
      logger.error('In-process notification fallback error', { error: err.message });
    });
  });

  return { queued: true, mode: 'in-process-async', jobId };
}

export function getInMemoryDeadLetterJobs() {
  return [...inMemoryDlq];
}

export function clearInMemoryDeadLetterJobs() {
  inMemoryDlq.length = 0;
}

export async function closeNotificationQueue() {
  if (notificationWorker) {
    await notificationWorker.close();
    notificationWorker = null;
  }
  if (notificationQueue) {
    await notificationQueue.close();
    notificationQueue = null;
  }
  if (notificationDlq) {
    await notificationDlq.close();
    notificationDlq = null;
  }
  if (workerConnection) {
    await workerConnection.quit();
    workerConnection = null;
  }
  if (queueConnection) {
    await queueConnection.quit();
    queueConnection = null;
  }
  redisActive = false;
}
