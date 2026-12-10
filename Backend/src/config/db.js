import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersAttached = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connected');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', { error: err.message });
  });
}

/**
 * Returns the current human-readable Mongoose connection status.
 */
export function getDbStatus() {
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
}

/**
 * Connects to MongoDB with configurable retry attempts and delay.
 */
export async function connectDB({
  uri = env.mongo.uri,
  maxPoolSize = env.mongo.maxPoolSize,
  maxRetries = env.mongo.connectRetries,
  retryDelayMs = env.mongo.retryDelayMs,
} = {}) {
  attachConnectionListeners();

  const totalAttempts = maxRetries + 1;

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        maxPoolSize,
        serverSelectionTimeoutMS: 5000,
      });
      return true;
    } catch (error) {
      logger.error(`MongoDB connection attempt ${attempt}/${totalAttempts} failed`, {
        error: error.message,
      });

      if (attempt < totalAttempts) {
        logger.info(`Retrying MongoDB connection in ${retryDelayMs}ms...`);
        await sleep(retryDelayMs);
      } else {
        throw error;
      }
    }
  }

  return false;
}

/**
 * Gracefully closes the active MongoDB connection.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
