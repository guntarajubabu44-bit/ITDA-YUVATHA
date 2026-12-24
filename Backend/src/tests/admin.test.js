import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { AuditLog } from '../models/AuditLog.model.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Mandal } from '../models/Mandal.model.js';
import { User } from '../models/User.model.js';
import { seedSuperAdmin } from '../seeders/superAdmin.seeder.js';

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

describe('Phase 4 Admin & Role Management API', () => {
  let paderuItda;
  let chinturItda;
  let paderuMandal;
  let superAdminUser;
  let stateAdminUser;
  let paderuAdminUser;
  let superAdminToken;
  let stateAdminToken;
  let paderuAdminToken;
  let youthToken;

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    await Promise.all([
      AuditLog.deleteMany({}),
      User.deleteMany({}),
      Mandal.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);

    const district = await District.create({ name: 'Alluri Sitharama Raju', code: 'AP-ASR' });
    paderuItda = await Itda.create({ name: 'Paderu', code: 'ITDA-PAD', district: district._id });
    chinturItda = await Itda.create({ name: 'Chintur', code: 'ITDA-CHT', district: district._id });
    paderuMandal = await Mandal.create({
      name: 'Paderu Mandal',
      itda: paderuItda._id,
      district: district._id,
    });

    superAdminUser = await seedSuperAdmin();
    stateAdminUser = await User.create({
      fullName: 'State Admin',
      mobile: '9700000001',
      role: ROLES.STATE_ADMIN,
    });
    paderuAdminUser = await User.create({
      fullName: 'Paderu Admin',
      mobile: '9700000002',
      role: ROLES.ITDA_ADMIN,
      itda: paderuItda._id,
    });

    superAdminToken = signToken(ROLES.SUPER_ADMIN, { id: String(superAdminUser._id) });
    stateAdminToken = signToken(ROLES.STATE_ADMIN, { id: String(stateAdminUser._id) });
    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: String(paderuAdminUser._id),
      itdaId: String(paderuItda._id),
    });
    youthToken = signToken(ROLES.YOUTH, { itdaId: String(paderuItda._id) });
  });

  afterAll(async () => {
    await Promise.all([
      AuditLog.deleteMany({}),
      User.deleteMany({}),
      Mandal.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await disconnectDB();
  });

  describe('Super Admin Seeder & Staff Management', () => {
    it('seeds super_admin idempotently with bcrypt password hash', async () => {
      const again = await seedSuperAdmin();
      expect(String(again._id)).toBe(String(superAdminUser._id));
      expect(again.role).toBe(ROLES.SUPER_ADMIN);

      const withSecret = await User.findById(superAdminUser._id).select('+passwordHash').lean();
      const matches = await bcrypt.compare(env.superAdmin.password, withSecret.passwordHash);
      expect(matches).toBe(true);
    });

    it('allows state_admin/super_admin to create and disable ITDA admins/officers bound to one ITDA', async () => {
      // Youth and itda_admin cannot create staff
      const youthAttempt = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${youthToken}`)
        .send({
          fullName: 'Unauthorized',
          mobile: '9700000010',
          password: 'Password@123',
          role: 'itda_admin',
          itda: String(paderuItda._id),
        });
      expect(youthAttempt.status).toBe(403);

      const itdaAdminAttempt = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          fullName: 'Unauthorized',
          mobile: '9700000010',
          password: 'Password@123',
          role: 'itda_admin',
          itda: String(paderuItda._id),
        });
      expect(itdaAdminAttempt.status).toBe(403);

      // ITDA admin without itdaId fails validation
      const missingItda = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({
          fullName: 'Missing ITDA Officer',
          mobile: '9700000011',
          password: 'Password@123',
          role: 'itda_admin',
          isOfficer: true,
        });
      expect(missingItda.status).toBe(400);

      // state_admin creates an ITDA officer bound to Paderu
      const createRes = await request(app)
        .post('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({
          fullName: 'Paderu Skill Officer',
          mobile: '9700000012',
          email: 'officer.paderu@ap.gov.in',
          password: 'OfficerPass@123',
          role: 'itda_admin',
          isOfficer: true,
          designation: 'Skill Development Officer',
          itda: String(paderuItda._id),
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.itda._id).toBe(String(paderuItda._id));
      expect(createRes.body.data.isOfficer).toBe(true);
      expect(createRes.body.data.passwordHash).toBeUndefined();
      const staffId = createRes.body.data._id;

      // Disable staff member
      const disableRes = await request(app)
        .patch(`/api/v1/admin/staff/${staffId}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ isActive: false });
      expect(disableRes.status).toBe(200);
      expect(disableRes.body.data.isActive).toBe(false);

      // Audit log recorded password-redacted create & status update
      await new Promise((r) => setTimeout(r, 80));
      const logsRes = await request(app)
        .get('/api/v1/admin/audit-logs?action=admin.staff')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(logsRes.status).toBe(200);
      expect(logsRes.body.data.items.length).toBeGreaterThanOrEqual(2);
      const createLog = logsRes.body.data.items.find((l) => l.action === 'admin.staff.create');
      expect(createLog.details.body.password).toBe('[REDACTED]');
    });
  });

  describe('ITDA-Scoped Youth Directory, Counts, Export & Audit Logs', () => {
    it('filters youth, auto-injects ITDA scope, masks Aadhaar, and exports CSV/Excel', async () => {
      const [p1, p2, c1] = await User.insertMany([
        {
          fullName: 'Suresh Paderu',
          dob: dobForAge(22),
          gender: 'male',
          mobile: '9800000001',
          aadhaar: 'encrypted_aadhaar_secret_value',
          itda: paderuItda._id,
          mandal: paderuMandal._id,
          educationQualification: 'graduate',
          role: ROLES.YOUTH,
          isActive: true,
          isVerified: true,
        },
        {
          fullName: 'Anita Paderu',
          dob: dobForAge(26),
          gender: 'female',
          mobile: '9800000002',
          itda: paderuItda._id,
          educationQualification: 'diploma',
          role: ROLES.YOUTH,
          isActive: true,
          isVerified: false,
        },
        {
          fullName: 'Venkat Chintur',
          dob: dobForAge(22),
          gender: 'male',
          mobile: '9800000003',
          itda: chinturItda._id,
          educationQualification: 'graduate',
          role: ROLES.YOUTH,
          isActive: true,
          isVerified: true,
        },
      ]);

      // Paderu ITDA admin automatically gets ITDA filter injected and sees only Paderu youth
      const paderuList = await request(app)
        .get('/api/v1/admin/youth')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(paderuList.status).toBe(200);
      expect(paderuList.body.data.items).toHaveLength(2);
      expect(paderuList.body.data.items[0].aadhaar).toBeUndefined();

      // Paderu ITDA admin blocked from filtering or viewing Chintur youth
      const crossFilter = await request(app)
        .get(`/api/v1/admin/youth?itda=${chinturItda._id}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(crossFilter.status).toBe(403);

      const crossView = await request(app)
        .get(`/api/v1/admin/youth/${c1._id}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(crossView.status).toBe(403);

      // View single Paderu youth profile (no Aadhaar leaked)
      const viewP1 = await request(app)
        .get(`/api/v1/admin/youth/${p1._id}`)
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(viewP1.status).toBe(200);
      expect(viewP1.body.data.age).toBe(22);
      expect(viewP1.body.data.aadhaar).toBeUndefined();

      // State admin filters by age, qualification, gender, and mandal
      const filtered = await request(app)
        .get(
          `/api/v1/admin/youth?age=22&qualification=graduate&gender=male&mandal=${paderuMandal._id}`
        )
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(filtered.status).toBe(200);
      expect(filtered.body.data.items).toHaveLength(1);
      expect(filtered.body.data.items[0]._id).toBe(String(p1._id));

      // Registered count per ITDA
      const countsState = await request(app)
        .get('/api/v1/admin/youth/counts-by-itda')
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(countsState.status).toBe(200);
      expect(countsState.body.data.grandTotal).toBe(3);

      const countsPaderu = await request(app)
        .get('/api/v1/admin/youth/counts-by-itda')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(countsPaderu.status).toBe(200);
      expect(countsPaderu.body.data.grandTotal).toBe(2);

      // Export CSV (ITDA-scoped)
      const csvRes = await request(app)
        .get('/api/v1/admin/youth/export?format=csv')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain(p2.fullName);
      expect(csvRes.text).not.toContain('Venkat Chintur');
      expect(csvRes.text).not.toContain('encrypted_aadhaar_secret_value');

      // Export Excel (.xlsx)
      const xlsxRes = await request(app)
        .get('/api/v1/admin/youth/export?format=xlsx')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .buffer(true)
        .parse(binaryParser);
      expect(xlsxRes.status).toBe(200);
      expect(xlsxRes.body.slice(0, 2).toString('utf8')).toBe('PK');

      // Audit logs captured Paderu admin's youth list/view/export actions
      await new Promise((r) => setTimeout(r, 80));
      const paderuAudit = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${paderuAdminToken}`);
      expect(paderuAudit.status).toBe(200);
      const actions = paderuAudit.body.data.items.map((l) => l.action);
      expect(actions).toEqual(
        expect.arrayContaining(['admin.youth.list', 'admin.youth.view', 'admin.youth.export'])
      );
    });
  });
});
