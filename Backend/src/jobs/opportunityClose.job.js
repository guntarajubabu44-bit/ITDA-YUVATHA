import cron from 'node-cron';
import { logger } from '../config/logger.js';
import { OPPORTUNITY_STATUS } from '../constants/opportunity.js';
import { Opportunity } from '../models/Opportunity.model.js';

let scheduledTask = null;

/**
 * Closes all published opportunities whose lastDate has passed.
 */
export async function closeExpiredOpportunities(referenceDate = new Date()) {
  const result = await Opportunity.updateMany(
    {
      status: OPPORTUNITY_STATUS.PUBLISHED,
      lastDate: { $lt: referenceDate },
    },
    {
      $set: {
        status: OPPORTUNITY_STATUS.CLOSED,
        closedAt: referenceDate,
      },
    }
  );

  if (result.modifiedCount > 0) {
    logger.info('Auto-closed expired opportunities', {
      modifiedCount: result.modifiedCount,
      referenceDate: referenceDate.toISOString(),
    });
  }

  return {
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount,
  };
}

/**
 * Starts the hourly cron job to auto-close expired opportunities.
 */
export function startOpportunityCloseCron(schedule = '0 * * * *') {
  if (scheduledTask) return scheduledTask;

  scheduledTask = cron.schedule(schedule, async () => {
    try {
      await closeExpiredOpportunities();
    } catch (error) {
      logger.error('Failed running opportunity auto-close cron job', {
        error: error.message,
      });
    }
  });

  logger.info('Opportunity auto-close cron job scheduled', { schedule });
  return scheduledTask;
}

/**
 * Stops the opportunity auto-close cron job if running.
 */
export function stopOpportunityCloseCron() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    logger.info('Opportunity auto-close cron job stopped');
  }
}
