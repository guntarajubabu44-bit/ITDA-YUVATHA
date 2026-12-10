import mongoose from 'mongoose';
import { ROLES } from '../constants/roles.js';
import { Application } from '../models/Application.model.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { getOrSetCache } from './cache.service.js';

const PLACEMENT_OPPORTUNITY_TYPES = ['job', 'jobfair', 'apprenticeship', 'internship'];
const DEFAULT_CACHE_TTL_SECONDS = 300;

function resolveTargetItdaId(query = {}, itdaScope = null) {
  if (itdaScope) {
    if (query.itda && String(query.itda) !== String(itdaScope)) {
      throw new ApiError(403, 'ITDA admins cannot view analytics outside their ITDA');
    }
    return new mongoose.Types.ObjectId(String(itdaScope));
  }

  if (query.itda) {
    return new mongoose.Types.ObjectId(String(query.itda));
  }

  return null;
}

function buildDateRangeFilter(query = {}, field = 'createdAt') {
  if (!query.from && !query.to) return {};
  const range = {};
  if (query.from) range.$gte = new Date(query.from);
  if (query.to) range.$lte = new Date(query.to);
  return { [field]: range };
}

function buildCacheKey(section, targetItdaId, query = {}) {
  const itdaPart = targetItdaId ? String(targetItdaId) : 'all';
  const fromPart = query.from ? new Date(query.from).toISOString().slice(0, 10) : 'none';
  const toPart = query.to ? new Date(query.to).toISOString().slice(0, 10) : 'none';
  return `analytics:${section}:${itdaPart}:${fromPart}:${toPart}`;
}

async function computeYouthDemographics(targetItdaId, query = {}, now = new Date()) {
  const userMatch = {
    role: ROLES.YOUTH,
    isActive: true,
    ...buildDateRangeFilter(query, 'createdAt'),
  };
  if (targetItdaId) {
    userMatch.itda = targetItdaId;
  }

  const refYear = now.getUTCFullYear();
  const refMonth = now.getUTCMonth();
  const refDay = now.getUTCDate();

  // Exact UTC DOB cutoffs for age brackets: 18-21, 22-25, 26-30
  const dob21Upper = new Date(Date.UTC(refYear - 22, refMonth, refDay, 23, 59, 59, 999));
  const dob25Upper = new Date(Date.UTC(refYear - 26, refMonth, refDay, 23, 59, 59, 999));
  const dob18Upper = new Date(Date.UTC(refYear - 18, refMonth, refDay, 23, 59, 59, 999));
  const dob30Lower = new Date(Date.UTC(refYear - 31, refMonth, refDay, 23, 59, 59, 999));

  const [facet] = await User.aggregate([
    { $match: userMatch },
    {
      $facet: {
        total: [{ $count: 'count' }],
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
        byGender: [{ $group: { _id: '$gender', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byQualification: [
          { $group: { _id: '$educationQualification', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ],
        byAgeGroup: [
          {
            $project: {
              ageGroup: {
                $switch: {
                  branches: [
                    {
                      case: { $or: [{ $eq: ['$dob', null] }, { $not: ['$dob'] }] },
                      then: 'unspecified',
                    },
                    {
                      case: {
                        $and: [{ $lte: ['$dob', dob18Upper] }, { $gt: ['$dob', dob21Upper] }],
                      },
                      then: '18-21',
                    },
                    {
                      case: {
                        $and: [{ $lte: ['$dob', dob21Upper] }, { $gt: ['$dob', dob25Upper] }],
                      },
                      then: '22-25',
                    },
                    {
                      case: {
                        $and: [{ $lte: ['$dob', dob25Upper] }, { $gt: ['$dob', dob30Lower] }],
                      },
                      then: '26-30',
                    },
                  ],
                  default: 'outside_18_30',
                },
              },
            },
          },
          { $group: { _id: '$ageGroup', count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);

  return {
    totalRegisteredYouth: facet?.total?.[0]?.count || 0,
    youthByItda: facet?.byItda || [],
    genderDistribution: (facet?.byGender || []).map((g) => ({
      gender: g._id || 'unspecified',
      count: g.count,
    })),
    qualificationDistribution: (facet?.byQualification || []).map((q) => ({
      qualification: q._id || 'unspecified',
      count: q.count,
    })),
    ageDistribution: (facet?.byAgeGroup || []).map((a) => ({
      ageGroup: a._id,
      count: a.count,
    })),
  };
}

async function computeOpportunitiesMetrics(targetItdaId, query = {}, now = new Date()) {
  const match = {
    ...buildDateRangeFilter(query, 'createdAt'),
  };
  if (targetItdaId) {
    match.isAllItdas = false;
    match.itda = targetItdaId;
  }

  const [facet] = await Opportunity.aggregate([
    { $match: match },
    {
      $facet: {
        total: [{ $count: 'count' }],
        activePublished: [
          { $match: { status: 'published', lastDate: { $gte: now } } },
          { $count: 'count' },
        ],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byType: [{ $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byCategory: [
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 15 },
        ],
      },
    },
  ]);

  const byStatus = { draft: 0, published: 0, closed: 0 };
  for (const row of facet?.byStatus || []) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  return {
    totalOpportunities: facet?.total?.[0]?.count || 0,
    activeOpportunities: facet?.activePublished?.[0]?.count || 0,
    byStatus,
    byType: (facet?.byType || []).map((t) => ({ type: t._id, count: t.count })),
    byCategory: (facet?.byCategory || []).map((c) => ({ category: c._id, count: c.count })),
  };
}

async function computeApplicationsFunnel(targetItdaId, query = {}) {
  const match = {
    ...buildDateRangeFilter(query, 'createdAt'),
  };
  if (targetItdaId) {
    match.itda = targetItdaId;
  }

  const rows = await Application.aggregate([
    { $match: match },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const funnel = {
    applied: 0,
    shortlisted: 0,
    selected: 0,
    rejected: 0,
    withdrawn: 0,
  };

  let totalApplications = 0;
  for (const row of rows) {
    totalApplications += row.count;
    if (row._id in funnel) {
      funnel[row._id] = row.count;
    }
  }

  const activeNonWithdrawn = totalApplications - funnel.withdrawn;
  const progressedPastShortlist = funnel.shortlisted + funnel.selected;

  return {
    totalApplications,
    ...funnel,
    shortlistRatePct:
      activeNonWithdrawn > 0
        ? Number(((progressedPastShortlist / activeNonWithdrawn) * 100).toFixed(2))
        : 0,
    selectionRatePct:
      activeNonWithdrawn > 0
        ? Number(((funnel.selected / activeNonWithdrawn) * 100).toFixed(2))
        : 0,
  };
}

async function computeNotificationDeliveryRates(targetItdaId, query = {}) {
  const match = {
    ...buildDateRangeFilter(query, 'createdAt'),
  };
  if (targetItdaId) {
    match.itdaId = targetItdaId;
  }

  const [facet] = await NotificationLog.aggregate([
    { $match: match },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byChannel: [
          {
            $group: {
              _id: { channel: '$channel', status: '$status' },
              count: { $sum: 1 },
            },
          },
        ],
        deadLettered: [{ $match: { deadLettered: true } }, { $count: 'count' }],
      },
    },
  ]);

  const totals = {
    totalLogs: 0,
    queued: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    deadLettered: facet?.deadLettered?.[0]?.count || 0,
  };

  for (const row of facet?.byStatus || []) {
    totals.totalLogs += row.count;
    if (row._id in totals) totals[row._id] = row.count;
  }

  const successfulDeliveries = totals.sent + totals.delivered + totals.read;
  const deliveryRatePct =
    totals.totalLogs > 0 ? Number(((successfulDeliveries / totals.totalLogs) * 100).toFixed(2)) : 0;
  const failureRatePct =
    totals.totalLogs > 0 ? Number(((totals.failed / totals.totalLogs) * 100).toFixed(2)) : 0;

  const byChannel = {};
  for (const row of facet?.byChannel || []) {
    const ch = row._id.channel;
    const st = row._id.status;
    if (!byChannel[ch]) {
      byChannel[ch] = { total: 0, queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
    }
    byChannel[ch][st] = row.count;
    byChannel[ch].total += row.count;
  }

  return {
    ...totals,
    deliveryRatePct,
    failureRatePct,
    byChannel,
  };
}

async function computePlacementStatsByItda(targetItdaId, query = {}) {
  const match = {
    ...buildDateRangeFilter(query, 'createdAt'),
  };
  if (targetItdaId) {
    match.itda = targetItdaId;
  }

  const rows = await Application.aggregate([
    { $match: match },
    {
      $lookup: {
        from: 'opportunities',
        localField: 'opportunity',
        foreignField: '_id',
        as: 'oppDoc',
      },
    },
    { $unwind: { path: '$oppDoc', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: '$itda',
        totalApplications: { $sum: 1 },
        shortlistedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'shortlisted'] }, 1, 0] },
        },
        selectedTotal: {
          $sum: { $cond: [{ $eq: ['$status', 'selected'] }, 1, 0] },
        },
        jobPlacements: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'selected'] },
                  { $in: ['$oppDoc.type', PLACEMENT_OPPORTUNITY_TYPES] },
                ],
              },
              1,
              0,
            ],
          },
        },
        trainingSelections: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'selected'] },
                  { $not: [{ $in: ['$oppDoc.type', PLACEMENT_OPPORTUNITY_TYPES] }] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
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
        totalApplications: 1,
        shortlistedCount: 1,
        selectedTotal: 1,
        jobPlacements: 1,
        trainingSelections: 1,
        placementRatePct: {
          $cond: [
            { $gt: ['$totalApplications', 0] },
            {
              $round: [
                { $multiply: [{ $divide: ['$jobPlacements', '$totalApplications'] }, 100] },
                2,
              ],
            },
            0,
          ],
        },
      },
    },
    { $sort: { jobPlacements: -1, selectedTotal: -1 } },
  ]);

  return rows;
}

// ============================================================================
// Public Service Endpoints (with Redis Caching)
// ============================================================================
export async function getYouthDemographics(query = {}, itdaScope = null) {
  const targetItdaId = resolveTargetItdaId(query, itdaScope);
  const cacheKey = buildCacheKey('demographics', targetItdaId, query);

  const { data, cacheHit } = await getOrSetCache(
    cacheKey,
    DEFAULT_CACHE_TTL_SECONDS,
    () => computeYouthDemographics(targetItdaId, query),
    { bypass: Boolean(query.refresh) }
  );

  return { ...data, cached: cacheHit };
}

export async function getOpportunitiesSummary(query = {}, itdaScope = null) {
  const targetItdaId = resolveTargetItdaId(query, itdaScope);
  const cacheKey = buildCacheKey('opportunities', targetItdaId, query);

  const { data, cacheHit } = await getOrSetCache(
    cacheKey,
    DEFAULT_CACHE_TTL_SECONDS,
    () => computeOpportunitiesMetrics(targetItdaId, query),
    { bypass: Boolean(query.refresh) }
  );

  return { ...data, cached: cacheHit };
}

export async function getApplicationsFunnel(query = {}, itdaScope = null) {
  const targetItdaId = resolveTargetItdaId(query, itdaScope);
  const cacheKey = buildCacheKey('funnel', targetItdaId, query);

  const { data, cacheHit } = await getOrSetCache(
    cacheKey,
    DEFAULT_CACHE_TTL_SECONDS,
    () => computeApplicationsFunnel(targetItdaId, query),
    { bypass: Boolean(query.refresh) }
  );

  return { ...data, cached: cacheHit };
}

export async function getNotificationDeliveryAnalytics(query = {}, itdaScope = null) {
  const targetItdaId = resolveTargetItdaId(query, itdaScope);
  const cacheKey = buildCacheKey('notifications', targetItdaId, query);

  const { data, cacheHit } = await getOrSetCache(
    cacheKey,
    DEFAULT_CACHE_TTL_SECONDS,
    () => computeNotificationDeliveryRates(targetItdaId, query),
    { bypass: Boolean(query.refresh) }
  );

  return { ...data, cached: cacheHit };
}

export async function getPlacementStatistics(query = {}, itdaScope = null) {
  const targetItdaId = resolveTargetItdaId(query, itdaScope);
  const cacheKey = buildCacheKey('placements', targetItdaId, query);

  const { data, cacheHit } = await getOrSetCache(
    cacheKey,
    DEFAULT_CACHE_TTL_SECONDS,
    () => computePlacementStatsByItda(targetItdaId, query),
    { bypass: Boolean(query.refresh) }
  );

  return { items: data, cached: cacheHit };
}

export async function getDashboardOverview(query = {}, itdaScope = null) {
  const targetItdaId = resolveTargetItdaId(query, itdaScope);
  const cacheKey = buildCacheKey('dashboard', targetItdaId, query);

  const { data, cacheHit } = await getOrSetCache(
    cacheKey,
    DEFAULT_CACHE_TTL_SECONDS,
    async () => {
      const now = new Date();
      const [demographics, opportunities, applicationsFunnel, notificationRates, placementsByItda] =
        await Promise.all([
          computeYouthDemographics(targetItdaId, query, now),
          computeOpportunitiesMetrics(targetItdaId, query, now),
          computeApplicationsFunnel(targetItdaId, query),
          computeNotificationDeliveryRates(targetItdaId, query),
          computePlacementStatsByItda(targetItdaId, query),
        ]);

      return {
        scope: targetItdaId ? String(targetItdaId) : 'statewide',
        generatedAt: now.toISOString(),
        demographics,
        opportunities,
        applicationsFunnel,
        notificationRates,
        placementsByItda,
      };
    },
    { bypass: Boolean(query.refresh) }
  );

  return { ...data, cached: cacheHit };
}
