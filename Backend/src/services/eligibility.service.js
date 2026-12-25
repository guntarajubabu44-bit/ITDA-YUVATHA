import mongoose from 'mongoose';
import { ROLES } from '../constants/roles.js';
import { Itda } from '../models/Itda.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateAgeFromDob } from '../utils/age.js';
import { escapeRegex } from '../utils/pagination.js';

const DEFAULT_BATCH_SIZE = 500;

/**
 * Computes UTC DOB range bounds for [minAge, maxAge] as of referenceDate.
 * Using a direct dob range allows MongoDB to execute an indexed range scan (IXSCAN).
 */
export function computeDobBoundsForAgeRange(minAge = 18, maxAge = 30, referenceDate = new Date()) {
  const effectiveMinAge = Math.max(18, Math.min(30, Number(minAge ?? 18)));
  const effectiveMaxAge = Math.max(effectiveMinAge, Math.min(30, Number(maxAge ?? 30)));

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth();
  const refDay = referenceDate.getUTCDate();

  // Born on or before (refYear - effectiveMinAge)-refMonth-refDay => age >= effectiveMinAge
  const maxDobInclusive = new Date(
    Date.UTC(refYear - effectiveMinAge, refMonth, refDay, 23, 59, 59, 999)
  );

  // Born strictly after (refYear - (effectiveMaxAge + 1))-refMonth-refDay => age <= effectiveMaxAge
  const minDobExclusive = new Date(
    Date.UTC(refYear - (effectiveMaxAge + 1), refMonth, refDay, 23, 59, 59, 999)
  );

  return {
    effectiveMinAge,
    effectiveMaxAge,
    minDobExclusive,
    maxDobInclusive,
  };
}

function normalizeObjectId(id) {
  if (!id) return null;
  if (id instanceof mongoose.Types.ObjectId) return id;
  if (typeof id === 'object' && id._id) return new mongoose.Types.ObjectId(String(id._id));
  if (mongoose.Types.ObjectId.isValid(String(id))) {
    return new mongoose.Types.ObjectId(String(id));
  }
  return null;
}

/**
 * Builds the indexed MongoDB $match criteria for an opportunity's eligibility rules.
 */
export function buildEligibilityMatchStage(
  opportunity,
  { referenceDate = new Date(), requireVerified = false } = {}
) {
  const eligibility = opportunity?.eligibility || {};
  const { effectiveMinAge, effectiveMaxAge, minDobExclusive, maxDobInclusive } =
    computeDobBoundsForAgeRange(eligibility.minAge, eligibility.maxAge, referenceDate);

  const match = {
    role: ROLES.YOUTH,
    isActive: true,
    dob: {
      $gt: minDobExclusive,
      $lte: maxDobInclusive,
    },
  };

  if (requireVerified) {
    match.isVerified = true;
  }

  // ITDA match: specific ITDA unless opportunity targets "all"
  const isAll = Boolean(opportunity?.isAllItdas) || opportunity?.itda === 'all';
  if (!isAll) {
    const targetItdaId = normalizeObjectId(opportunity?.itda);
    if (!targetItdaId) {
      throw new ApiError(400, 'Opportunity must specify a valid ITDA or "all"');
    }
    match.itda = targetItdaId;
  }

  // Qualification filter (empty array = open to all qualifications)
  const qualifications = Array.isArray(eligibility.qualifications)
    ? eligibility.qualifications.filter(Boolean)
    : [];
  if (qualifications.length > 0) {
    match.educationQualification = { $in: qualifications };
  }

  // Gender filter ('all' or omitted = open to all genders)
  const gender = eligibility.gender || 'all';
  if (gender !== 'all') {
    match.gender = gender;
  }

  // Interests filter (empty array = open to all interests; non-empty matches trainings, jobs, or skills)
  const interests = Array.isArray(eligibility.interests)
    ? eligibility.interests.map((v) => String(v).trim()).filter(Boolean)
    : [];
  if (interests.length > 0) {
    const interestRegexes = interests.map((item) => new RegExp(`^${escapeRegex(item)}$`, 'i'));
    match.$or = [
      { interestedTrainings: { $in: interestRegexes } },
      { interestedJobs: { $in: interestRegexes } },
      { interestedExams: { $in: interestRegexes } },
      { skills: { $in: interestRegexes } },
    ];
  }

  return {
    match,
    criteria: {
      itda: isAll ? 'all' : String(match.itda),
      minAge: effectiveMinAge,
      maxAge: effectiveMaxAge,
      qualifications,
      gender,
      interests,
    },
  };
}

/**
 * Builds the aggregation pipeline to retrieve lightweight eligible youth records.
 */
export function buildEligibilityPipeline(opportunity, options = {}) {
  const { referenceDate = new Date(), requireVerified = false } = options;
  const { match, criteria } = buildEligibilityMatchStage(opportunity, {
    referenceDate,
    requireVerified,
  });

  const pipeline = [
    { $match: match },
    {
      $project: {
        _id: 1,
        fullName: 1,
        dob: 1,
        gender: 1,
        mobile: 1,
        email: 1,
        itda: 1,
        district: 1,
        mandal: 1,
        educationQualification: 1,
        interestedTrainings: 1,
        interestedJobs: 1,
        interestedExams: 1,
        skills: 1,
        deviceTokens: 1,
        notificationPreferences: 1,
        notificationConsent: 1,
        notificationQuietHours: 1,
        reminderPreferences: 1,
        language: 1,
      },
    },
  ];

  return { pipeline, match, criteria };
}

/**
 * Streams eligible youth in memory-safe batches using a MongoDB aggregation cursor.
 * Designed to scale cleanly to lakhs of users for notification dispatch (Phase 7).
 */
export async function streamEligibleYouthBatches(
  opportunity,
  {
    batchSize = DEFAULT_BATCH_SIZE,
    referenceDate = new Date(),
    requireVerified = false,
    onBatch,
  } = {}
) {
  if (typeof onBatch !== 'function') {
    throw new ApiError(500, 'onBatch callback is required for streaming eligible youth');
  }

  const { pipeline, criteria } = buildEligibilityPipeline(opportunity, {
    referenceDate,
    requireVerified,
  });

  const cursor = User.aggregate(pipeline).cursor({ batchSize });

  let buffer = [];
  let totalMatched = 0;
  let batchesProcessed = 0;

  for await (const doc of cursor) {
    buffer.push({
      ...doc,
      age: calculateAgeFromDob(doc.dob, referenceDate),
    });
    totalMatched += 1;

    if (buffer.length >= batchSize) {
      batchesProcessed += 1;
      await onBatch(buffer, batchesProcessed);
      buffer = [];
    }
  }

  if (buffer.length > 0) {
    batchesProcessed += 1;
    await onBatch(buffer, batchesProcessed);
  }

  return {
    totalMatched,
    batchesProcessed,
    batchSize,
    criteria,
  };
}

/**
 * Reusable service returning eligible active youth for a given opportunity.
 * Supports either paginated retrieval ({ page, limit }) or full cursor-batched collection.
 */
export async function getEligibleYouth(
  opportunity,
  {
    batchSize = DEFAULT_BATCH_SIZE,
    referenceDate = new Date(),
    requireVerified = false,
    page,
    limit,
  } = {}
) {
  if (page !== undefined || limit !== undefined) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 100);
    const skip = (safePage - 1) * safeLimit;

    const { pipeline, criteria } = buildEligibilityPipeline(opportunity, {
      referenceDate,
      requireVerified,
    });

    const [facetResult] = await User.aggregate([
      ...pipeline,
      {
        $facet: {
          items: [{ $sort: { _id: 1 } }, { $skip: skip }, { $limit: safeLimit }],
          meta: [{ $count: 'total' }],
        },
      },
    ]);

    const total = facetResult?.meta?.[0]?.total || 0;
    const items = (facetResult?.items || []).map((doc) => ({
      ...doc,
      age: calculateAgeFromDob(doc.dob, referenceDate),
    }));

    return {
      youth: items,
      totalMatched: total,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
      criteria,
    };
  }

  const youth = [];
  const summary = await streamEligibleYouthBatches(opportunity, {
    batchSize,
    referenceDate,
    requireVerified,
    onBatch: async (batch) => {
      youth.push(...batch);
    },
  });

  return {
    youth,
    totalMatched: summary.totalMatched,
    batchesProcessed: summary.batchesProcessed,
    criteria: summary.criteria,
  };
}

/**
 * Computes exact eligible youth count and demographic breakdown via a single MongoDB $facet aggregation.
 */
export async function previewEligibleYouth(
  opportunityInput,
  { referenceDate = new Date(), requireVerified = false, itdaScope = null } = {}
) {
  const effectiveInput = { ...opportunityInput };

  if (itdaScope) {
    if (
      effectiveInput.isAllItdas ||
      effectiveInput.itda === 'all' ||
      (effectiveInput.itda && String(effectiveInput.itda) !== String(itdaScope))
    ) {
      throw new ApiError(403, 'ITDA admins cannot preview eligibility outside their ITDA');
    }
    effectiveInput.itda = itdaScope;
    effectiveInput.isAllItdas = false;
  } else if (effectiveInput.itda && effectiveInput.itda !== 'all' && !effectiveInput.isAllItdas) {
    const itdaExists = await Itda.exists({ _id: effectiveInput.itda });
    if (!itdaExists) {
      throw new ApiError(404, 'Target ITDA not found');
    }
  }

  const { match, criteria } = buildEligibilityMatchStage(effectiveInput, {
    referenceDate,
    requireVerified,
  });

  const [facet] = await User.aggregate([
    { $match: match },
    {
      $facet: {
        total: [{ $count: 'count' }],
        byGender: [{ $group: { _id: '$gender', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byQualification: [
          { $group: { _id: '$educationQualification', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
        byItda: [
          { $group: { _id: '$itda', count: { $sum: 1 } } },
          {
            $lookup: {
              from: 'itdas',
              localField: '_id',
              foreignField: '_id',
              as: 'itdaDoc',
            },
          },
          {
            $project: {
              _id: 0,
              itdaId: '$_id',
              itdaName: { $ifNull: [{ $arrayElemAt: ['$itdaDoc.name', 0] }, 'Unassigned'] },
              count: 1,
            },
          },
          { $sort: { count: -1 } },
        ],
      },
    },
  ]);

  const eligibleCount = facet?.total?.[0]?.count || 0;

  return {
    eligibleCount,
    criteria,
    breakdown: {
      byGender: (facet?.byGender || []).map((g) => ({
        gender: g._id || 'unspecified',
        count: g.count,
      })),
      byQualification: (facet?.byQualification || []).map((q) => ({
        qualification: q._id || 'unspecified',
        count: q.count,
      })),
      byItda: facet?.byItda || [],
    },
  };
}

/**
 * Previews eligible youth count & breakdown for an existing opportunity by ID.
 */
export async function previewOpportunityEligibilityById(
  opportunityId,
  { referenceDate = new Date(), requireVerified = false, itdaScope = null } = {}
) {
  const opportunity = await Opportunity.findById(opportunityId).lean();
  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }

  if (itdaScope) {
    const oppItdaId = opportunity.itda ? String(opportunity.itda) : null;
    if (opportunity.isAllItdas || oppItdaId !== String(itdaScope)) {
      throw new ApiError(403, 'ITDA admins cannot preview eligibility outside their ITDA');
    }
  }

  const result = await previewEligibleYouth(opportunity, {
    referenceDate,
    requireVerified,
    itdaScope,
  });

  return {
    opportunityId: String(opportunity._id),
    title: opportunity.title,
    status: opportunity.status,
    ...result,
  };
}
