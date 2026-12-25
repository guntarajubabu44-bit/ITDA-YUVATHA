import http from 'node:http';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import {
  startOpportunityCloseCron,
  stopOpportunityCloseCron,
} from './jobs/opportunityClose.job.js';
import {
  startOpportunityReminderCron,
  stopOpportunityReminderCron,
} from './jobs/opportunityReminder.job.js';
import { closeNotificationQueue, initNotificationQueue } from './queues/notification.queue.js';
import { closeAnalyticsCache } from './services/cache.service.js';
import { closeSocketServer, initSocketServer } from './sockets/index.js';

let server;

async function startServer() {
  try {
    await connectDB();
  } catch (error) {
    if (env.mongo.failFast || env.isProduction) {
      logger.error('Failed to connect to MongoDB after retries. Exiting.', {
        error: error.message,
      });
      process.exit(1);
    }

    logger.warn(
      'MongoDB is unreachable; starting API server in degraded mode (set MONGODB_FAIL_FAST=true to exit on DB failure)',
      { error: error.message }
    );
  }

  if (!env.isTest) {
    await initNotificationQueue();
  }

  server = http.createServer(app);
  initSocketServer(server);

  server.listen(env.port, () => {
    logger.info(`${env.appName} listening on port ${env.port} (${env.nodeEnv})`, {
      apiPrefix: env.apiPrefix,
    });
    if (!env.isTest) {
      startOpportunityCloseCron();
      startOpportunityReminderCron();
    }
  });
}

async function shutdown(signal) {
  logger.info(`${signal} received. Starting graceful shutdown...`);

  stopOpportunityCloseCron();
  stopOpportunityReminderCron();
  await closeNotificationQueue();
  await closeAnalyticsCache();
  await closeSocketServer();

  if (server) {
    await new Promise((resolve) => server.close(resolve));
    logger.info('HTTP server closed');
  }

  await disconnectDB();
  logger.info('Database disconnected. Shutdown complete.');
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', {
    error: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
  });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});

startServer();
