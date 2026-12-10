import cron from 'node-cron';
import { logger } from '../config/logger.js';
import { OPPORTUNITY_STATUS } from '../constants/opportunity.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { dispatchOpportunityNotifications } from '../services/notification.service.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
let reminderTask = null;

/**
 * Sends scheduled deadline reminders 3 days and 1 day before opportunity lastDate.
 * NotificationLog dedupe ensures each user receives each reminder kind at most once.
 */
export async function sendDeadlineReminders(referenceDate = new Date()) {
  const nowMs = referenceDate.getTime();
  const oneDayAhead = new Date(nowMs + 1 * MS_PER_DAY);
  const twoDaysAhead = new Date(nowMs + 2 * MS_PER_DAY);
  const threeDaysAhead = new Date(nowMs + 3 * MS_PER_DAY);

  const [threeDayOpps, oneDayOpps] = await Promise.all([
    Opportunity.find({
      status: OPPORTUNITY_STATUS.PUBLISHED,
      lastDate: { $gt: twoDaysAhead, $lte: threeDaysAhead },
    }).lean(),
    Opportunity.find({
      status: OPPORTUNITY_STATUS.PUBLISHED,
      lastDate: { $gt: referenceDate, $lte: oneDayAhead },
    }).lean(),
  ]);

  let remindersDispatched = 0;

  for (const opp of threeDayOpps) {
    const res = await dispatchOpportunityNotifications(opp, {
      kind: 'reminder_3d',
      referenceDate,
    });
    remindersDispatched += res.inAppCreated + res.jobsQueued;
  }

  for (const opp of oneDayOpps) {
    const res = await dispatchOpportunityNotifications(opp, {
      kind: 'reminder_1d',
      referenceDate,
    });
    remindersDispatched += res.inAppCreated + res.jobsQueued;
  }

  if (threeDayOpps.length || oneDayOpps.length) {
    logger.info('Deadline reminders processed', {
      threeDayOpportunities: threeDayOpps.length,
      oneDayOpportunities: oneDayOpps.length,
      remindersDispatched,
    });
  }

  return {
    threeDayOpportunities: threeDayOpps.length,
    oneDayOpportunities: oneDayOpps.length,
    remindersDispatched,
  };
}

export function startOpportunityReminderCron(schedule = '0 * * * *') {
  if (reminderTask) return reminderTask;

  reminderTask = cron.schedule(schedule, async () => {
    try {
      await sendDeadlineReminders();
    } catch (error) {
      logger.error('Failed running opportunity deadline reminder cron', {
        error: error.message,
      });
    }
  });

  logger.info('Opportunity deadline reminder cron scheduled', { schedule });
  return reminderTask;
}

export function stopOpportunityReminderCron() {
  if (reminderTask) {
    reminderTask.stop();
    reminderTask = null;
    logger.info('Opportunity deadline reminder cron stopped');
  }
}
