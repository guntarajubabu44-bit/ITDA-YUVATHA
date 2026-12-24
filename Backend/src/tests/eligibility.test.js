import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES } from '../constants/roles.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { getEligibleYouth, streamEligibleYouthBatches } from '../services/eligibility.service.js';

function signToken(role, { id = new mongoose.Types.ObjectId().toString(), itdaId = null } = {}) {
  return jwt.sign({ sub: id, role, itdaId }, env.jwt.accessSecret, { expiresIn: '15m' });
}

function dobRelativeTo(referenceDate, years, dayOffset = 0) {
  return new Date(
    Date.UTC(
      referenceDate.getUTCFullYear() - years,
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate() + dayOffset
    )
  );
}

describe('Phase 6 Eligibility Matching Engine', () => {
  const referenceDate = new Date('2026-12-10T10:00:00.000Z');
  let paderuItda;
  let seethampetaItda;
  let stateAdminUser;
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
    seethampetaItda = await Itda.create({
      name: 'Seethampeta',
      code: 'ITDA-STM',
      district: district._id,
    });

    stateAdminUser = await User.create({
      fullName: 'State Admin',
      role: ROLES.STATE_ADMIN,
      mobile: '9100000001',
    });

    stateAdminToken = signToken(ROLES.STATE_ADMIN, { id: String(stateAdminUser._id) });
    paderuAdminToken = signToken(ROLES.ITDA_ADMIN, {
      id: new mongoose.Types.ObjectId().toString(),
      itdaId: String(paderuItda._id),
    });
    youthToken = signToken(ROLES.YOUTH, { itdaId: String(paderuItda._id) });
  });

  afterAll(async () => {
    await Promise.all([
      Opportunity.deleteMany({}),
      User.deleteMany({}),
      Itda.deleteMany({}),
      District.deleteMany({}),
    ]);
    await disconnectDB();
  });

  describe('Edge Cases: Age (17, 18, 30, 31), ITDA, Qualification, Gender, Interests', () => {
    it('enforces exact age boundaries (excludes 17 & 31, includes 18 & 30)', async () => {
      await User.insertMany([
        {
          fullName: 'Age 17 (turns 18 tomorrow)',
          dob: dobRelativeTo(referenceDate, 18, 1),
          gender: 'male',
          itda: paderuItda._id,
          educationQualification: '12th_inter',
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Age 18 (exact 18th birthday)',
          dob: dobRelativeTo(referenceDate, 18, 0),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: '12th_inter',
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Age 30 (turns 31 tomorrow)',
          dob: dobRelativeTo(referenceDate, 31, 1),
          gender: 'male',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Age 31 (exact 31st birthday)',
          dob: dobRelativeTo(referenceDate, 31, 0),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          role: ROLES.YOUTH,
          isActive: true,
        },
      ]);

      const result = await getEligibleYouth(
        {
          isAllItdas: false,
          itda: paderuItda._id,
          eligibility: { minAge: 18, maxAge: 30, qualifications: [], gender: 'all', interests: [] },
        },
        { referenceDate }
      );

      expect(result.totalMatched).toBe(2);
      const matchedNames = result.youth.map((u) => u.fullName);
      expect(matchedNames).toEqual(
        expect.arrayContaining(['Age 18 (exact 18th birthday)', 'Age 30 (turns 31 tomorrow)'])
      );
      expect(matchedNames).not.toContain('Age 17 (turns 18 tomorrow)');
      expect(matchedNames).not.toContain('Age 31 (exact 31st birthday)');
    });

    it('filters out different ITDA, inactive youth, non-youth roles, and qualification/gender/interest mismatches', async () => {
      await User.insertMany([
        {
          fullName: 'Eligible Paderu Graduate Female MERN',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          interestedTrainings: ['MERN'],
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Different ITDA Youth',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'female',
          itda: seethampetaItda._id,
          educationQualification: 'graduate',
          interestedTrainings: ['MERN'],
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'No Qualification Match (10th)',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: '10th',
          interestedTrainings: ['MERN'],
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Gender Mismatch (Male)',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'male',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          interestedTrainings: ['MERN'],
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Interest Mismatch (Sports only)',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          interestedTrainings: ['Sports'],
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Inactive Youth',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          interestedTrainings: ['MERN'],
          role: ROLES.YOUTH,
          isActive: false,
        },
        {
          fullName: 'ITDA Admin Role',
          dob: dobRelativeTo(referenceDate, 23),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          interestedTrainings: ['MERN'],
          role: ROLES.ITDA_ADMIN,
          isActive: true,
        },
      ]);

      const specificRes = await getEligibleYouth(
        {
          isAllItdas: false,
          itda: paderuItda._id,
          eligibility: {
            minAge: 18,
            maxAge: 28,
            qualifications: ['graduate', 'post_graduate'],
            gender: 'female',
            interests: ['mern'],
          },
        },
        { referenceDate }
      );

      expect(specificRes.totalMatched).toBe(1);
      expect(specificRes.youth[0].fullName).toBe('Eligible Paderu Graduate Female MERN');

      // When itda is "all" and qualifications/gender/interests are open, both Paderu and Seethampeta match
      const allItdaRes = await getEligibleYouth(
        {
          isAllItdas: true,
          itda: null,
          eligibility: { minAge: 18, maxAge: 30, qualifications: [], gender: 'all', interests: [] },
        },
        { referenceDate }
      );

      expect(allItdaRes.totalMatched).toBe(5);
    });
  });

  describe('Cursor Batching & Admin Preview API', () => {
    it('streams eligible youth in deterministic batches using MongoDB aggregation cursor', async () => {
      const docs = Array.from({ length: 7 }, (_, idx) => ({
        fullName: `Batch Youth ${idx + 1}`,
        dob: dobRelativeTo(referenceDate, 20),
        gender: 'male',
        itda: paderuItda._id,
        educationQualification: 'iti',
        role: ROLES.YOUTH,
        isActive: true,
      }));
      await User.insertMany(docs);

      const batchSizes = [];
      const summary = await streamEligibleYouthBatches(
        {
          isAllItdas: false,
          itda: paderuItda._id,
          eligibility: { minAge: 18, maxAge: 30, qualifications: ['iti'], gender: 'all' },
        },
        {
          referenceDate,
          batchSize: 3,
          onBatch: async (batch) => {
            batchSizes.push(batch.length);
          },
        }
      );

      expect(summary.totalMatched).toBe(7);
      expect(summary.batchesProcessed).toBe(3);
      expect(batchSizes).toEqual([3, 3, 1]);
    });

    it('provides admin preview count & demographic breakdown before publishing and enforces ITDA scope', async () => {
      const today = new Date();
      await User.insertMany([
        {
          fullName: 'Paderu Youth 1',
          dob: dobRelativeTo(today, 21),
          gender: 'female',
          itda: paderuItda._id,
          educationQualification: 'graduate',
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Paderu Youth 2',
          dob: dobRelativeTo(today, 24),
          gender: 'male',
          itda: paderuItda._id,
          educationQualification: 'diploma',
          role: ROLES.YOUTH,
          isActive: true,
        },
        {
          fullName: 'Seethampeta Youth 1',
          dob: dobRelativeTo(today, 22),
          gender: 'female',
          itda: seethampetaItda._id,
          educationQualification: 'graduate',
          role: ROLES.YOUTH,
          isActive: true,
        },
      ]);

      // Youth cannot call preview
      const youthAttempt = await request(app)
        .post('/api/v1/opportunities/preview-eligibility')
        .set('Authorization', `Bearer ${youthToken}`)
        .send({ itda: 'all' });
      expect(youthAttempt.status).toBe(403);

      // itda_admin cannot preview "all" ITDAs
      const itdaAdminAll = await request(app)
        .post('/api/v1/opportunities/preview-eligibility')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({ itda: 'all' });
      expect(itdaAdminAll.status).toBe(403);

      // itda_admin previews their own ITDA cleanly
      const itdaPreview = await request(app)
        .post('/api/v1/opportunities/preview-eligibility')
        .set('Authorization', `Bearer ${paderuAdminToken}`)
        .send({
          itda: String(paderuItda._id),
          eligibility: { minAge: 18, maxAge: 28, qualifications: [], gender: 'all' },
        });
      expect(itdaPreview.status).toBe(200);
      expect(itdaPreview.body.data.eligibleCount).toBe(2);
      expect(itdaPreview.body.data.breakdown.byItda[0].itdaName).toBe('Paderu');

      // state_admin previews an existing draft opportunity by ID
      const draftOpp = await Opportunity.create({
        type: 'training',
        title: { en: 'Statewide Graduate Coding' },
        description: { en: 'Draft opportunity' },
        category: 'Python',
        isAllItdas: true,
        eligibility: { minAge: 18, maxAge: 30, qualifications: ['graduate'], gender: 'all' },
        lastDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'draft',
        createdBy: stateAdminUser._id,
      });

      const byIdPreview = await request(app)
        .get(`/api/v1/opportunities/${draftOpp._id}/eligibility-preview`)
        .set('Authorization', `Bearer ${stateAdminToken}`);
      expect(byIdPreview.status).toBe(200);
      expect(byIdPreview.body.data.eligibleCount).toBe(2);
      expect(byIdPreview.body.data.status).toBe('draft');
    });
  });
});
