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
import { Otp } from '../models/Otp.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { SupportTicket } from '../models/SupportTicket.model.js';
import { User } from '../models/User.model.js';
import { clearMemoryCache } from '../services/cache.service.js';
import { hashToken } from '../utils/crypto.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

describe('Phase 11 Support, i18n, Hardening, Docs & E2E Critical Flow', () => {
  let paderuItda;
  let seethampetaItda;
  let paderuAdminUser;
  let paderuYouth;
  let seethampetaYouth;
  let paderuAdminToken;
  let stateAdminToken;
  let paderuYouthToken;
  let seethampetaYouthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    clearMemoryCache();
    await Promise.all([
      SupportTicket.deleteMany({}),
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

    paderuAdminUser = await User.create({
      fullName: 'Paderu Admin',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
      mobile: '9600000001',
    });

    paderuYouth = await User.create({
      fullName: 'Kiran Paderu',
      dob: dobForAge(22),
      gender: 'male',
      mobile: '9600000002',
      email: 'kiran@example.com',
      itda: paderuItda._id,
      educationQualification: 'graduate',
      interestedTrainings: ['MERN'],
      role: ROLES.YOUTH,
      isActive: true,
    });

    seethampetaYouth = await User.create({
      fullName: 'Suma Seethampeta',
      dob: dobForAge(23),
      gender: 'female',
      mobile: '9600000003',
      itda: seethampetaItda._id,
      educationQualification: 'graduate',
      role: ROLES.YOUTH,
      isActive: true,
    });

    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    stateAdminToken = signToken(ROLES.STATE_ADMIN);
    paderuYouthToken = signToken(ROLES.YOUTH, {
      id: String(paderuYouth._id),
      itdaId: String(paderuItda._id),
    });
    seethampetaYouthToken = signToken(ROLES.YOUTH, {
      id: String(seethampetaYouth._id),
      itdaId: String(seethampetaItda._id),
    });
  });

  afterAll(async () => {
    clearMemoryCache();
    await Promise.all([
      SupportTicket.deleteMany({}),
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

  describe('Youth registration age boundaries', () => {
    it.each([
      [17, 400],
      [18, 201],
      [30, 201],
      [31, 400],
    ])(
      'accepts age %i with the current 18–30 rule (expected status %i)',
      async (age, expectedStatus) => {
        const mobile = `9700000${String(age).padStart(2, '0')}1`;
        const otp = '123456';
        await Otp.create({
          mobile,
          purpose: 'register',
          otpHash: hashToken(`${mobile}:register:${otp}`),
          attempts: 0,
          maxAttempts: 5,
          lastSentAt: new Date(),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        });
        const response = await request(app)
          .post('/api/v1/auth/register')
          .send({
            fullName: `Age Boundary ${age}`,
            dob: dobForAge(age).toISOString(),
            gender: 'female',
            mobile,
            otp,
            password: 'TestPassword123',
            itda: String(paderuItda._id),
            educationQualification: 'graduate',
          });

        expect(response.status).toBe(expectedStatus);
        await User.deleteMany({ mobile });
      }
    );
  });

  describe('Help & Support Tickets (Create / Track / Respond / ITDA Scope)', () => {
    it('accepts the public website contact form and mounts the production auth/profile routes', async () => {
      const contact = await request(app).post('/api/v1/support/contact').send({
        name: 'Website Visitor',
        email: 'visitor@example.com',
        message: 'I need help finding an opportunity in my area.',
      });
      expect(contact.status).toBe(201);
      expect(contact.body.data.received).toBe(true);
      expect(await SupportTicket.countDocuments({ submitterEmail: 'visitor@example.com' })).toBe(1);

      const loginValidation = await request(app).post('/api/v1/auth/login').send({});
      expect(loginValidation.status).toBe(400);
      const profileUnauthorized = await request(app).get('/api/v1/users/me');
      expect(profileUnauthorized.status).toBe(401);
    });

    it('supports youth ticket lifecycle and ITDA-scoped admin responses', async () => {
      const t1 = await request(app)
        .post('/api/v1/support/tickets')
        .set('Authorization', `Bearer ${paderuYouthToken}`)
        .send({
          category: 'application',
          priority: 'high',
          subject: 'Need help uploading certificate',
          description: 'Portal showed timeout when submitting application.',
        });
      expect(t1.status).toBe(201);
      expect(t1.body.data.ticketNumber).toMatch(/^TKT-/);
      const paderuTicketId = t1.body.data._id;

      const t2 = await request(app)
        .post('/api/v1/support/tickets')
        .set('Authorization', `Bearer ${seethampetaYouthToken}`)
        .send({
          category: 'technical',
          subject: 'Seethampeta login issue',
          description: 'Need OTP assistance.',
        });
      expect(t2.status).toBe(201);
      const seethampetaTicketId = t2.body.data._id;

      // Youth lists & replies to own ticket
      const myRes = await request(app)
        .get('/api/v1/support/tickets/me')
        .set('Authorization', `Bearer ${paderuYouthToken}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body.data.items).toHaveLength(1);

      const youthReply = await request(app)
        .post(`/api/v1/support/tickets/me/${paderuTicketId}/responses`)
        .set('Authorization', `Bearer ${paderuYouthToken}`)
        .send({ message: 'Still facing issue on mobile.' });
      expect(youthReply.status).toBe(200);
      expect(youthReply.body.data.responses).toHaveLength(1);

      // Paderu ITDA admin sees only Paderu ticket and is blocked from Seethampeta ticket
      const adminList = await request(app)
        .get('/api/v1/support/tickets/admin')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(adminList.status).toBe(200);
      expect(adminList.body.data.items).toHaveLength(1);

      const crossItda = await request(app)
        .get(`/api/v1/support/tickets/admin/${seethampetaTicketId}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(crossItda.status).toBe(403);

      // Paderu admin responds & resolves ticket
      const adminRespond = await request(app)
        .post(`/api/v1/support/tickets/admin/${paderuTicketId}/respond`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({ message: 'Issue resolved, please retry now.', status: 'resolved' });
      expect(adminRespond.status).toBe(200);
      expect(adminRespond.body.data.status).toBe('resolved');
      expect(adminRespond.body.data.resolvedAt).toBeTruthy();
      expect(adminRespond.body.data.responses).toHaveLength(2);
    });
  });

  describe('Telugu + English i18n Middleware', () => {
    it('localizes response messages to Telugu when Accept-Language or ?lang=te is sent', async () => {
      const teRes = await request(app)
        .get('/api/v1/health')
        .set('Accept-Language', 'te-IN,te;q=0.9');
      expect(teRes.status).toBe(200);
      expect(teRes.headers['content-language']).toBe('te');
      expect(teRes.body.message).toBe('సేవ ఆరోగ్య తనిఖీ విజయవంతమైంది');

      const te404 = await request(app).get('/api/v1/unknown-route?lang=te');
      expect(te404.status).toBe(404);
      expect(te404.body.message).toContain('మార్గం కనుగొనబడలేదు');

      const enRes = await request(app).get('/api/v1/health?lang=en');
      expect(enRes.status).toBe(200);
      expect(enRes.headers['content-language']).toBe('en');
      expect(enRes.body.message).toBe('Service health check passed');
    });
  });

  describe('Hardening: Sanitization (NoSQL & XSS) & PDF Magic-Byte Validation', () => {
    it('strips NoSQL operators and XSS scripts from request inputs', async () => {
      const res = await request(app)
        .post('/api/v1/support/tickets')
        .set('Authorization', `Bearer ${paderuYouthToken}`)
        .send({
          category: 'other',
          subject: '<script>alert("xss")</script>Profile Help',
          description: 'Please update <b>my</b> details cleanly.',
          $gt: '',
          nested: { $ne: null, safe: 'ok' },
        });
      expect(res.status).toBe(201);
      expect(res.body.data.subject).toBe('Profile Help');
      expect(res.body.data.description).toBe('Please update my details cleanly.');
    });

    it('rejects spoofed PDF files lacking valid %PDF- magic bytes', async () => {
      const opp = await Opportunity.create({
        type: 'training',
        title: { en: 'Security Test Training' },
        description: { en: 'Testing upload validation' },
        category: 'Python',
        isAllItdas: false,
        itda: paderuItda._id,
        lastDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: 'draft',
        createdBy: paderuAdminUser._id,
      });

      const spoofedUpload = await request(app)
        .post(`/api/v1/opportunities/${opp._id}/attachments`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .attach('attachments', Buffer.from('<html>not a real pdf</html>'), {
          filename: 'spoofed.pdf',
          contentType: 'application/pdf',
        });

      expect(spoofedUpload.status).toBe(400);
      expect(spoofedUpload.body.message).toContain('not a valid PDF document');
    });
  });

  describe('Swagger / OpenAPI Docs & Postman Export', () => {
    it('serves OpenAPI JSON, Swagger UI HTML, and Postman v2.1 collection', async () => {
      const openApiRes = await request(app).get('/api/v1/docs.json');
      expect(openApiRes.status).toBe(200);
      expect(openApiRes.body.openapi).toBe('3.0.3');
      expect(openApiRes.body.paths['/opportunities']).toBeTruthy();

      const swaggerUiRes = await request(app).get('/api/v1/docs/');
      expect(swaggerUiRes.status).toBe(200);
      expect(swaggerUiRes.text).toContain('Swagger UI');

      const postmanRes = await request(app).get('/api/v1/docs/postman.json');
      expect(postmanRes.status).toBe(200);
      expect(postmanRes.body.info.schema).toContain('collection/v2.1.0');
      expect(postmanRes.body.item.length).toBeGreaterThanOrEqual(6);
    });
  });

  describe('End-to-End Critical Flow', () => {
    it('executes full publish -> notify -> apply -> select -> analytics pipeline', async () => {
      // 1. Admin publishes Paderu job opportunity
      const pubRes = await request(app)
        .post('/api/v1/opportunities')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          type: 'job',
          title: { en: 'Paderu Field Engineer', te: 'పాడేరు ఫీల్డ్ ఇంజనీర్' },
          description: { en: 'Full-time engineering role' },
          category: 'MERN',
          eligibility: { minAge: 18, maxAge: 30, qualifications: ['graduate'], gender: 'all' },
          lastDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'published',
        });
      expect(pubRes.status).toBe(201);
      const oppId = pubRes.body.data._id;

      // 2. Eligible youth receives in-app notification
      const notifRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${paderuYouthToken}`);
      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.unreadCount).toBe(1);

      // 3. Youth applies
      const applyRes = await request(app)
        .post(`/api/v1/applications/opportunities/${oppId}`)
        .set('Authorization', `Bearer ${paderuYouthToken}`)
        .send({ remarks: 'E2E test application' });
      expect(applyRes.status).toBe(201);
      const appId = applyRes.body.data._id;

      // 4. Admin selects youth
      const selectRes = await request(app)
        .patch(`/api/v1/applications/${appId}/status`)
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({ status: 'selected', remarks: 'Selected in interview' });
      expect(selectRes.status).toBe(200);

      // 5. Analytics dashboard reflects job placement & funnel
      const dashRes = await request(app)
        .get('/api/v1/analytics/dashboard?refresh=true')
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(dashRes.status).toBe(200);
      expect(dashRes.body.data.applicationsFunnel.selected).toBe(1);
      expect(dashRes.body.data.placementsByItda[0].jobPlacements).toBe(1);
    });
  });
});
