import { logger } from '../config/logger.js';
import { createRedisConnection, probeRedisAvailability } from '../config/redis.js';

let redisClient = null;
let redisChecked = false;
let redisAvailable = false;

// In-memory TTL fallback when Redis is unreachable (local dev / Jest without Redis)
const memoryStore = new Map();

async function ensureRedis() {
  if (redisChecked) return redisAvailable;
  redisChecked = true;

  const reachable = await probeRedisAvailability();
  if (!reachable) {
    redisAvailable = false;
    return false;
  }

  try {
    redisClient = createRedisConnection();
    redisClient.on('error', (err) => {
      logger.warn('Analytics Redis cache error', { error: err.message });
    });
    redisAvailable = true;
    return true;
  } catch {
    redisAvailable = false;
    return false;
  }
}

export async function getCacheValue(key) {
  const useRedis = await ensureRedis();
  if (useRedis && redisClient) {
    try {
      const raw = await redisClient.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

export async function setCacheValue(key, value, ttlSeconds = 300) {
  const useRedis = await ensureRedis();
  if (useRedis && redisClient) {
    try {
      await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      return;
    } catch {
      // Fallback to memory store on transient Redis failure
    }
  }

  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

/**
 * Fetches cached value or computes, caches, and returns it with cacheHit metadata.
 */
export async function getOrSetCache(key, ttlSeconds, computeFn, { bypass = false } = {}) {
  if (!bypass) {
    const cached = await getCacheValue(key);
    if (cached !== null) {
      return { data: cached, cacheHit: true };
    }
  }

  const fresh = await computeFn();
  await setCacheValue(key, fresh, ttlSeconds);
  return { data: fresh, cacheHit: false };
}

export function clearMemoryCache() {
  memoryStore.clear();
}

export async function closeAnalyticsCache() {
  clearMemoryCache();
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
  redisChecked = false;
  redisAvailable = false;
}
