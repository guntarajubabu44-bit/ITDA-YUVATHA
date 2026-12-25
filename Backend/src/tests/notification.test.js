import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { sendDeadlineReminders } from '../jobs/opportunityReminder.job.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Notification } from '../models/Notification.model.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import {
  clearInMemoryDeadLetterJobs,
  getInMemoryDeadLetterJobs,
} from '../queues/notification.queue.js';
import {
  dispatchOpportunityNotifications,
  resendFailedNotifications,
} from '../services/notification.service.js';
import {
  resetChannelProviders,
  setChannelProviders,
} from '../services/notifications/channelProviders.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

const waitFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Phase 7 Multi-Channel Notification System', () => {
  let paderuItda;
  let rampachodavaramItda;
  let stateAdminUser;
  let paderuAdminUser;
  let eligibleYouth;
  let ineligibleYouth;
  let stateAdminToken;
  let paderuAdminToken;
  let eligibleYouthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    resetChannelProviders();
    clearInMemoryDeadLetterJobs();

    await Promise.all([
      NotificationLog.deleteMany({}),
      Notification.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);

    const district = await District.create({ name: 'Alluri Sitharama Raju', code: 'AP-ASR' });
    paderuItda = await Itda.create({
      name: 'Paderu',
      code: 'ITDA-PAD',
      district: district._id,
    });
    rampachodavaramItda = await Itda.create({
      name: 'Rampachodavaram',
      code: 'ITDA-RMP',
      district: district._id,
    });

    stateAdminUser = await User.create({
      fullName: 'State Admin',
      role: ROLES.STATE_ADMIN,
      mobile: '9200000001',
    });

    paderuAdminUser = await User.create({
      fullName: 'Paderu Admin',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
      mobile: '9200000002',
    });

    eligibleYouth = await User.create({
      fullName: 'Ravi Kumar',
      dob: dobForAge(22),
      gender: 'male',
      mobile: '9876543210',
      email: 'ravi@example.com',
      itda: paderuItda._id,
      educationQualification: 'graduate',
      deviceTokens: ['fcm-token-ravi-1'],
      notificationPreferences: {
        web: true,
        push: true,
        sms: true,
        email: true,
        whatsapp: true,
      },
      notificationConsent: {
        noticeVersion: 'notification-preferences-v1',
        pushGrantedAt: new Date(),
        smsGrantedAt: new Date(),
        emailGrantedAt: new Date(),
        whatsappGrantedAt: new Date(),
      },
      notificationQuietHours: { enabled: false, startHour: 21, endHour: 8, timezone: 'Asia/Kolkata' },
      language: 'en',
      role: ROLES.YOUTH,
      isActive: true,
    });

    ineligibleYouth = await User.create({
      fullName: 'Other ITDA Youth',
      dob: dobForAge(22),
      gender: 'male',
      mobile: '9876543211',
      email: 'other@example.com',
      itda: rampachodavaramItda._id,
      educationQualification: 'graduate',
      deviceTokens: ['fcm-token-other-1'],
      role: ROLES.YOUTH,
      isActive: true,
    });

    stateAdminToken = signToken(ROLES.STATE_ADMIN, { id: String(stateAdminUser._id) });
    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    eligibleYouthToken = signToken(ROLES.YOUTH, {
      id: String(eligibleYouth._id),
      itdaId: String(paderuItda._id),
    });
  });

  afterAll(async () => {
    resetChannelProviders();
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

  describe('Publish Fan-Out, Preferences & Dedupe', () => {
    it('triggers matching notifications on publish, respects preferences, and dedupes duplicates', async () => {
      const sentChannels = [];
      setChannelProviders({
        push: async (p) => {
          sentChannels.push({ channel: 'push', p });
          return { provider: 'mock-fcm', messageId: 'm-push', invalidTokens: [] };
        },
        sms: async (p) => {
          sentChannels.push({ channel: 'sms', p });
          return { provider: 'mock-sms', messageId: 'm-sms' };
        },
        email: async (p) => {
          sentChannels.push({ channel: 'email', p });
          return { provider: 'mock-email', messageId: 'm-email' };
        },
        whatsapp: async (p) => {
          sentChannels.push({ channel: 'whatsapp', p });
          return { provider: 'mock-wa', messageId: 'm-wa' };
        },
      });

      // Publish via API for Paderu ITDA
      const createRes = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          type: 'training',
          title: { en: 'Paderu AI/ML Bootcamp', te: 'పాడేరు AI/ML శిక్షణ' },
          description: { en: 'Free residential training' },
          category: 'AI/ML',
          eligibility: { minAge: 18, maxAge: 28, qualifications: ['graduate'], gender: 'all' },
          lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'published',
        });
      expect(createRes.status).toBe(201);
      const oppId = createRes.body.data._id;

      // Allow async fallback queue jobs to finish
      await waitFor(120);

      // Only eligibleYouth (Paderu) received notifications, NOT ineligibleYouth (Rampachodavaram)
      const eligibleNotifs = await Notification.find({ user: eligibleYouth._id }).lean();
      const ineligibleNotifs = await Notification.find({ user: ineligibleYouth._id }).lean();
      expect(eligibleNotifs).toHaveLength(1);
      expect(ineligibleNotifs).toHaveLength(0);

      expect(sentChannels.map((c) => c.channel)).toEqual(['push']);
      const deliveryLogs = await NotificationLog.find({ opportunityId: oppId, userId: eligibleYouth._id }).lean();
      expect(deliveryLogs.find((item) => item.channel === 'push').status).toBe('sent');
      expect(deliveryLogs.filter((item) => item.channel !== 'push').every((item) => item.status === 'skipped')).toBe(true);

      // Attempt duplicate dispatch for the same opportunity & verify dedupe
      const oppDoc = await Opportunity.findById(oppId).lean();
      const dupDispatch = await dispatchOpportunityNotifications(oppDoc, {
        kind: 'opportunity_published',
        awaitFallback: true,
      });
      expect(dupDispatch.inAppCreated).toBe(0);
      expect(dupDispatch.jobsQueued).toBe(0);
      expect(dupDispatch.skippedDuplicates).toBe(4);
    });
  });

  describe('Retry with Exponential Backoff, Dead-Letter & Admin Resend', () => {
    it('retries transient failures, dead-letters exhausted failures, and resends via admin API', async () => {
      let smsAttempts = 0;
      let emailAttempts = 0;

      await User.findByIdAndUpdate(eligibleYouth._id, {
        $set: {
          notificationPreferences: { web: false, push: false, sms: true, email: true, whatsapp: false },
          notificationConsent: { noticeVersion: 'notification-preferences-v1', smsGrantedAt: new Date(), emailGrantedAt: new Date() },
          notificationQuietHours: { enabled: false, startHour: 21, endHour: 8, timezone: 'Asia/Kolkata' },
        },
      });

      setChannelProviders({
        sms: async () => {
          smsAttempts += 1;
          throw new Error('Temporary SMS gateway timeout');
        },
        email: async () => {
          emailAttempts += 1;
          throw new Error('SMTP connection refused');
        },
      });

      const opp = await Opportunity.create({
        type: 'job',
        title: { en: 'Junior Engineer Drive' },
        description: { en: 'Recruitment drive' },
        category: 'Electrical',
        isAllItdas: false,
        itda: paderuItda._id,
        lastDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: 'published',
        createdBy: paderuAdminUser._id,
      });

      await dispatchOpportunityNotifications(opp, {
        kind: 'opportunity_published',
        awaitFallback: true,
        retryOptions: { maxAttempts: 3, baseDelayMs: 5 },
      });

      expect(smsAttempts).toBe(3);
      expect(emailAttempts).toBe(3);

      const smsLog = await NotificationLog.findOne({
        opportunityId: opp._id,
        userId: eligibleYouth._id,
        channel: 'sms',
      }).lean();
      expect(smsLog.status).toBe('failed');
      expect(smsLog.attempts).toBe(3);

      const emailLog = await NotificationLog.findOne({
        opportunityId: opp._id,
        userId: eligibleYouth._id,
        channel: 'email',
      }).lean();
      expect(emailLog.status).toBe('failed');
      expect(emailLog.deadLettered).toBe(true);
      expect(emailLog.error).toContain('SMTP connection refused');
      expect(getInMemoryDeadLetterJobs().length).toBeGreaterThanOrEqual(1);

      // Admin delivery report shows sent + failed + deadLettered counts
      const reportRes = await request(app)
        .get(`/api/v1/notifications/admin/opportunities/${opp._id}/report`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(reportRes.status).toBe(200);
      expect(reportRes.body.data.totals.failed).toBe(2);
      expect(reportRes.body.data.totals.deadLettered).toBe(1);
      expect(reportRes.body.data.channels.sms.sent).toBe(1);

      // Fix email provider and resend failed
      setChannelProviders({
        email: async () => ({ provider: 'mock-email', messageId: 'email-resent-ok' }),
      });

      const resendSummary = await resendFailedNotifications(opp._id, {
        channel: 'email',
        itdaScope: String(paderuItda._id),
        awaitFallback: true,
        retryOptions: { maxAttempts: 2, baseDelayMs: 5 },
      });
      expect(resendSummary.requeuedCount).toBe(1);

      const emailLogAfter = await NotificationLog.findById(emailLog._id).lean();
      expect(emailLogAfter.status).toBe('sent');
      expect(emailLogAfter.deadLettered).toBe(false);
    });
  });

  describe('Youth APIs (List, Unread Count, Mark Read / All Read) & Scheduled Reminders', () => {
    it('supports youth notification listing, unread counts, and mark read/all read', async () => {
      const opp1 = await Opportunity.create({
        type: 'exam',
        title: { en: 'APPSC Group 1' },
        description: { en: 'Exam notification' },
        category: 'Group1-4',
        isAllItdas: true,
        lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      const opp2 = await Opportunity.create({
        type: 'training',
        title: { en: 'Python Bootcamp' },
        description: { en: 'Coding camp' },
        category: 'Python',
        isAllItdas: false,
        itda: paderuItda._id,
        lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        status: 'published',
        createdBy: paderuAdminUser._id,
      });

      await dispatchOpportunityNotifications(opp1, { awaitFallback: true });
      await dispatchOpportunityNotifications(opp2, { awaitFallback: true });

      const countRes = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(countRes.status).toBe(200);
      expect(countRes.body.data.unreadCount).toBe(2);

      const listRes = await request(app)
        .get('/api/v1/notifications?isRead=false&page=1&limit=10')
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.items).toHaveLength(2);
      const firstNotifId = listRes.body.data.items[0]._id;

      // Mark one read
      const readOne = await request(app)
        .patch(`/api/v1/notifications/${firstNotifId}/read`)
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(readOne.status).toBe(200);
      expect(readOne.body.data.isRead).toBe(true);

      // Mark all remaining read
      const readAll = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(readAll.status).toBe(200);
      expect(readAll.body.data.modifiedCount).toBe(1);

      const countAfter = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(countAfter.body.data.unreadCount).toBe(0);

      // State admin report includes read count for opp2
      const report = await request(app)
        .get(`/api/v1/notifications/admin/opportunities/${opp2._id}/report`)
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(report.status).toBe(200);
      expect(report.body.data.totals.read).toBe(1);

      const unreadAgain = await request(app)
        .patch(`/api/v1/notifications/${firstNotifId}/unread`)
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(unreadAgain.status).toBe(200);
      expect(unreadAgain.body.data.isRead).toBe(false);

      const deleted = await request(app)
        .delete(`/api/v1/notifications/${firstNotifId}`)
        .set('Authorization', `Bearer ${eligibleYouthToken}`);
      expect(deleted.status).toBe(200);
      expect(deleted.body.data.deleted).toBe(true);

      const crossUserDelete = await request(app)
        .delete(`/api/v1/notifications/${listRes.body.data.items[1]._id}`)
        .set(
          'Authorization',
          `Bearer ${signToken(ROLES.YOUTH, { id: new mongoose.Types.ObjectId().toString() })}`
        );
      expect(crossUserDelete.status).toBe(404);
    });

    it('dispatches 3-day and 1-day deadline reminders without duplicates', async () => {
      const now = new Date('2026-12-10T09:00:00.000Z');

      await Opportunity.create({
        type: 'exam',
        title: { en: 'SSC Exam 3-Day Window' },
        description: { en: 'Closes in 3 days' },
        category: 'SSC',
        isAllItdas: false,
        itda: paderuItda._id,
        lastDate: new Date('2026-12-13T08:00:00.000Z'),
        status: 'published',
        createdBy: paderuAdminUser._id,
      });

      await Opportunity.create({
        type: 'job',
        title: { en: 'Banking Job 1-Day Window' },
        description: { en: 'Closes tomorrow' },
        category: 'Banking',
        isAllItdas: false,
        itda: paderuItda._id,
        lastDate: new Date('2026-12-11T08:00:00.000Z'),
        status: 'published',
        createdBy: paderuAdminUser._id,
      });

      const firstRun = await sendDeadlineReminders(now);
      expect(firstRun.threeDayOpportunities).toBe(1);
      expect(firstRun.oneDayOpportunities).toBe(1);

      const secondRun = await sendDeadlineReminders(now);
      expect(secondRun.remindersDispatched).toBe(0);

      const youthReminders = await Notification.find({
        user: eligibleYouth._id,
        kind: { $in: ['reminder_3d', 'reminder_1d'] },
      }).lean();
      expect(youthReminders).toHaveLength(2);
    });
  });
});
