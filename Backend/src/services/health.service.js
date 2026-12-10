import { getDbStatus } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * Computes current service and database health status.
 */
export function getHealthStatus() {
  const dbStatus = getDbStatus();

  return {
    status: dbStatus === 'connected' ? 'ok' : 'degraded',
    service: env.appName,
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
    },
  };
}
