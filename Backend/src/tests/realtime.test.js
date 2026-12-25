import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io as createClientSocket } from 'socket.io-client';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Notification } from '../models/Notification.model.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { processNotificationJob } from '../queues/notification.queue.js';
import {
  resetChannelProviders,
  setChannelProviders,
} from '../services/notifications/channelProviders.js';
import { closeSocketServer, initSocketServer } from '../sockets/index.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

function connectClient(baseUrl, token) {
  return new Promise((resolve, reject) => {
    const client = createClientSocket(baseUrl, {
      transports: ['websocket'],
      auth: token ? { token } : undefined,
      forceNew: true,
      reconnection: false,
    });

    client.once('socket:ready', (meta) => resolve({ client, meta }));
    client.once('connect_error', (err) => {
      client.close();
      reject(err);
    });
  });
}

describe('Phase 8 Real-Time Socket.io & Mobile Support', () => {
  let httpServer;
  let baseUrl;
  let paderuItda;
  let chinturItda;
  let paderuAdminUser;
  let paderuYouth;
  let chinturYouth;
  let paderuAdminToken;
  let chinturAdminToken;
  let stateAdminToken;
  let paderuYouthToken;
  let chinturYouthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
    httpServer = http.createServer(app);
    initSocketServer(httpServer);
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const { port } = httpServer.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    resetChannelProviders();
    await Promise.all([
      NotificationLog.deleteMany({}),
      Notification.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);

    const district = await District.create({ name: 'Alluri Sitharama Raju', code: 'AP-ASR' });
    paderuItda = await Itda.create({ name: 'Paderu', code: 'ITDA-PAD', district: district._id });
    chinturItda = await Itda.create({ name: 'Chintur', code: 'ITDA-CHT', district: district._id });

    paderuAdminUser = await User.create({
      fullName: 'Paderu Admin',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
      mobile: '9300000001',
    });

    paderuYouth = await User.create({
      fullName: 'Paderu Online Youth',
      dob: dobForAge(21),
      gender: 'female',
      mobile: '9300000002',
      itda: paderuItda._id,
      educationQualification: 'graduate',
      deviceTokens: ['valid-fcm-token-1', 'stale-fcm-token-2'],
      role: ROLES.YOUTH,
      isActive: true,
    });

    chinturYouth = await User.create({
      fullName: 'Chintur Youth',
      dob: dobForAge(21),
      gender: 'female',
      mobile: '9300000003',
      itda: chinturItda._id,
      educationQualification: 'graduate',
      role: ROLES.YOUTH,
      isActive: true,
    });

    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    chinturAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: new mongoose.Types.ObjectId().toString(),
      itdaId: String(chinturItda._id),
    });
    stateAdminToken = signToken(ROLES.STATE_ADMIN);
    paderuYouthToken = signToken(ROLES.YOUTH, {
      id: String(paderuYouth._id),
      itdaId: String(paderuItda._id),
    });
    chinturYouthToken = signToken(ROLES.YOUTH, {
      id: String(chinturYouth._id),
      itdaId: String(chinturItda._id),
    });
  });

  afterAll(async () => {
    resetChannelProviders();
    await closeSocketServer();
    await new Promise((resolve) => httpServer.close(resolve));
    await Promise.all([
      NotificationLog.deleteMany({}),
      Notification.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await disconnectDB();
  });

  describe('Socket.io Handshake & Real-Time Events', () => {
    it('rejects unauthenticated or invalid JWT handshakes and joins scoped rooms on valid JWT', async () => {
      await expect(connectClient(baseUrl, null)).rejects.toThrow(/Authentication required/);
      await expect(connectClient(baseUrl, 'invalid.jwt.token')).rejects.toThrow(
        /Invalid access token/
      );

      const { client, meta } = await connectClient(baseUrl, paderuYouthToken);
      expect(meta.userId).toBe(String(paderuYouth._id));
      expect(meta.rooms).toEqual(
        expect.arrayContaining([
          `user:${paderuYouth._id}`,
          `role:${ROLES.YOUTH}`,
          `itda:${paderuItda._id}`,
        ])
      );
      client.close();
    });

    it('emits notification:new to eligible online youth and dashboard:counters to scoped admin dashboards', async () => {
      const { client: paderuYouthSock } = await connectClient(baseUrl, paderuYouthToken);
      const { client: chinturYouthSock } = await connectClient(baseUrl, chinturYouthToken);
      const { client: paderuAdminSock } = await connectClient(baseUrl, paderuAdminToken);
      const { client: chinturAdminSock } = await connectClient(baseUrl, chinturAdminToken);
      const { client: stateAdminSock } = await connectClient(baseUrl, stateAdminToken);

      try {
        const paderuYouthEvents = [];
        const chinturYouthEvents = [];
        const readSyncEvents = [];
        const paderuAdminCounters = [];
        const chinturAdminCounters = [];
        const stateAdminCounters = [];

        paderuYouthSock.on('notification:new', (msg) => paderuYouthEvents.push(msg));
        chinturYouthSock.on('notification:new', (msg) => chinturYouthEvents.push(msg));
        paderuYouthSock.on('notification:read-sync', (msg) => readSyncEvents.push(msg));
        paderuAdminSock.on('dashboard:counters', (msg) => paderuAdminCounters.push(msg));
        chinturAdminSock.on('dashboard:counters', (msg) => chinturAdminCounters.push(msg));
        stateAdminSock.on('dashboard:counters', (msg) => stateAdminCounters.push(msg));
        paderuYouthSock.emit('join', { userId: String(chinturYouth._id), role: ROLES.STATE_ADMIN, itdaId: String(chinturItda._id) });

        // Publish Paderu-only opportunity
        const res = await request(app)
          .post('/api/v1/opportunities')
          .set('Authorization', `Bearer ${paderuAdminToken}`)
          .send({
            type: 'training',
            title: { en: 'Paderu Live Coding Batch', te: 'పాడేరు లైవ్ కోడింగ్' },
            description: { en: 'Realtime notification test' },
            category: 'MERN',
            lastDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'published',
          });
        expect(res.status).toBe(201);

        await new Promise((r) => setTimeout(r, 150));

        // Eligible online Paderu youth received notification:new; Chintur youth did NOT
        expect(paderuYouthEvents).toHaveLength(1);
        expect(paderuYouthEvents[0].title.en).toContain('Paderu Live Coding Batch');
        expect(chinturYouthEvents).toHaveLength(0);
        await request(app).patch(`/api/v1/notifications/${paderuYouthEvents[0].id}/read`).set('Authorization', `Bearer ${paderuYouthToken}`).expect(200);
        await new Promise((r) => setTimeout(r, 40));
        expect(readSyncEvents).toContainEqual(expect.objectContaining({ id: paderuYouthEvents[0].id, isRead: true }));

        // Paderu admin & State admin received dashboard:counters; Chintur admin did NOT
        expect(paderuAdminCounters).toHaveLength(1);
        expect(paderuAdminCounters[0].counters.eligibleYouth).toBe(1);
        expect(paderuAdminCounters[0].counters.realtimeDelivered).toBe(1);
        expect(stateAdminCounters).toHaveLength(1);
        expect(chinturAdminCounters).toHaveLength(0);
      } finally {
        paderuYouthSock.close();
        chinturYouthSock.close();
        paderuAdminSock.close();
        chinturAdminSock.close();
        stateAdminSock.close();
      }
    });
  });

  describe('FCM Device Token Lifecycle & Invalid Token Cleanup', () => {
    it('registers/removes FCM device tokens and strips invalid tokens reported by push provider', async () => {
      const regRes = await request(app)
        .post('/api/v1/notifications/device-tokens')
        .set('Authorization', `Bearer ${paderuYouthToken}`)
        .send({ token: 'new-mobile-fcm-token-123' });
      expect(regRes.status).toBe(200);
      expect(regRes.body.data.deviceTokenCount).toBe(3);

      const delRes = await request(app)
        .delete('/api/v1/notifications/device-tokens')
        .set('Authorization', `Bearer ${paderuYouthToken}`)
        .send({ token: 'new-mobile-fcm-token-123' });
      expect(delRes.status).toBe(200);
      expect(delRes.body.data.deviceTokenCount).toBe(2);

      setChannelProviders({
        push: async () => ({
          provider: 'fcm',
          messageId: 'fcm-1',
          invalidTokens: ['stale-fcm-token-2'],
        }),
      });

      const oppId = new mongoose.Types.ObjectId();
      const log = await NotificationLog.create({
        opportunityId: oppId,
        userId: paderuYouth._id,
        channel: 'push',
        kind: 'opportunity_published',
        status: 'queued',
      });

      await processNotificationJob({
        logId: String(log._id),
        opportunityId: String(oppId),
        userId: String(paderuYouth._id),
        channel: 'push',
        kind: 'opportunity_published',
        payload: {
          tokens: ['valid-fcm-token-1', 'stale-fcm-token-2'],
          title: 'Test',
          body: 'Test body',
        },
      });

      const updatedUser = await User.findById(paderuYouth._id).lean();
      expect(updatedUser.deviceTokens).toEqual(['valid-fcm-token-1']);
    });
  });

  describe('Mobile HTTP Readiness (ETag / Cache-Control)', () => {
    it('returns ETag + Cache-Control on public dropdowns and 304 Not Modified on If-None-Match', async () => {
      const first = await request(app).get('/api/v1/itdas');
      expect(first.status).toBe(200);
      expect(first.headers.etag).toBeTruthy();
      expect(first.headers['cache-control']).toContain('public, max-age=300');

      const cached = await request(app)
        .get('/api/v1/itdas')
        .set('If-None-Match', first.headers.etag);
      expect(cached.status).toBe(304);

      const priv = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${paderuYouthToken}`);
      expect(priv.status).toBe(200);
      expect(priv.headers['cache-control']).toBe('no-store');
    });
  });
});
