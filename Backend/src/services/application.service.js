import {
  ADMIN_UPDATABLE_APPLICATION_STATUSES,
  APPLICATION_STATUS,
} from '../constants/application.js';
import { OPPORTUNITY_STATUS } from '../constants/opportunity.js';
import { ROLES } from '../constants/roles.js';
import { logger } from '../config/logger.js';
import { Application } from '../models/Application.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateAgeFromDob } from '../utils/age.js';
import { buildPaginatedResult, escapeRegex, parseListQuery } from '../utils/pagination.js';
import { notifyApplicationStatusChange } from './notification.service.js';

const USER_PUBLIC_SELECT =
  'fullName dob gender mobile email itda mandal village educationQualification interestedTrainings interestedJobs skills language deviceTokens notificationPreferences';

function checkYouthEligibilityForOpportunity(user, opportunity, now = new Date()) {
  const failures = [];
  const eligibility = opportunity.eligibility || {};

  // 1. Age re-check (18-30 portal rule + opportunity bounds)
  const age = calculateAgeFromDob(user.dob, now);
  const minAge = Math.max(18, eligibility.minAge ?? 18);
  const maxAge = Math.min(30, eligibility.maxAge ?? 30);
  if (age === null || age < minAge || age > maxAge) {
    failures.push({
      field: 'dob',
      message: `Applicant age (${age ?? 'unknown'}) must be between ${minAge} and ${maxAge}`,
    });
  }

  // 2. ITDA re-check
  if (!opportunity.isAllItdas) {
    const oppItda = opportunity.itda ? String(opportunity.itda) : null;
    const userItda = user.itda ? String(user.itda) : null;
    if (!userItda || userItda !== oppItda) {
      failures.push({
        field: 'itda',
        message: 'This opportunity is restricted to another ITDA area',
      });
    }
  }

  // 3. Qualification re-check
  const reqQuals = eligibility.qualifications || [];
  if (reqQuals.length > 0 && !reqQuals.includes(user.educationQualification)) {
    failures.push({
      field: 'educationQualification',
      message: `Required qualification: ${reqQuals.join(', ')}`,
    });
  }

  // 4. Gender re-check
  if (eligibility.gender && eligibility.gender !== 'all' && user.gender !== eligibility.gender) {
    failures.push({
      field: 'gender',
      message: `This opportunity is open only for gender: ${eligibility.gender}`,
    });
  }

  // 5. Interests re-check (when specified)
  const reqInterests = (eligibility.interests || []).map((v) => String(v).toLowerCase());
  if (reqInterests.length > 0) {
    const userInterests = new Set(
      [
        ...(user.interestedTrainings || []),
        ...(user.interestedJobs || []),
        ...(user.skills || []),
      ].map((v) => String(v).toLowerCase())
    );
    const hasMatch = reqInterests.some((item) => userInterests.has(item));
    if (!hasMatch) {
      failures.push({
        field: 'interests',
        message: 'Applicant profile interests/skills do not match opportunity criteria',
      });
    }
  }

  return failures;
}

function assertAdminOpportunityItdaAccess(opportunity, itdaScope) {
  if (!itdaScope) return;
  if (!opportunity.isAllItdas && String(opportunity.itda) !== String(itdaScope)) {
    throw new ApiError(403, 'ITDA admins cannot access applicants outside their ITDA');
  }
}

function csvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

// ============================================================================
// Youth Application APIs
// ============================================================================
export async function applyToOpportunity(opportunityId, userId, { remarks = '' } = {}) {
  const now = new Date();
  const [opportunity, user] = await Promise.all([
    Opportunity.findById(opportunityId).lean(),
    User.findById(userId).lean(),
  ]);

  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }
  if (opportunity.status !== OPPORTUNITY_STATUS.PUBLISHED) {
    throw new ApiError(400, 'Applications are accepted only for published opportunities');
  }
  if (new Date(opportunity.lastDate) < now) {
    throw new ApiError(400, 'Application deadline has passed');
  }

  if (!user) {
    throw new ApiError(404, 'User profile not found');
  }
  if (user.role !== ROLES.YOUTH || !user.isActive) {
    throw new ApiError(403, 'Only active youth accounts can apply for opportunities');
  }

  // Duplicate prevention
  const existing = await Application.findOne({ user: userId, opportunity: opportunityId }).lean();
  if (existing) {
    return Application.findById(existing._id)
      .populate('opportunity', 'title type category lastDate status applyLink')
      .lean();
  }

  // Server-side eligibility re-check
  const eligibilityFailures = checkYouthEligibilityForOpportunity(user, opportunity, now);
  if (eligibilityFailures.length > 0) {
    throw new ApiError(403, 'You are not eligible for this opportunity', eligibilityFailures);
  }

  let created;
  try {
    created = await Application.create({
      user: userId,
      opportunity: opportunityId,
      itda: user.itda || null,
      status: APPLICATION_STATUS.APPLIED,
      remarks,
      appliedAt: now,
      statusHistory: [{ status: APPLICATION_STATUS.APPLIED, remarks: remarks || 'Application submitted', changedBy: userId, changedAt: now }],
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const duplicate = await Application.findOne({ user: userId, opportunity: opportunityId }).lean();
    if (!duplicate) throw error;
    created = duplicate;
  }

  return Application.findById(created._id)
    .populate('opportunity', 'title type category lastDate status applyLink')
    .lean();
}

export async function listMyApplications(userId, query = {}) {
  const filter = { user: userId };
  if (query.status) {
    filter.status = query.status;
  }

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['createdAt', 'appliedAt', 'updatedAt', 'status'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('opportunity', 'title type category lastDate status applyLink itda isAllItdas')
      .lean(),
    Application.countDocuments(filter),
  ]);

  return buildPaginatedResult({ items, total, page, limit });
}

export async function getMyApplicationById(applicationId, userId) {
  const doc = await Application.findOne({ _id: applicationId, user: userId })
    .populate('opportunity', 'title type category lastDate status applyLink')
    .lean();
  if (!doc) {
    throw new ApiError(404, 'Application not found');
  }
  return doc;
}

export async function withdrawMyApplication(applicationId, userId, { remarks = '' } = {}) {
  const appDoc = await Application.findOne({ _id: applicationId, user: userId });
  if (!appDoc) {
    throw new ApiError(404, 'Application not found');
  }

  if (appDoc.status === APPLICATION_STATUS.WITHDRAWN) {
    return Application.findById(appDoc._id)
      .populate('opportunity', 'title type category lastDate status applyLink')
      .lean();
  }

  if (
    appDoc.status === APPLICATION_STATUS.SELECTED ||
    appDoc.status === APPLICATION_STATUS.REJECTED
  ) {
    throw new ApiError(400, `Cannot withdraw an application that is already ${appDoc.status}`);
  }

  const now = new Date();
  const updated = await Application.findOneAndUpdate(
    { _id: appDoc._id, user: userId, status: appDoc.status },
    {
      $set: { status: APPLICATION_STATUS.WITHDRAWN, withdrawnAt: now, ...(remarks ? { remarks } : {}) },
      $push: { statusHistory: { status: APPLICATION_STATUS.WITHDRAWN, remarks: remarks || 'Withdrawn by applicant', changedBy: userId, changedAt: now } },
    },
    { new: true }
  );
  if (!updated) return getMyApplicationById(applicationId, userId);

  const [user, opportunity] = await Promise.all([
    User.findById(userId).lean(),
    Opportunity.findById(updated.opportunity).lean(),
  ]);
  await notifyApplicationStatusChange({
    user,
    opportunity,
    application: updated,
    newStatus: APPLICATION_STATUS.WITHDRAWN,
    remarks: updated.remarks,
  });

  return Application.findById(updated._id)
    .populate('opportunity', 'title type category lastDate status applyLink')
    .lean();
}

// ============================================================================
// Admin Applicant Listing, Status Updates & CSV Report Export (ITDA-Scoped)
// ============================================================================
async function buildAdminApplicantsFilter(opportunityId, query = {}, itdaScope = null) {
  const opportunity = await Opportunity.findById(opportunityId).lean();
  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }
  assertAdminOpportunityItdaAccess(opportunity, itdaScope);

  const filter = { opportunity: opportunityId };
  if (itdaScope) {
    filter.itda = itdaScope;
  } else if (query.itda) {
    filter.itda = query.itda;
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.search || query.qualification || query.gender) {
    const userFilter = {};
    if (query.qualification) userFilter.educationQualification = query.qualification;
    if (query.gender) userFilter.gender = query.gender;
    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search), 'i');
      userFilter.$or = [{ fullName: regex }, { mobile: regex }, { email: regex }];
    }
    const matchingUserIds = await User.find(userFilter).distinct('_id');
    filter.user = { $in: matchingUserIds };
  }

  return { opportunity, filter };
}

export async function listOpportunityApplicants(opportunityId, query = {}, itdaScope = null) {
  const { filter } = await buildAdminApplicantsFilter(opportunityId, query, itdaScope);

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['createdAt', 'appliedAt', 'updatedAt', 'status'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('user', USER_PUBLIC_SELECT)
      .populate('itda', 'name nameTe code')
      .lean(),
    Application.countDocuments(filter),
  ]);

  return buildPaginatedResult({ items, total, page, limit });
}

async function applyStatusUpdateAndNotify(appDoc, { status, remarks = '', adminUser }) {
  if (!ADMIN_UPDATABLE_APPLICATION_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Admin can only set status to: ${ADMIN_UPDATABLE_APPLICATION_STATUSES.join(', ')}`
    );
  }

  if (appDoc.status === APPLICATION_STATUS.WITHDRAWN) {
    throw new ApiError(400, 'Cannot update status of a withdrawn application');
  }

  const now = new Date();
  appDoc.status = status;
  if (remarks !== undefined) {
    appDoc.remarks = remarks;
  }
  appDoc.statusHistory.push({
    status,
    remarks,
    changedBy: adminUser.id,
    changedAt: now,
  });

  await appDoc.save();

  const [user, opportunity] = await Promise.all([
    User.findById(appDoc.user).lean(),
    Opportunity.findById(appDoc.opportunity).lean(),
  ]);

  await notifyApplicationStatusChange({
    user,
    opportunity,
    application: appDoc,
    newStatus: status,
    remarks,
  });

  return appDoc;
}

export async function updateApplicationStatus(
  applicationId,
  { status, remarks = '' },
  adminUser,
  itdaScope = null
) {
  const appDoc = await Application.findById(applicationId);
  if (!appDoc) {
    throw new ApiError(404, 'Application not found');
  }

  const opportunity = await Opportunity.findById(appDoc.opportunity).lean();
  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }

  assertAdminOpportunityItdaAccess(opportunity, itdaScope);
  if (itdaScope && String(appDoc.itda) !== String(itdaScope)) {
    throw new ApiError(403, 'ITDA admins cannot update applications outside their ITDA');
  }

  await applyStatusUpdateAndNotify(appDoc, { status, remarks, adminUser });

  logger.info('[AUDIT] Application status updated', {
    action: 'application.status.update',
    actorId: adminUser.id,
    actorRole: adminUser.role,
    applicationId: String(appDoc._id),
    status,
  });

  return Application.findById(appDoc._id)
    .populate('user', USER_PUBLIC_SELECT)
    .populate('itda', 'name nameTe code')
    .lean();
}

export async function bulkUpdateApplicationStatus(
  opportunityId,
  { applicationIds, status, remarks = '' },
  adminUser,
  itdaScope = null
) {
  if (!ADMIN_UPDATABLE_APPLICATION_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Admin can only set status to: ${ADMIN_UPDATABLE_APPLICATION_STATUSES.join(', ')}`
    );
  }

  const opportunity = await Opportunity.findById(opportunityId).lean();
  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }
  assertAdminOpportunityItdaAccess(opportunity, itdaScope);

  const queryFilter = {
    _id: { $in: applicationIds },
    opportunity: opportunityId,
  };
  if (itdaScope) {
    queryFilter.itda = itdaScope;
  }

  const applications = await Application.find(queryFilter);
  if (applications.length !== applicationIds.length) {
    throw new ApiError(
      403,
      'One or more applications were not found in this opportunity or are outside your ITDA scope'
    );
  }

  let updatedCount = 0;
  let skippedWithdrawn = 0;

  for (const appDoc of applications) {
    if (appDoc.status === APPLICATION_STATUS.WITHDRAWN) {
      skippedWithdrawn += 1;
      continue;
    }
    await applyStatusUpdateAndNotify(appDoc, { status, remarks, adminUser });
    updatedCount += 1;
  }

  logger.info('[AUDIT] Bulk application status updated', {
    action: 'application.status.bulk_update',
    actorId: adminUser.id,
    actorRole: adminUser.role,
    opportunityId,
    status,
    updatedCount,
    skippedWithdrawn,
  });

  return {
    opportunityId,
    status,
    updatedCount,
    skippedWithdrawn,
  };
}

export async function exportOpportunityApplicantsReport(
  opportunityId,
  query = {},
  itdaScope = null
) {
  const { opportunity, filter } = await buildAdminApplicantsFilter(opportunityId, query, itdaScope);

  const applications = await Application.find(filter)
    .sort({ createdAt: -1 })
    .populate('user', USER_PUBLIC_SELECT)
    .populate('itda', 'name')
    .lean();

  const headers = [
    'Application ID',
    'Full Name',
    'Mobile',
    'Email',
    'Gender',
    'Qualification',
    'ITDA',
    'Status',
    'Remarks',
    'Applied At',
    'Last Updated',
  ];

  const rows = [headers.map(csvCell).join(',')];

  for (const app of applications) {
    const u = app.user || {};
    rows.push(
      [
        app._id,
        u.fullName || '',
        u.mobile || '',
        u.email || '',
        u.gender || '',
        u.educationQualification || '',
        app.itda?.name || '',
        app.status,
        app.remarks || '',
        app.appliedAt ? new Date(app.appliedAt).toISOString() : '',
        app.updatedAt ? new Date(app.updatedAt).toISOString() : '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  const slug = String(opportunity.title?.en || opportunity._id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);

  return {
    filename: `applicants-${slug || opportunity._id}.csv`,
    contentType: 'text/csv; charset=utf-8',
    csv: `\uFEFF${rows.join('\n')}`,
    totalExported: applications.length,
  };
}
