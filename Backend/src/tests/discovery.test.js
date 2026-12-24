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
import { SupportTicket } from '../models/SupportTicket.model.js';
import { User } from '../models/User.model.js';

const youthId = () => new mongoose.Types.ObjectId().toString();
function signYouth(id) {
  return jwt.sign({ sub: id, role: ROLES.YOUTH }, env.jwt.accessSecret, { expiresIn: '15m' });
}
function dobForAge(years) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), now.getUTCDate()));
}

describe('Phase 3 public and personalized discovery', () => {
  let district;
  let itda;
  let youth;
  let opportunity;

  beforeAll(async () => connectDB({ uri: env.mongo.uri }));
  beforeEach(async () => {
    await Promise.all([SupportTicket.deleteMany({}), Opportunity.deleteMany({}), User.deleteMany({}), Itda.deleteMany({}), District.deleteMany({})]);
    district = await District.create({ name: 'Alluri Sitharama Raju', code: 'AP-ASR' });
    itda = await Itda.create({
      name: 'Paderu', code: 'ITDA-PAD', district: district._id,
      verificationStatus: 'verified', sourceName: 'Official directory', sourceUrl: 'https://example.gov.in/itda',
      sourceDocument: 'https://example.gov.in/itda.pdf', lastVerifiedAt: new Date(), projectOfficerName: 'Paderu ITDA Office',
    });
    youth = await User.create({
      fullName: 'Discovery Youth', dob: dobForAge(22), gender: 'female', mobile: '9800000101',
      itda: itda._id, educationQualification: 'graduate', interestedExams: ['Group 2'],
      role: ROLES.YOUTH, isActive: true,
    });
    opportunity = await Opportunity.create({
      type: 'exam', title: { en: 'Group 2 Coaching', te: 'గ్రూప్ 2 కోచింగ్' },
      description: { en: 'Official coaching notice', te: '' }, category: 'Group1-4', itda: itda._id,
      eligibility: { minAge: 18, maxAge: 30, qualifications: ['graduate'], interests: ['Group 2'] },
      lastDate: new Date(Date.now() + 10 * 86400000), status: 'published', publishedAt: new Date(),
      createdBy: youth._id,
    });
  });
  afterAll(async () => {
    await Promise.all([SupportTicket.deleteMany({}), Opportunity.deleteMany({}), User.deleteMany({}), Itda.deleteMany({}), District.deleteMany({})]);
    await disconnectDB();
  });

  it('computes eligibility from the server profile and returns trust/source metadata', async () => {
    const response = await request(app)
      .get(`/api/v1/opportunities/${opportunity._id}/eligibility`)
      .set('Authorization', `Bearer ${signYouth(String(youth._id))}`)
      .query({ age: 18, itda: new mongoose.Types.ObjectId().toString(), qualification: '10th' });
    expect(response.status).toBe(200);
    expect(response.body.data.verdict).toBe('eligible');
    expect(response.body.data.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'age', userValue: 22, passed: true }),
      expect.objectContaining({ key: 'qualification', userValue: 'graduate', passed: true }),
    ]));
    const detail = await request(app).get(`/api/v1/opportunities/${opportunity._id}`);
    expect(detail.body.data).toEqual(expect.objectContaining({
      verifiedBy: 'Paderu ITDA Office',
      publishedAt: expect.any(String),
      sourceDocument: expect.objectContaining({ url: 'https://example.gov.in/itda.pdf' }),
    }));
    const latestVerified = await request(app).get('/api/v1/opportunities').query({ verifiedOnly: true, page: 1, limit: 6 });
    expect(latestVerified.status).toBe(200);
    expect(latestVerified.body.data.items).toEqual([expect.objectContaining({ _id: String(opportunity._id), verifiedBy: 'Paderu ITDA Office' })]);
  });

  it('serves a paginated personalized feed and public quiz count, and creates a report ticket', async () => {
    const token = signYouth(String(youth._id));
    const feed = await request(app).get('/api/v1/me/feed').set('Authorization', `Bearer ${token}`);
    expect(feed.status).toBe(200);
    expect(feed.body.data.items[0]).toEqual(expect.objectContaining({
      _id: String(opportunity._id),
      reasons: [expect.objectContaining({ messageKey: 'feed.matchesInterest', value: 'Group 2' })],
    }));
    expect(feed.body.data.pagination).toEqual(expect.objectContaining({ total: 1, page: 1 }));

    const count = await request(app).get('/api/v1/opportunities/eligibility-count').query({
      itda: String(itda._id), age: 22, qualification: 'graduate',
    });
    expect(count.status).toBe(200);
    expect(count.body.data.count).toBe(1);

    const report = await request(app).post(`/api/v1/opportunities/${opportunity._id}/report`).send({
      reason: 'incorrect_notice', details: 'The stated closing date does not match the official source.',
    });
    expect(report.status).toBe(201);
    const ticket = await SupportTicket.findOne({ relatedOpportunity: opportunity._id }).lean();
    expect(ticket).toEqual(expect.objectContaining({ category: 'opportunity', status: 'open' }));
  });

  it('requires an authenticated youth for personalized eligibility and feed', async () => {
    expect((await request(app).get('/api/v1/me/feed')).status).toBe(401);
    expect((await request(app).get(`/api/v1/opportunities/${opportunity._id}/eligibility`)).status).toBe(401);
  });
});
