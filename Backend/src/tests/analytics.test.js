import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { Application } from '../models/Application.model.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { clearMemoryCache } from '../services/cache.service.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    callback(null, Buffer.from(data, 'binary'));
  });
}

describe('Phase 10 Dashboard Analytics & Report Exports', () => {
  let paderuItda;
  let chinturItda;
  let stateAdminUser;
  let paderuAdminUser;
  let stateAdminToken;
  let paderuAdminToken;
  let youthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    clearMemoryCache();
    await Promise.all([
      Application.deleteMany({}),
      NotificationLog.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);

    const district = await District.create({ name: 'Alluri Sitharama Raju', code: 'AP-ASR' });
    paderuItda = await Itda.create({ name: 'Paderu', code: 'ITDA-PAD', district: district._id });
    chinturItda = await Itda.create({ name: 'Chintur', code: 'ITDA-CHT', district: district._id });

    stateAdminUser = await User.create({
      fullName: 'State Admin',
      role: ROLES.STATE_ADMIN,
      mobile: '9500000001',
    });

    paderuAdminUser = await User.create({
      fullName: 'Paderu Admin',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
      mobile: '9500000002',
    });

    const [y1, y2, y3] = await User.insertMany([
      {
        fullName: 'Youth 19 Graduate',
        dob: dobForAge(19),
        gender: 'female',
        itda: paderuItda._id,
        educationQualification: 'graduate',
        role: ROLES.YOUTH,
        isActive: true,
      },
      {
        fullName: 'Youth 24 Diploma',
        dob: dobForAge(24),
        gender: 'male',
        itda: paderuItda._id,
        educationQualification: 'diploma',
        role: ROLES.YOUTH,
        isActive: true,
      },
      {
        fullName: 'Chintur Youth 28',
        dob: dobForAge(28),
        gender: 'female',
        itda: chinturItda._id,
        educationQualification: 'post_graduate',
        role: ROLES.YOUTH,
        isActive: true,
      },
    ]);

    const jobOpp = await Opportunity.create({
      type: 'job',
      title: { en: 'Junior Technician' },
      description: { en: 'Job placement drive' },
      category: 'Electrical',
      isAllItdas: false,
      itda: paderuItda._id,
      lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      status: 'published',
      createdBy: paderuAdminUser._id,
    });

    const trainingOpp = await Opportunity.create({
      type: 'training',
      title: { en: 'Python Bootcamp' },
      description: { en: 'Skill training' },
      category: 'Python',
      isAllItdas: true,
      lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      status: 'published',
      createdBy: stateAdminUser._id,
    });

    await Application.insertMany([
      { user: y1._id, opportunity: jobOpp._id, itda: paderuItda._id, status: 'selected' },
      { user: y2._id, opportunity: jobOpp._id, itda: paderuItda._id, status: 'shortlisted' },
      { user: y3._id, opportunity: trainingOpp._id, itda: chinturItda._id, status: 'selected' },
    ]);

    await NotificationLog.insertMany([
      {
        opportunityId: jobOpp._id,
        userId: y1._id,
        itdaId: paderuItda._id,
        channel: 'in_app',
        kind: 'opportunity_published',
        status: 'read',
      },
      {
        opportunityId: jobOpp._id,
        userId: y2._id,
        itdaId: paderuItda._id,
        channel: 'sms',
        kind: 'opportunity_published',
        status: 'sent',
      },
      {
        opportunityId: trainingOpp._id,
        userId: y3._id,
        itdaId: chinturItda._id,
        channel: 'email',
        kind: 'opportunity_published',
        status: 'failed',
        deadLettered: true,
      },
    ]);

    stateAdminToken = signToken(ROLES.STATE_ADMIN, { id: String(stateAdminUser._id) });
    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    youthToken = signToken(ROLES.YOUTH, { id: String(y1._id), itdaId: String(paderuItda._id) });
  });

  afterAll(async () => {
    clearMemoryCache();
    await Promise.all([
      Application.deleteMany({}),
      NotificationLog.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await disconnectDB();
  });

  describe('Dashboard Metrics, ITDA Scope & Caching', () => {
    it('computes state-wide dashboard aggregates, placements, delivery rates, and caches responses', async () => {
      const youthAttempt = await request(app)
        .get('/api/v1/analytics/dashboard')
        .set('Authorization', `Bearer ${youthToken}`);
      expect(youthAttempt.status).toBe(403);

      const first = await request(app)
        .get('/api/v1/analytics/dashboard')
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(first.status).toBe(200);
      expect(first.body.data.cached).toBe(false);
      expect(first.body.data.demographics.totalRegisteredYouth).toBe(3);
      expect(first.body.data.opportunities.activeOpportunities).toBe(2);
      expect(first.body.data.applicationsFunnel).toEqual(
        expect.objectContaining({
          totalApplications: 3,
          shortlisted: 1,
          selected: 2,
        })
      );
      expect(first.body.data.notificationRates).toEqual(
        expect.objectContaining({
          totalLogs: 3,
          read: 1,
          sent: 1,
          failed: 1,
          deadLettered: 1,
          deliveryRatePct: 66.67,
        })
      );

      const paderuPlacement = first.body.data.placementsByItda.find((p) => p.itdaName === 'Paderu');
      expect(paderuPlacement.jobPlacements).toBe(1);
      expect(paderuPlacement.placementRatePct).toBe(50);

      // Second call hits cache
      const second = await request(app)
        .get('/api/v1/analytics/dashboard')
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(second.status).toBe(200);
      expect(second.body.data.cached).toBe(true);

      // refresh=true bypasses cache
      const refreshed = await request(app)
        .get('/api/v1/analytics/dashboard?refresh=true')
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(refreshed.status).toBe(200);
      expect(refreshed.body.data.cached).toBe(false);
    });

    it('strictly scopes analytics for itda_admin and blocks cross-ITDA queries', async () => {
      const crossItda = await request(app)
        .get(`/api/v1/analytics/dashboard?itda=${chinturItda._id}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(crossItda.status).toBe(403);

      const scoped = await request(app)
        .get('/api/v1/analytics/youth-demographics')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(scoped.status).toBe(200);
      expect(scoped.body.data.totalRegisteredYouth).toBe(2);
      expect(scoped.body.data.youthByItda).toHaveLength(1);
      expect(scoped.body.data.youthByItda[0].itdaName).toBe('Paderu');
    });
  });

  describe('Report Downloads (CSV, Excel, PDF)', () => {
    it('exports analytics reports in CSV, XLSX, and PDF formats', async () => {
      const csvRes = await request(app)
        .get('/api/v1/analytics/reports/export?format=csv&type=overview')
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain('YUVATHA AP Analytics Report');
      expect(csvRes.text).toContain('Paderu');

      const xlsxRes = await request(app)
        .get('/api/v1/analytics/reports/export?format=xlsx&type=placement')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .buffer(true)
        .parse(binaryParser);
      expect(xlsxRes.status).toBe(200);
      expect(xlsxRes.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(xlsxRes.body.slice(0, 2).toString('utf8')).toBe('PK');

      const pdfRes = await request(app)
        .get('/api/v1/analytics/reports/export?format=pdf&type=overview')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .buffer(true)
        .parse(binaryParser);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
      expect(pdfRes.body.slice(0, 5).toString('utf8')).toBe('%PDF-');
    });
  });
});
