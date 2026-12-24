import fs from 'node:fs/promises';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { closeExpiredOpportunities } from '../jobs/opportunityClose.job.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function futureDate(daysAhead = 15) {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastDate(daysAgo = 3) {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

describe('Phase 5 Opportunities Module API', () => {
  let paderuItda;
  let rampachodavaramItda;
  let stateAdminUser;
  let paderuAdminUser;
  let youthUser;
  let stateAdminToken;
  let paderuAdminToken;
  let youthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    await Promise.all([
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
      mobile: '9000000001',
    });

    paderuAdminUser = await User.create({
      fullName: 'Paderu ITDA Admin',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
      mobile: '9000000002',
    });

    youthUser = await User.create({
      fullName: 'Sita Tribal Youth',
      dob: dobForAge(22),
      gender: 'female',
      mobile: '9000000003',
      itda: paderuItda._id,
      educationQualification: 'graduate',
      interestedTrainings: ['MERN', 'Python'],
      interestedJobs: ['APPSC'],
      skills: ['JavaScript'],
      role: ROLES.YOUTH,
    });

    stateAdminToken = signToken(ROLES.STATE_ADMIN, { id: String(stateAdminUser._id) });
    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    youthToken = signToken(ROLES.YOUTH, {
      id: String(youthUser._id),
      itdaId: String(paderuItda._id),
    });
  });

  afterAll(async () => {
    await Promise.all([
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await fs.rm(path.resolve(process.cwd(), 'uploads/opportunities'), {
      recursive: true,
      force: true,
    });
    await disconnectDB();
  });

  describe('Role & ITDA Scope CRUD', () => {
    it('enforces ITDA scope for itda_admin and allows state_admin state-wide creation', async () => {
      // Youth cannot create
      const youthCreate = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${youthToken}`)
        .send({
          type: 'training',
          title: { en: 'MERN Bootcamp' },
          description: { en: 'Full stack training' },
          category: 'MERN',
          lastDate: futureDate(10),
        });
      expect(youthCreate.status).toBe(403);

      // itda_admin cannot create for "all" ITDAs
      const itdaAllRes = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          type: 'training',
          title: { en: 'All ITDA Drive' },
          description: { en: 'Should fail for itda_admin' },
          category: 'Python',
          itda: 'all',
          lastDate: futureDate(10),
        });
      expect(itdaAllRes.status).toBe(403);

      // itda_admin cannot create for another ITDA
      const otherItdaRes = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          type: 'training',
          title: { en: 'Rampachodavaram Drive' },
          description: { en: 'Should fail' },
          category: 'Python',
          itda: String(rampachodavaramItda._id),
          lastDate: futureDate(10),
        });
      expect(otherItdaRes.status).toBe(403);

      // state_admin creates an "all" ITDA opportunity
      const stateCreate = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({
          type: 'exam',
          title: { en: 'APPSC Group 2 Coaching', te: 'ఏపీపీఎస్సీ గ్రూప్ 2 కోచింగ్' },
          description: { en: 'Free residential coaching across AP ITDAs' },
          category: 'APPSC',
          itda: 'all',
          eligibility: { minAge: 21, maxAge: 30, qualifications: ['graduate'], gender: 'all' },
          lastDate: futureDate(20),
          status: 'published',
        });
      expect(stateCreate.status).toBe(201);
      expect(stateCreate.body.data.itda).toBe('all');

      // itda_admin creates opportunity in Paderu (auto-scoped when itda omitted)
      const paderuCreate = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          type: 'skill_course',
          title: { en: 'Paderu MERN Stack Batch' },
          description: { en: 'Hands-on MERN training at Paderu' },
          category: 'MERN',
          lastDate: futureDate(12),
          status: 'published',
        });
      expect(paderuCreate.status).toBe(201);
      expect(paderuCreate.body.data.itda._id).toBe(String(paderuItda._id));

      // itda_admin admin-list sees only Paderu (not state-wide "all")
      const paderuAdminList = await request(app)
        .get('/api/v1/opportunities/admin')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(paderuAdminList.status).toBe(200);
      expect(paderuAdminList.body.data.items).toHaveLength(1);
      expect(paderuAdminList.body.data.items[0]._id).toBe(paderuCreate.body.data._id);

      // itda_admin cannot update state_admin's "all" opportunity
      const forbiddenPatch = await request(app)
        .patch(`/api/v1/opportunities/${stateCreate.body.data._id}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({ applyLink: 'https://example.gov.in' });
      expect(forbiddenPatch.status).toBe(403);
    });
  });

  describe('PDF Upload & Validation', () => {
    it('uploads and deletes valid PDF attachments and rejects non-PDF files', async () => {
      const created = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          type: 'jobfair',
          title: { en: 'Paderu Mega Job Fair' },
          description: { en: 'District level placement drive' },
          category: 'Electrical',
          lastDate: futureDate(10),
          status: 'draft',
        });
      const oppId = created.body.data._id;

      // Reject non-PDF
      const badUpload = await request(app)
        .post(`/api/v1/opportunities/${oppId}/attachments`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .attach('attachments', Buffer.from('not a pdf'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        });
      expect(badUpload.status).toBe(400);

      // Accept valid PDF
      const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
      const goodUpload = await request(app)
        .post(`/api/v1/opportunities/${oppId}/attachments`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .attach('attachments', pdfBytes, {
          filename: 'notification.pdf',
          contentType: 'application/pdf',
        });
      expect(goodUpload.status).toBe(201);
      expect(goodUpload.body.data.attachments).toHaveLength(1);
      const attachmentId = goodUpload.body.data.attachments[0]._id;

      // Delete attachment
      const delAtt = await request(app)
        .delete(`/api/v1/opportunities/${oppId}/attachments/${attachmentId}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(delAtt.status).toBe(200);
      expect(delAtt.body.data.attachments).toHaveLength(0);
    });
  });

  describe('Public Listing, Search, Recommended For Me & Auto-Close Cron', () => {
    it('filters public listings and ranks personalized recommendations accurately', async () => {
      // 1. Draft (should NOT appear in public list)
      await Opportunity.create({
        type: 'training',
        title: { en: 'Hidden Draft Training' },
        description: { en: 'Unpublished' },
        category: 'Java',
        isAllItdas: true,
        lastDate: futureDate(10),
        status: 'draft',
        createdBy: stateAdminUser._id,
      });

      // 2. Published, matches youth ITDA + MERN interest (highest match score)
      await Opportunity.create({
        type: 'training',
        title: { en: 'Paderu MERN Intensive', te: 'పాడేరు మెర్న్ శిక్షణ' },
        description: { en: 'MERN stack coding' },
        category: 'MERN',
        isAllItdas: false,
        itda: paderuItda._id,
        eligibility: { minAge: 18, maxAge: 28, qualifications: ['graduate'], gender: 'female' },
        lastDate: futureDate(15),
        status: 'published',
        createdBy: paderuAdminUser._id,
      });

      // 3. Published, "all" ITDAs, no matching interest (lower score)
      await Opportunity.create({
        type: 'skill_course',
        title: { en: 'Electrical Wiring Course' },
        description: { en: 'Basic electrical skills' },
        category: 'Electrical',
        isAllItdas: true,
        eligibility: { minAge: 18, maxAge: 30, qualifications: [], gender: 'all' },
        lastDate: futureDate(8),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      // 4. Published, different ITDA (should NOT appear in youth recommendations)
      await Opportunity.create({
        type: 'job',
        title: { en: 'Rampachodavaram Only Job' },
        description: { en: 'Other ITDA only' },
        category: 'Python',
        isAllItdas: false,
        itda: rampachodavaramItda._id,
        eligibility: { minAge: 18, maxAge: 30, qualifications: [], gender: 'all' },
        lastDate: futureDate(12),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      // 5. Published, age out of range (25-30 while youth is 22)
      await Opportunity.create({
        type: 'job',
        title: { en: 'Senior Supervisor 25+' },
        description: { en: 'Requires age 25+' },
        category: 'Leadership',
        isAllItdas: true,
        eligibility: { minAge: 25, maxAge: 30, qualifications: ['graduate'], gender: 'all' },
        lastDate: futureDate(12),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      // Public listing excludes draft
      const publicRes = await request(app).get('/api/v1/opportunities?search=MERN');
      expect(publicRes.status).toBe(200);
      expect(publicRes.body.data.items).toHaveLength(1);
      expect(publicRes.body.data.items[0].title.en).toBe('Paderu MERN Intensive');

      // Recommended for youth returns only #2 and #3, with #2 ranked first
      const recRes = await request(app)
        .get('/api/v1/opportunities/recommended')
        .set('Authorization', `Bearer ${youthToken}`);
      expect(recRes.status).toBe(200);
      expect(recRes.body.data.items).toHaveLength(2);
      expect(recRes.body.data.items[0].title.en).toBe('Paderu MERN Intensive');
      expect(recRes.body.data.items[0].matchScore).toBeGreaterThan(
        recRes.body.data.items[1].matchScore
      );
    });

    it('auto-closes published opportunities past lastDate via cron job function', async () => {
      const expired = await Opportunity.create({
        type: 'exam',
        title: { en: 'Expired Exam Notification' },
        description: { en: 'Past deadline' },
        category: 'SSC',
        isAllItdas: true,
        lastDate: pastDate(2),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      const active = await Opportunity.create({
        type: 'exam',
        title: { en: 'Upcoming Exam Notification' },
        description: { en: 'Future deadline' },
        category: 'SSC',
        isAllItdas: true,
        lastDate: futureDate(10),
        status: 'published',
        createdBy: stateAdminUser._id,
      });

      const summary = await closeExpiredOpportunities();
      expect(summary.modifiedCount).toBe(1);

      const [expiredAfter, activeAfter] = await Promise.all([
        Opportunity.findById(expired._id).lean(),
        Opportunity.findById(active._id).lean(),
      ]);

      expect(expiredAfter.status).toBe('closed');
      expect(expiredAfter.closedAt).toBeTruthy();
      expect(activeAfter.status).toBe('published');
    });
  });
});
