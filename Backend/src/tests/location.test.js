import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Mandal } from '../models/Mandal.model.js';
import { Village } from '../models/Village.model.js';
import { seedLocations } from '../seeders/location.seeder.js';

function signToken(role, sub = new mongoose.Types.ObjectId().toString()) {
  return jwt.sign({ sub, role }, env.jwt.accessSecret, { expiresIn: '15m' });
}

describe('Phase 2 Location Master Data API', () => {
  const superAdminToken = signToken(ROLES.SUPER_ADMIN);
  const stateAdminToken = signToken(ROLES.STATE_ADMIN);
  const itdaAdminToken = signToken(ROLES.ITDA_ADMIN);
  const youthToken = signToken(ROLES.YOUTH);

  beforeAll(async () => {
    await connectDB({ uri: env.mongo.uri });
  });

  beforeEach(async () => {
    await Promise.all([
      Village.deleteMany({}),
      Mandal.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      Village.deleteMany({}),
      Mandal.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await disconnectDB();
  });

  describe('Seeder & Cascading Dropdowns (Public Read)', () => {
    it('seeds all 8 starter ITDAs idempotently and exposes cascading dropdowns', async () => {
      const firstRun = await seedLocations();
      const secondRun = await seedLocations();

      expect(firstRun.itdas).toBe(8);
      expect(secondRun.itdas).toBe(8);

      const itdaRes = await request(app).get('/api/v1/itdas?limit=20&sortBy=name&sortOrder=asc');
      expect(itdaRes.status).toBe(200);
      expect(itdaRes.body.success).toBe(true);
      expect(itdaRes.body.data.items).toHaveLength(8);
      expect(itdaRes.body.data.pagination.total).toBe(8);

      const names = itdaRes.body.data.items.map((item) => item.name);
      expect(names).toEqual(
        expect.arrayContaining([
          'Paderu',
          'Parvathipuram',
          'Seethampeta',
          'Rampachodavaram',
          'Chintur',
          'K.R. Puram',
          'Srisailam',
          'Nellore',
        ])
      );

      const paderu = itdaRes.body.data.items.find((item) => item.name === 'Paderu');
      expect(paderu.isMappingEditable).toBe(true);
      expect(paderu.district).toEqual(expect.objectContaining({ name: 'Alluri Sitharama Raju' }));

      const mandalsRes = await request(app).get(`/api/v1/itdas/${paderu._id}/mandals`);
      expect(mandalsRes.status).toBe(200);
      expect(mandalsRes.body.data.items.length).toBeGreaterThanOrEqual(1);
      const firstMandal = mandalsRes.body.data.items[0];
      expect(firstMandal.isEditable).toBe(true);
      expect(firstMandal.verifiedWithDepartment).toBe(false);

      const villagesRes = await request(app).get(`/api/v1/mandals/${firstMandal._id}/villages`);
      expect(villagesRes.status).toBe(200);
      expect(villagesRes.body.data.items.length).toBeGreaterThanOrEqual(1);
      expect(villagesRes.body.data.items[0].isEditable).toBe(true);
    });

    it('supports pagination, search filtering, and sorting on list APIs', async () => {
      await seedLocations();

      const res = await request(app).get('/api/v1/itdas?search=Paderu&page=1&limit=5');
      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].name).toBe('Paderu');
      expect(res.body.data.pagination).toEqual({
        total: 1,
        page: 1,
        limit: 5,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });
  });

  describe('Role Guards & Admin CRUD', () => {
    it('blocks unauthenticated, youth, and itda_admin users from write routes', async () => {
      const payload = { name: 'Visakhapatnam', code: 'AP-VSP' };

      const unauth = await request(app).post('/api/v1/districts').send(payload);
      expect(unauth.status).toBe(401);

      const youth = await request(app)
        .post('/api/v1/districts')
        .set('Authorization', `Bearer ${youthToken}`)
        .send(payload);
      expect(youth.status).toBe(403);

      const itdaAdmin = await request(app)
        .post('/api/v1/districts')
        .set('Authorization', `Bearer ${itdaAdminToken}`)
        .send(payload);
      expect(itdaAdmin.status).toBe(403);
    });

    it('allows super_admin and state_admin to create, update, and delete hierarchy safely', async () => {
      // Create District as super_admin
      const dRes = await request(app)
        .post('/api/v1/districts')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ name: 'Kakinada', code: 'AP-KKD' });
      expect(dRes.status).toBe(201);
      const districtId = dRes.body.data._id;

      // Create ITDA as state_admin
      const iRes = await request(app)
        .post('/api/v1/itdas')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({ name: 'Test Agency ITDA', district: districtId, headquarters: 'Prathipadu' });
      expect(iRes.status).toBe(201);
      const itdaId = iRes.body.data._id;

      // Create Mandal (inherits district from ITDA automatically)
      const mRes = await request(app)
        .post('/api/v1/mandals')
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({ name: 'Prathipadu', itda: itdaId });
      expect(mRes.status).toBe(201);
      expect(mRes.body.data.district._id).toBe(districtId);
      const mandalId = mRes.body.data._id;

      // Create Village (inherits itda & district from Mandal)
      const vRes = await request(app)
        .post('/api/v1/villages')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ name: 'Peddipalem', mandal: mandalId });
      expect(vRes.status).toBe(201);
      expect(vRes.body.data.itda._id).toBe(itdaId);

      // Update village editable/verified status
      const patchRes = await request(app)
        .patch(`/api/v1/villages/${vRes.body.data._id}`)
        .set('Authorization', `Bearer ${stateAdminToken}`)
        .send({ verifiedWithDepartment: true });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.verifiedWithDepartment).toBe(true);

      // Prevent deleting parent mandal while village exists
      const delMandalBlocked = await request(app)
        .delete(`/api/v1/mandals/${mandalId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delMandalBlocked.status).toBe(409);

      // Delete bottom-up cleanly
      const delVillage = await request(app)
        .delete(`/api/v1/villages/${vRes.body.data._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delVillage.status).toBe(200);

      const delMandal = await request(app)
        .delete(`/api/v1/mandals/${mandalId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delMandal.status).toBe(200);

      const delItda = await request(app)
        .delete(`/api/v1/itdas/${itdaId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delItda.status).toBe(200);

      const delDistrict = await request(app)
        .delete(`/api/v1/districts/${districtId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(delDistrict.status).toBe(200);
    });
  });
});
