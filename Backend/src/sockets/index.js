import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ROLES, STATE_LEVEL_ROLES } from '../constants/roles.js';

let ioInstance = null;
const notificationEmitWindows = new Map();

export const ROOMS = {
  user: (userId) => `user:${userId}`,
  role: (role) => `role:${role}`,
  itda: (itdaId) => `itda:${itdaId}`,
  itdaAdmins: (itdaId) => `itda:${itdaId}:admins`,
  stateAdmins: 'admins:state',
};

function extractHandshakeToken(socket) {
  if (socket.handshake.auth?.token) {
    const raw = String(socket.handshake.auth.token).trim();
    return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw;
  }

  const authHeader = socket.handshake.headers?.authorization;
  if (authHeader && String(authHeader).startsWith('Bearer ')) {
    return String(authHeader).slice(7).trim();
  }

  if (socket.handshake.query?.token) {
    return String(socket.handshake.query.token).trim();
  }

  return '';
}

/**
 * Initializes Socket.io on the given HTTP server with JWT handshake auth
 * and automatic user, role, and ITDA room subscriptions.
 */
export function initSocketServer(httpServer) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: env.corsOrigins !== '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance.use((socket, next) => {
    const token = extractHandshakeToken(socket);
    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const payload = jwt.verify(token, env.jwt.accessSecret);
      const userId = payload.sub || payload.id;
      if (!userId || !payload.role) {
        return next(new Error('Invalid token payload'));
      }

      socket.user = {
        id: String(userId),
        role: payload.role,
        itdaId: payload.itdaId ? String(payload.itdaId) : null,
      };
      return next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return next(new Error('Access token has expired'));
      }
      return next(new Error('Invalid access token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { id: userId, role, itdaId } = socket.user;
    const joinedRooms = [ROOMS.user(userId), ROOMS.role(role)];

    if (itdaId) {
      joinedRooms.push(ROOMS.itda(itdaId));
    }
    if (role === ROLES.ITDA_ADMIN && itdaId) {
      joinedRooms.push(ROOMS.itdaAdmins(itdaId));
    }
    if (STATE_LEVEL_ROLES.includes(role)) {
      joinedRooms.push(ROOMS.stateAdmins);
    }

    socket.join(joinedRooms);

    logger.debug('Socket connected and joined rooms', {
      socketId: socket.id,
      userId,
      role,
      itdaId,
      rooms: joinedRooms,
    });

    socket.emit('socket:ready', {
      userId,
      role,
      itdaId,
      rooms: joinedRooms,
    });

    socket.on('disconnect', (reason) => {
      logger.debug('Socket disconnected', { socketId: socket.id, userId, reason });
    });
  });

  logger.info('Socket.io server initialized');
  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function isUserOnline(userId) {
  if (!ioInstance || !userId) return false;
  const room = ioInstance.sockets.adapter.rooms.get(ROOMS.user(String(userId)));
  return Boolean(room && room.size > 0);
}

/**
 * Emits "notification:new" instantly to an online user's room.
 */
export function emitNotificationToUser(userId, payload) {
  if (!ioInstance || !userId) return false;
  const key = String(userId);
  const now = Date.now();
  let bucket = notificationEmitWindows.get(key);
  if (!bucket || now - bucket.startedAt >= 10_000) bucket = { startedAt: now, count: 0 };
  if (bucket.count >= 30) return false;
  bucket.count += 1;
  notificationEmitWindows.set(key, bucket);
  if (notificationEmitWindows.size > 10_000) {
    for (const [user, window] of notificationEmitWindows) {
      if (now - window.startedAt >= 10_000) notificationEmitWindows.delete(user);
    }
  }
  if (!isUserOnline(userId)) return false;

  ioInstance.to(ROOMS.user(String(userId))).emit('notification:new', payload);
  return true;
}

export function emitNotificationReadSync(userId, payload) {
  if (!ioInstance || !userId) return false;
  ioInstance.to(ROOMS.user(String(userId))).emit('notification:read-sync', payload);
  return true;
}

/**
 * Emits live dashboard counters to state-level admin dashboards and (if ITDA-scoped)
 * to that specific ITDA's admin dashboard room.
 */
export function emitAdminDashboardCounters(opportunity, summary) {
  if (!ioInstance) return false;

  const isAll = Boolean(opportunity?.isAllItdas) || opportunity?.itda === 'all';
  const oppItdaId =
    !isAll && opportunity?.itda ? String(opportunity.itda._id || opportunity.itda) : null;

  const payload = {
    event: summary?.event || 'opportunity:published',
    opportunityId: String(opportunity._id),
    title: opportunity.title,
    type: opportunity.type,
    category: opportunity.category,
    itda: isAll ? 'all' : oppItdaId,
    counters: {
      eligibleYouth: summary?.eligibleYouth ?? 0,
      inAppCreated: summary?.inAppCreated ?? 0,
      jobsQueued: summary?.jobsQueued ?? 0,
      realtimeDelivered: summary?.realtimeDelivered ?? 0,
    },
    timestamp: new Date().toISOString(),
  };

  ioInstance.to(ROOMS.stateAdmins).emit('dashboard:counters', payload);

  if (oppItdaId) {
    ioInstance.to(ROOMS.itdaAdmins(oppItdaId)).emit('dashboard:counters', payload);
  }

  return true;
}

export async function closeSocketServer() {
  if (!ioInstance) return;
  await new Promise((resolve) => ioInstance.close(resolve));
  ioInstance = null;
  logger.info('Socket.io server closed');
}
