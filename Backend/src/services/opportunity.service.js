import { logger } from '../config/logger.js';
import { OPPORTUNITY_STATUS } from '../constants/opportunity.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Mandal } from '../models/Mandal.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateAgeFromDob } from '../utils/age.js';
import { buildPaginatedResult, escapeRegex, parseListQuery } from '../utils/pagination.js';
import { dispatchOpportunityNotifications } from './notification.service.js';
import { deletePdf, uploadPdf } from './storage.service.js';

const POPULATE_FIELDS = [
  { path: 'itda', select: 'name nameTe code' },
  { path: 'location.district', select: 'name nameTe code' },
  { path: 'location.mandal', select: 'name nameTe code' },
  { path: 'createdBy', select: 'fullName role itda' },
];

const ALLOWED_SORT_FIELDS = ['createdAt', 'updatedAt', 'lastDate', 'startDate', 'publishedAt'];

function serializeOpportunity(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (plain.isAllItdas) {
    plain.itda = 'all';
  }
  return plain;
}

async function resolveItdaField(itdaInput) {
  if (!itdaInput || itdaInput === 'all') {
    return { isAllItdas: true, itda: null };
  }

  const itdaExists = await Itda.exists({ _id: itdaInput });
  if (!itdaExists) {
    throw new ApiError(404, 'Target ITDA not found');
  }

  return { isAllItdas: false, itda: itdaInput };
}

async function validateLocationRefs(location) {
  if (!location) return;
  if (location.district) {
    const exists = await District.exists({ _id: location.district });
    if (!exists) throw new ApiError(404, 'Location district not found');
  }
  if (location.mandal) {
    const exists = await Mandal.exists({ _id: location.mandal });
    if (!exists) throw new ApiError(404, 'Location mandal not found');
  }
}

function assertItdaRecordAccess(opportunity, itdaScope) {
  if (!itdaScope) return;
  const oppItdaId = opportunity.itda?._id
    ? String(opportunity.itda._id)
    : opportunity.itda
      ? String(opportunity.itda)
      : null;

  if (opportunity.isAllItdas || oppItdaId !== String(itdaScope)) {
    throw new ApiError(403, 'ITDA admins cannot access or modify opportunities outside their ITDA');
  }
}

function buildSearchAndFilter(query = {}, { publicOnly = false, itdaScope = null } = {}) {
  const andConditions = [];
  const now = new Date();

  if (publicOnly) {
    andConditions.push({ status: OPPORTUNITY_STATUS.PUBLISHED });
    if (query.activeOnly !== false) {
      andConditions.push({ lastDate: { $gte: now } });
    }
  } else if (query.status) {
    andConditions.push({ status: query.status });
  }

  if (itdaScope) {
    andConditions.push({ isAllItdas: false, itda: itdaScope });
  } else if (query.itda) {
    if (query.itda === 'all') {
      andConditions.push({ isAllItdas: true });
    } else if (publicOnly) {
      andConditions.push({ $or: [{ isAllItdas: true }, { itda: query.itda }] });
    } else {
      andConditions.push({ itda: query.itda });
    }
  }

  if (query.type) andConditions.push({ type: query.type });
  if (query.category) andConditions.push({ category: query.category });

  if (query.qualification) {
    andConditions.push({
      $or: [
        { 'eligibility.qualifications': { $size: 0 } },
        { 'eligibility.qualifications': query.qualification },
      ],
    });
  }

  if (query.gender && query.gender !== 'all') {
    andConditions.push({ 'eligibility.gender': { $in: ['all', query.gender] } });
  }

  if (query.age !== undefined) {
    andConditions.push({
      'eligibility.minAge': { $lte: query.age },
      'eligibility.maxAge': { $gte: query.age },
    });
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    andConditions.push({
      $or: [
        { 'title.en': regex },
        { 'title.te': regex },
        { 'description.en': regex },
        { 'description.te': regex },
        { category: regex },
        { 'location.venue': regex },
      ],
    });
  }

  return andConditions.length > 0 ? { $and: andConditions } : {};
}

async function fetchPopulatedOpportunity(id) {
  let q = Opportunity.findById(id);
  for (const pop of POPULATE_FIELDS) {
    q = q.populate(pop);
  }
  return q.lean();
}

// ============================================================================
// Admin CRUD & PDF Attachments
// ============================================================================
export async function createOpportunity(payload, user, files = [], itdaScope = null) {
  const effectiveItda = itdaScope || payload.itda || 'all';
  if (itdaScope && (effectiveItda === 'all' || String(effectiveItda) !== String(itdaScope))) {
    throw new ApiError(403, 'ITDA admins can only create opportunities for their own ITDA');
  }

  const [itdaFields] = await Promise.all([
    resolveItdaField(effectiveItda),
    validateLocationRefs(payload.location),
  ]);

  const attachments = [];
  for (const file of files) {
    const uploaded = await uploadPdf(file, 'opportunities');
    attachments.push(uploaded);
  }

  const now = new Date();
  const created = await Opportunity.create({
    ...payload,
    ...itdaFields,
    attachments,
    publishedAt: payload.status === OPPORTUNITY_STATUS.PUBLISHED ? now : null,
    closedAt: payload.status === OPPORTUNITY_STATUS.CLOSED ? now : null,
    createdBy: user.id,
    updatedBy: user.id,
  });

  logger.info('[AUDIT] Opportunity created', {
    action: 'opportunity.create',
    actorId: user.id,
    actorRole: user.role,
    opportunityId: String(created._id),
    itda: itdaFields.isAllItdas ? 'all' : String(itdaFields.itda),
  });

  const populated = await fetchPopulatedOpportunity(created._id);
  const serialized = serializeOpportunity(populated);

  if (created.status === OPPORTUNITY_STATUS.PUBLISHED) {
    await dispatchOpportunityNotifications(serialized, { kind: 'opportunity_published' });
  }

  return serialized;
}

export async function listAdminOpportunities(query = {}, itdaScope = null) {
  const filter = buildSearchAndFilter(query, { publicOnly: false, itdaScope });
  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ALLOWED_SORT_FIELDS,
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  let dbQuery = Opportunity.find(filter).sort(sort).skip(skip).limit(limit);
  for (const pop of POPULATE_FIELDS) {
    dbQuery = dbQuery.populate(pop);
  }

  const [docs, total] = await Promise.all([dbQuery.lean(), Opportunity.countDocuments(filter)]);
  return buildPaginatedResult({
    items: docs.map(serializeOpportunity),
    total,
    page,
    limit,
  });
}

export async function getAdminOpportunityById(id, itdaScope = null) {
  const doc = await fetchPopulatedOpportunity(id);
  if (!doc) throw new ApiError(404, 'Opportunity not found');
  assertItdaRecordAccess(doc, itdaScope);
  return serializeOpportunity(doc);
}

export async function updateOpportunity(id, payload, user, itdaScope = null) {
  const existing = await Opportunity.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  assertItdaRecordAccess(existing, itdaScope);

  const updates = { ...payload, updatedBy: user.id };

  if (payload.itda !== undefined) {
    if (itdaScope && (payload.itda === 'all' || String(payload.itda) !== String(itdaScope))) {
      throw new ApiError(403, 'ITDA admins cannot reassign opportunities outside their ITDA');
    }
    const itdaFields = await resolveItdaField(payload.itda);
    updates.isAllItdas = itdaFields.isAllItdas;
    updates.itda = itdaFields.itda;
  }

  if (payload.location) {
    await validateLocationRefs(payload.location);
  }

  const nextStart = payload.startDate !== undefined ? payload.startDate : existing.startDate;
  const nextLast = payload.lastDate !== undefined ? payload.lastDate : existing.lastDate;
  if (nextStart && nextLast && new Date(nextStart) > new Date(nextLast)) {
    throw new ApiError(400, 'startDate cannot be after lastDate');
  }

  if (payload.status && payload.status !== existing.status) {
    if (payload.status === OPPORTUNITY_STATUS.PUBLISHED && !existing.publishedAt) {
      updates.publishedAt = new Date();
    }
    if (payload.status === OPPORTUNITY_STATUS.CLOSED) {
      updates.closedAt = new Date();
    }
  }

  await Opportunity.findByIdAndUpdate(id, updates, { new: true, runValidators: true });

  logger.info('[AUDIT] Opportunity updated', {
    action: 'opportunity.update',
    actorId: user.id,
    actorRole: user.role,
    opportunityId: id,
  });

  const populated = await fetchPopulatedOpportunity(id);
  const serialized = serializeOpportunity(populated);

  const justPublished =
    existing.status !== OPPORTUNITY_STATUS.PUBLISHED &&
    payload.status === OPPORTUNITY_STATUS.PUBLISHED;

  if (justPublished) {
    await dispatchOpportunityNotifications(serialized, { kind: 'opportunity_published' });
  }

  return serialized;
}

export async function updateOpportunityStatus(id, status, user, itdaScope = null) {
  return updateOpportunity(id, { status }, user, itdaScope);
}

export async function addOpportunityAttachments(id, files = [], user, itdaScope = null) {
  if (!files.length) {
    throw new ApiError(400, 'At least one PDF file is required');
  }

  const existing = await Opportunity.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  assertItdaRecordAccess(existing, itdaScope);

  const uploaded = [];
  for (const file of files) {
    uploaded.push(await uploadPdf(file, 'opportunities'));
  }

  existing.attachments.push(...uploaded);
  existing.updatedBy = user.id;
  await existing.save();

  logger.info('[AUDIT] Opportunity attachments added', {
    action: 'opportunity.attachments.add',
    actorId: user.id,
    opportunityId: id,
    count: uploaded.length,
  });

  const populated = await fetchPopulatedOpportunity(id);
  return serializeOpportunity(populated);
}

export async function removeOpportunityAttachment(id, attachmentId, user, itdaScope = null) {
  const existing = await Opportunity.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  assertItdaRecordAccess(existing, itdaScope);

  const attachment = existing.attachments.id(attachmentId);
  if (!attachment) {
    throw new ApiError(404, 'Attachment not found');
  }

  await deletePdf(attachment);
  attachment.deleteOne();
  existing.updatedBy = user.id;
  await existing.save();

  logger.info('[AUDIT] Opportunity attachment removed', {
    action: 'opportunity.attachments.remove',
    actorId: user.id,
    opportunityId: id,
    attachmentId,
  });

  const populated = await fetchPopulatedOpportunity(id);
  return serializeOpportunity(populated);
}

export async function deleteOpportunity(id, user, itdaScope = null) {
  const existing = await Opportunity.findById(id);
  if (!existing) throw new ApiError(404, 'Opportunity not found');
  assertItdaRecordAccess(existing, itdaScope);

  for (const attachment of existing.attachments) {
    await deletePdf(attachment);
  }

  await Opportunity.findByIdAndDelete(id);

  logger.info('[AUDIT] Opportunity deleted', {
    action: 'opportunity.delete',
    actorId: user.id,
    actorRole: user.role,
    opportunityId: id,
  });
}

// ============================================================================
// Public / Youth Listing & "Recommended For Me"
// ============================================================================
export async function listPublicOpportunities(query = {}) {
  const filter = buildSearchAndFilter(query, { publicOnly: true, itdaScope: null });
  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ALLOWED_SORT_FIELDS,
    defaultSortField: 'lastDate',
    defaultSortOrder: 'asc',
  });

  let dbQuery = Opportunity.find(filter).sort(sort).skip(skip).limit(limit);
  for (const pop of POPULATE_FIELDS) {
    dbQuery = dbQuery.populate(pop);
  }

  const [docs, total] = await Promise.all([dbQuery.lean(), Opportunity.countDocuments(filter)]);
  return buildPaginatedResult({
    items: docs.map(serializeOpportunity),
    total,
    page,
    limit,
  });
}

export async function getPublicOpportunityById(id) {
  const doc = await fetchPopulatedOpportunity(id);
  if (!doc || doc.status === OPPORTUNITY_STATUS.DRAFT) {
    throw new ApiError(404, 'Opportunity not found');
  }
  return serializeOpportunity(doc);
}

function computeInterestScore(opportunity, userInterestSet) {
  if (!userInterestSet.size) return 0;

  let score = 0;
  const category = String(opportunity.category || '').toLowerCase();
  const type = String(opportunity.type || '').toLowerCase();

  if (userInterestSet.has(category)) score += 3;
  if (userInterestSet.has(type)) score += 1;

  for (const interest of opportunity.eligibility?.interests || []) {
    if (userInterestSet.has(String(interest).toLowerCase())) {
      score += 2;
    }
  }

  return score;
}

export async function listRecommendedOpportunities(authUser, query = {}) {
  const dbUser = authUser?.id ? await User.findById(authUser.id).lean() : null;
  const profile = dbUser || authUser?.profile || null;

  if (!profile) {
    throw new ApiError(404, 'User profile not found for personalized recommendations');
  }

  const now = new Date();
  const age = profile.dob ? calculateAgeFromDob(profile.dob, now) : (profile.age ?? null);

  const andConditions = [{ status: OPPORTUNITY_STATUS.PUBLISHED }, { lastDate: { $gte: now } }];

  const userItda = profile.itda || authUser?.itdaId;
  if (userItda) {
    andConditions.push({ $or: [{ isAllItdas: true }, { itda: userItda }] });
  } else {
    andConditions.push({ isAllItdas: true });
  }

  if (age !== null && age !== undefined) {
    andConditions.push({
      'eligibility.minAge': { $lte: age },
      'eligibility.maxAge': { $gte: age },
    });
  }

  if (profile.educationQualification) {
    andConditions.push({
      $or: [
        { 'eligibility.qualifications': { $size: 0 } },
        { 'eligibility.qualifications': profile.educationQualification },
      ],
    });
  }

  if (profile.gender) {
    andConditions.push({
      'eligibility.gender': { $in: ['all', profile.gender] },
    });
  }

  if (query.type) andConditions.push({ type: query.type });
  if (query.category) andConditions.push({ category: query.category });

  const filter = { $and: andConditions };
  const { page, limit, skip } = parseListQuery(query, {
    allowedSortFields: ALLOWED_SORT_FIELDS,
    defaultSortField: 'lastDate',
    defaultSortOrder: 'asc',
  });

  let dbQuery = Opportunity.find(filter).sort({ lastDate: 1, createdAt: -1 });
  for (const pop of POPULATE_FIELDS) {
    dbQuery = dbQuery.populate(pop);
  }

  const allEligible = await dbQuery.lean();

  const userInterestSet = new Set(
    [
      ...(profile.interestedTrainings || []),
      ...(profile.interestedJobs || []),
      ...(profile.interestedExams || []),
      ...(profile.skills || []),
    ].map((item) => String(item).toLowerCase())
  );

  const scored = allEligible
    .map((doc) => ({
      doc,
      score: computeInterestScore(doc, userInterestSet),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(a.doc.lastDate) - new Date(b.doc.lastDate);
    });

  const paged = scored.slice(skip, skip + limit).map(({ doc, score }) => ({
    ...serializeOpportunity(doc),
    matchScore: score,
  }));

  return buildPaginatedResult({
    items: paged,
    total: scored.length,
    page,
    limit,
  });
}
