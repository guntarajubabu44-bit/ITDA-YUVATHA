import cron from 'node-cron'
import { publishScheduledOpportunities } from '../routes/adminWorkspace.js'
import { logger } from '../utils/logger.js'

let scheduledTask

// Every minute, publish opportunities whose scheduled time has passed and notify matching youth.
export function startOpportunityScheduler(app) {
  if (scheduledTask) return scheduledTask
  scheduledTask = cron.schedule('* * * * *', () => {
    publishScheduledOpportunities(app)
      .then((published) => {
        if (published) logger.info('Published scheduled opportunities.', { published })
      })
      .catch((error) => {
        logger.error('Scheduled opportunity job failed.', {
          message: error.message,
          stack: error.stack,
        })
      })
  })
  return scheduledTask
}

export function stopOpportunityScheduler() {
  scheduledTask?.stop()
  scheduledTask = undefined
}
