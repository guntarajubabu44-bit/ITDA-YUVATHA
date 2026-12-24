import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import { ROLES } from '../constants/roles.js';
import { AuditLog } from '../models/AuditLog.model.js';
import { Itda } from '../models/Itda.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { calculateAgeFromDob } from '../utils/age.js';
import { buildPaginatedResult, escapeRegex, parseListQuery } from '../utils/pagination.js';
import { computeDobBoundsForAgeRange } from './eligibility.service.js';

const STAFF_SAFE_SELECT = '-passwordHash -aadhaar';
const YOUTH_SAFE_SELECT = '-passwordHash -aadhaar';

function csvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

// ============================================================================
// ITDA Admins & Officers Management (state_admin / super_admin only)
// ============================================================================
export async function createAdminStaff(payload, actor) {
  if (payload.role === ROLES.STATE_ADMIN && actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only super_admin can create state_admin accounts');
  }

  let boundItdaId = null;
  if (payload.role === ROLES.ITDA_ADMIN) {
    const itdaExists = await Itda.exists({ _id: payload.itda });
    if (!itdaExists) {
      throw new ApiError(404, 'Bound ITDA not found');
    }
    boundItdaId = payload.itda;
  }

  const dupConditions = [{ mobile: payload.mobile }];
  if (payload.email) {
    dupConditions.push({ email: payload.email.toLowerCase() });
  }
  const existing = await User.findOne({ $or: dupConditions }).select('_id').lean();
  if (existing) {
    throw new ApiError(409, 'An account with this mobile or email already exists');
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);

  const created = await User.create({
    fullName: payload.fullName,
    mobile: payload.mobile,
    email: payload.email ? payload.email.toLowerCase() : undefined,
    passwordHash,
    role: payload.role,
    isOfficer: Boolean(payload.isOfficer),
    designation: payload.designation || (payload.isOfficer ? 'ITDA Officer' : 'ITDA Administrator'),
    itda: boundItdaId,
    isActive: payload.isActive ?? true,
    isVerified: true,
    createdBy: actor.id,
  });

  return User.findById(created._id)
    .select(STAFF_SAFE_SELECT)
    .populate('itda', 'name nameTe code')
    .lean();
}

export async function listAdminStaff(query = {}) {
  const filter = {
    role: query.role || { $in: [ROLES.ITDA_ADMIN, ROLES.STATE_ADMIN] },
  };

  if (query.itda) filter.itda = query.itda;
  if (typeof query.isOfficer === 'boolean') filter.isOfficer = query.isOfficer;
  if (typeof query.isActive === 'boolean') filter.isActive = query.isActive;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: regex }, { mobile: regex }, { email: regex }, { designation: regex }];
  }

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['fullName', 'createdAt', 'role', 'isActive'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total] = await Promise.all([
    User.find(filter)
      .select(STAFF_SAFE_SELECT)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('itda', 'name nameTe code')
      .lean(),
    User.countDocuments(filter),
  ]);

  return buildPaginatedResult({ items, total, page, limit });
}

export async function getAdminStaffById(id) {
  const doc = await User.findOne({
    _id: id,
    role: { $in: [ROLES.ITDA_ADMIN, ROLES.STATE_ADMIN, ROLES.SUPER_ADMIN] },
  })
    .select(STAFF_SAFE_SELECT)
    .populate('itda', 'name nameTe code')
    .lean();

  if (!doc) throw new ApiError(404, 'Admin user not found');
  return doc;
}

export async function updateAdminStaff(id, payload, actor) {
  const target = await User.findOne({
    _id: id,
    role: { $in: [ROLES.ITDA_ADMIN, ROLES.STATE_ADMIN, ROLES.SUPER_ADMIN] },
  });
  if (!target) throw new ApiError(404, 'Admin user not found');

  if (target.role === ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Cannot modify super_admin account via staff endpoint');
  }
  if (target.role === ROLES.STATE_ADMIN && actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only super_admin can modify state_admin accounts');
  }
  if (payload.isActive === false && String(target._id) === String(actor.id)) {
    throw new ApiError(400, 'You cannot disable your own account');
  }

  if (payload.itda) {
    const itdaExists = await Itda.exists({ _id: payload.itda });
    if (!itdaExists) throw new ApiError(404, 'Bound ITDA not found');
    target.itda = payload.itda;
  }

  if (payload.fullName !== undefined) target.fullName = payload.fullName;
  if (payload.designation !== undefined) target.designation = payload.designation;
  if (payload.isOfficer !== undefined) target.isOfficer = payload.isOfficer;
  if (payload.isActive !== undefined) target.isActive = payload.isActive;

  await target.save();

  return User.findById(target._id)
    .select(STAFF_SAFE_SELECT)
    .populate('itda', 'name nameTe code')
    .lean();
}

export async function setAdminStaffStatus(id, isActive, actor) {
  return updateAdminStaff(id, { isActive }, actor);
}

// ============================================================================
// Youth Directory, Counts Per ITDA & CSV/Excel Export (ITDA-Scoped)
// ============================================================================
function buildYouthFilter(query = {}, itdaScope = null) {
  const filter = { role: ROLES.YOUTH };

  if (itdaScope) {
    filter.itda = new mongoose.Types.ObjectId(String(itdaScope));
  } else if (query.itda) {
    filter.itda = new mongoose.Types.ObjectId(String(query.itda));
  }

  if (query.mandal) filter.mandal = new mongoose.Types.ObjectId(String(query.mandal));
  if (query.qualification) filter.educationQualification = query.qualification;
  if (query.gender) filter.gender = query.gender;
  if (typeof query.isActive === 'boolean') filter.isActive = query.isActive;
  if (typeof query.isVerified === 'boolean') filter.isVerified = query.isVerified;

  if (query.age !== undefined) {
    const { minDobExclusive, maxDobInclusive } = computeDobBoundsForAgeRange(query.age, query.age);
    filter.dob = { $gt: minDobExclusive, $lte: maxDobInclusive };
  } else if (query.minAge !== undefined || query.maxAge !== undefined) {
    const { minDobExclusive, maxDobInclusive } = computeDobBoundsForAgeRange(
      query.minAge ?? 18,
      query.maxAge ?? 30
    );
    filter.dob = { $gt: minDobExclusive, $lte: maxDobInclusive };
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ fullName: regex }, { mobile: regex }, { email: regex }];
  }

  return filter;
}

export async function listYouth(query = {}, itdaScope = null) {
  const filter = buildYouthFilter(query, itdaScope);
  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['fullName', 'createdAt', 'dob', 'educationQualification'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [docs, total] = await Promise.all([
    User.find(filter)
      .select(YOUTH_SAFE_SELECT)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('itda', 'name nameTe code')
      .populate('district', 'name nameTe code')
      .populate('mandal', 'name nameTe code')
      .populate('village', 'name nameTe code')
      .lean(),
    User.countDocuments(filter),
  ]);

  const now = new Date();
  const items = docs.map((doc) => ({
    ...doc,
    age: calculateAgeFromDob(doc.dob, now),
  }));

  return buildPaginatedResult({ items, total, page, limit });
}

export async function getYouthById(id, itdaScope = null) {
  const doc = await User.findOne({ _id: id, role: ROLES.YOUTH })
    .select(YOUTH_SAFE_SELECT)
    .populate('itda', 'name nameTe code')
    .populate('district', 'name nameTe code')
    .populate('mandal', 'name nameTe code')
    .populate('village', 'name nameTe code')
    .lean();

  if (!doc) {
    throw new ApiError(404, 'Youth profile not found');
  }

  if (itdaScope) {
    const youthItda = doc.itda?._id ? String(doc.itda._id) : doc.itda ? String(doc.itda) : null;
    if (!youthItda || youthItda !== String(itdaScope)) {
      throw new ApiError(403, 'ITDA admins cannot view youth outside their ITDA');
    }
  }

  return {
    ...doc,
    age: calculateAgeFromDob(doc.dob),
  };
}

export async function getRegisteredCountPerItda(itdaScope = null) {
  const match = { role: ROLES.YOUTH };
  if (itdaScope) {
    match.itda = new mongoose.Types.ObjectId(String(itdaScope));
  }

  const rows = await User.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$itda',
        totalCount: { $sum: 1 },
        activeCount: { $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] } },
        verifiedCount: { $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] } },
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
        totalCount: 1,
        activeCount: 1,
        verifiedCount: 1,
      },
    },
    { $sort: { totalCount: -1, itdaName: 1 } },
  ]);

  const grandTotal = rows.reduce((sum, r) => sum + r.totalCount, 0);
  return { grandTotal, items: rows };
}

export async function exportYouthReport(query = {}, itdaScope = null) {
  const filter = buildYouthFilter(query, itdaScope);
  const docs = await User.find(filter)
    .select(YOUTH_SAFE_SELECT)
    .sort({ createdAt: -1 })
    .populate('itda', 'name')
    .populate('mandal', 'name')
    .populate('village', 'name')
    .lean();

  const now = new Date();
  const headers = [
    'Youth ID',
    'Full Name',
    'Age',
    'Gender',
    'Mobile',
    'Email',
    'ITDA',
    'Mandal',
    'Village',
    'Qualification',
    'Active',
    'Verified',
    'Registered At',
  ];

  const rows = docs.map((u) => [
    String(u._id),
    u.fullName || '',
    calculateAgeFromDob(u.dob, now) ?? '',
    u.gender || '',
    u.mobile || '',
    u.email || '',
    u.itda?.name || '',
    u.mandal?.name || '',
    u.village?.name || '',
    u.educationQualification || '',
    u.isActive ? 'Yes' : 'No',
    u.isVerified ? 'Yes' : 'No',
    u.createdAt ? new Date(u.createdAt).toISOString() : '',
  ]);

  const dateStamp = now.toISOString().slice(0, 10);
  const format = query.format === 'excel' ? 'xlsx' : query.format || 'csv';

  if (format === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Registered Youth');
    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true };
    for (const row of rows) {
      sheet.addRow(row);
    }
    sheet.columns.forEach((col) => {
      col.width = 20;
    });
    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return {
      filename: `yuvatha-youth-${dateStamp}.xlsx`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(arrayBuffer),
    };
  }

  const csvLines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  return {
    filename: `yuvatha-youth-${dateStamp}.csv`,
    contentType: 'text/csv; charset=utf-8',
    buffer: Buffer.from(`\uFEFF${csvLines.join('\n')}`, 'utf8'),
  };
}

// ============================================================================
// Audit Logs Query (ITDA-Scoped)
// ============================================================================
export async function listAuditLogs(query = {}, itdaScope = null) {
  const filter = {};

  if (itdaScope) {
    filter.actorItda = new mongoose.Types.ObjectId(String(itdaScope));
  } else if (query.actorItda) {
    filter.actorItda = new mongoose.Types.ObjectId(String(query.actorItda));
  }

  if (query.actor) filter.actor = new mongoose.Types.ObjectId(String(query.actor));
  if (query.action) filter.action = new RegExp(escapeRegex(query.action), 'i');
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['createdAt', 'action', 'statusCode'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('actor', 'fullName role mobile')
      .populate('actorItda', 'name code')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return buildPaginatedResult({ items, total, page, limit });
}
