import net from 'node:net';
import IORedis from 'ioredis';
import { env } from './env.js';

function getRedisTarget() {
  if (env.redis.url) {
    try {
      const parsed = new URL(env.redis.url);
      return {
        host: parsed.hostname || env.redis.host,
        port: Number(parsed.port) || env.redis.port,
      };
    } catch {
      // Fallback to host/port
    }
  }
  return { host: env.redis.host, port: env.redis.port };
}

/**
 * Fast non-blocking TCP check to determine if Redis is reachable.
 */
export function probeRedisAvailability(timeoutMs = 300) {
  const { host, port } = getRedisTarget();

  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (available) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(available);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

/**
 * Creates a BullMQ-compatible IORedis connection.
 */
export function createRedisConnection() {
  if (env.redis.url) {
    return new IORedis(env.redis.url, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });
  }

  return new IORedis({
    host: env.redis.host,
    port: env.redis.port,
    password: env.redis.password || undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}
