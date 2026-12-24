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
import { Notification } from '../models/Notification.model.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

describe('Phase 9 Applications & Tracking API', () => {
  let paderuItda;
  let seethampetaItda;
  let stateAdminUser;
  let paderuAdminUser;
  let paderuYouth1;
  let paderuYouth2;
  let ineligibleYouth;
  let seethampetaYouth;
  let stateAdminToken;
  let paderuAdminToken;
  let paderuYouth1Token;
  let paderuYouth2Token;
  let ineligibleYouthToken;
  let seethampetaYouthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    await Promise.all([
      Application.deleteMany({}),
      NotificationLog.deleteMany({}),
      Notification.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);

    const district = await District.create({ name: 'Alluri Sitharama Raju', code: 'AP-ASR' });
    paderuItda = await Itda.create({ name: 'Paderu', code: 'ITDA-PAD', district: district._id });
    seethampetaItda = await Itda.create({
      name: 'Seethampeta',
      code: 'ITDA-STM',
      district: district._id,
    });

    stateAdminUser = await User.create({
      fullName: 'State Admin',
      role: ROLES.STATE_ADMIN,
      mobile: '9400000001',
    });

    paderuAdminUser = await User.create({
      fullName: 'Paderu Admin',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
      mobile: '9400000002',
    });

    paderuYouth1 = await User.create({
      fullName: 'Arjun Paderu',
      dob: dobForAge(22),
      gender: 'male',
      mobile: '9400000003',
      email: 'arjun@example.com',
      itda: paderuItda._id,
      educationQualification: 'graduate',
      interestedTrainings: ['MERN'],
      role: ROLES.YOUTH,
      isActive: true,
    });

    paderuYouth2 = await User.create({
      fullName: 'Lakshmi Paderu',
      dob: dobForAge(24),
      gender: 'female',
      mobile: '9400000004',
      email: 'lakshmi@example.com',
      itda: paderuItda._id,
      educationQualification: 'graduate',
      interestedTrainings: ['MERN'],
      role: ROLES.YOUTH,
      isActive: true,
    });

    ineligibleYouth = await User.create({
      fullName: 'Underqualified Youth',
      dob: dobForAge(20),
      gender: 'male',
      mobile: '9400000005',
      itda: paderuItda._id,
      educationQualification: '10th',
      role: ROLES.YOUTH,
      isActive: true,
    });

    seethampetaYouth = await User.create({
      fullName: 'Ramesh Seethampeta',
      dob: dobForAge(23),
      gender: 'male',
      mobile: '9400000006',
      itda: seethampetaItda._id,
      educationQualification: 'graduate',
      interestedTrainings: ['MERN'],
      role: ROLES.YOUTH,
      isActive: true,
    });

    stateAdminToken = signToken(ROLES.STATE_ADMIN, { id: String(stateAdminUser._id) });
    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    paderuYouth1Token = signToken(ROLES.YOUTH, {
      id: String(paderuYouth1._id),
      itdaId: String(paderuItda._id),
    });
    paderuYouth2Token = signToken(ROLES.YOUTH, {
      id: String(paderuYouth2._id),
      itdaId: String(paderuItda._id),
    });
    ineligibleYouthToken = signToken(ROLES.YOUTH, {
      id: String(ineligibleYouth._id),
      itdaId: String(paderuItda._id),
    });
    seethampetaYouthToken = signToken(ROLES.YOUTH, {
      id: String(seethampetaYouth._id),
      itdaId: String(seethampetaItda._id),
    });
  });

  afterAll(async () => {
    await Promise.all([
      Application.deleteMany({}),
      NotificationLog.deleteMany({}),
      Notification.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await disconnectDB();
  });

  describe('Youth Apply, Duplicate Prevention, Eligibility Re-check & Withdraw', () => {
    it('validates eligibility on apply, prevents duplicate applications, and supports withdraw with notification', async () => {
      const opp = await Opportunity.create({
        type: 'training',
        title: { en: 'Paderu Graduate MERN Training' },
        description: { en: 'Graduate MERN batch' },
        category: 'MERN',
        isAllItdas: false,
        itda: paderuItda._id,
        eligibility: {
          minAge: 18,
          maxAge: 28,
          qualifications: ['graduate'],
          gender: 'all',
          interests: ['MERN'],
        },
        lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        status: 'published',
        createdBy: paderuAdminUser._id,
      });

      // Ineligible qualification (10th) rejected
      const badQualRes = await request(app)
        .post(`/api/v1/applications/opportunities/${opp._id}`)
        .set('Authorization', `Bearer ${ineligibleYouthToken}`)
        .send({ remarks: 'Interested' });
      expect(badQualRes.status).toBe(403);
      expect(badQualRes.body.errors[0].field).toBe('educationQualification');

      // Different ITDA rejected
      const wrongItdaRes = await request(app)
        .post(`/api/v1/applications/opportunities/${opp._id}`)
        .set('Authorization', `Bearer ${seethampetaYouthToken}`)
        .send({});
      expect(wrongItdaRes.status).toBe(403);

      // Eligible youth applies
      const applyRes = await request(app)
        .post(`/api/v1/applications/opportunities/${opp._id}`)
        .set('Authorization', `Bearer ${paderuYouth1Token}`)
        .send({ remarks: 'Ready for batch 1' });
      expect(applyRes.status).toBe(201);
      expect(applyRes.body.data.status).toBe('applied');
      expect(applyRes.body.data.statusHistory).toHaveLength(1);
      const appId = applyRes.body.data._id;

      // Duplicate application blocked (409)
      const dupRes = await request(app)
        .post(`/api/v1/applications/opportunities/${opp._id}`)
        .set('Authorization', `Bearer ${paderuYouth1Token}`)
        .send({});
      expect(dupRes.status).toBe(409);

      // List my applications
      const myRes = await request(app)
        .get('/api/v1/applications/me')
        .set('Authorization', `Bearer ${paderuYouth1Token}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body.data.items).toHaveLength(1);

      // Withdraw application & verify notification created
      const withdrawRes = await request(app)
        .patch(`/api/v1/applications/me/${appId}/withdraw`)
        .set('Authorization', `Bearer ${paderuYouth1Token}`)
        .send({ remarks: 'Joined another course' });
      expect(withdrawRes.status).toBe(200);
      expect(withdrawRes.body.data.status).toBe('withdrawn');
      expect(withdrawRes.body.data.statusHistory).toHaveLength(2);

      const withdrawNotif = await Notification.findOne({
        user: paderuYouth1._id,
        kind: 'application_withdrawn',
      }).lean();
      expect(withdrawNotif).toBeTruthy();
    });
  });

  describe('Admin ITDA-Scoped Listing, Bulk Status Update, Notifications & CSV Export', () => {
    it('scopes applicants to admin ITDA, updates statuses with notifications, and exports CSV', async () => {
      const stateOpp = await Opportunity.create({
        type: 'coaching',
        title: { en: 'APPSC State Coaching' },
        description: { en: 'Statewide graduate coaching' },
        category: 'APPSC',
        isAllItdas: true,
        eligibility: { minAge: 18, maxAge: 30, qualifications: ['graduate'], gender: 'all' },
        lastDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      const app1 = await request(app)
        .post(`/api/v1/applications/opportunities/${stateOpp._id}`)
        .set('Authorization', `Bearer ${paderuYouth1Token}`)
        .send({ remarks: 'Paderu 1' });
      const app2 = await request(app)
        .post(`/api/v1/applications/opportunities/${stateOpp._id}`)
        .set('Authorization', `Bearer ${paderuYouth2Token}`)
        .send({ remarks: 'Paderu 2' });
      const app3 = await request(app)
        .post(`/api/v1/applications/opportunities/${stateOpp._id}`)
        .set('Authorization', `Bearer ${seethampetaYouthToken}`)
        .send({ remarks: 'Seethampeta 1' });

      expect(app1.status).toBe(201);
      expect(app2.status).toBe(201);
      expect(app3.status).toBe(201);

      // Paderu ITDA admin sees ONLY the 2 Paderu applicants (never Seethampeta!)
      const paderuList = await request(app)
        .get(`/api/v1/applications/opportunities/${stateOpp._id}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(paderuList.status).toBe(200);
      expect(paderuList.body.data.items).toHaveLength(2);

      // State admin sees all 3
      const stateList = await request(app)
        .get(`/api/v1/applications/opportunities/${stateOpp._id}`)
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(stateList.status).toBe(200);
      expect(stateList.body.data.items).toHaveLength(3);

      // Paderu ITDA admin cannot bulk-update Seethampeta applicant
      const crossItdaBulk = await request(app)
        .patch(`/api/v1/applications/opportunities/${stateOpp._id}/bulk-status`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          applicationIds: [app3.body.data._id],
          status: 'shortlisted',
        });
      expect(crossItdaBulk.status).toBe(403);

      // Paderu ITDA admin bulk-shortlists both Paderu applicants
      const bulkRes = await request(app)
        .patch(`/api/v1/applications/opportunities/${stateOpp._id}/bulk-status`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          applicationIds: [app1.body.data._id, app2.body.data._id],
          status: 'shortlisted',
          remarks: 'Document verification passed',
        });
      expect(bulkRes.status).toBe(200);
      expect(bulkRes.body.data.updatedCount).toBe(2);

      // Single status update to "selected" triggers second distinct notification
      const selectRes = await request(app)
        .patch(`/api/v1/applications/${app1.body.data._id}/status`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({ status: 'selected', remarks: 'Final merit list' });
      expect(selectRes.status).toBe(200);
      expect(selectRes.body.data.status).toBe('selected');
      expect(selectRes.body.data.statusHistory).toHaveLength(3);

      const youth1Notifs = await Notification.find({ user: paderuYouth1._id }).lean();
      expect(youth1Notifs.map((n) => n.kind).sort()).toEqual([
        'application_selected',
        'application_shortlisted',
      ]);

      // CSV export is ITDA-scoped for paderuAdmin
      const csvRes = await request(app)
        .get(`/api/v1/applications/opportunities/${stateOpp._id}/export`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain('Arjun Paderu');
      expect(csvRes.text).toContain('Lakshmi Paderu');
      expect(csvRes.text).not.toContain('Ramesh Seethampeta');
    });
  });
});
