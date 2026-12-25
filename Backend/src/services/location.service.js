import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Mandal } from '../models/Mandal.model.js';
import { Village } from '../models/Village.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginatedResult, escapeRegex, parseListQuery } from '../utils/pagination.js';

async function ensureExists(Model, id, label) {
  const doc = await Model.findById(id).lean();
  if (!doc) {
    throw new ApiError(404, `${label} not found`);
  }
  return doc;
}

function buildFilter(query = {}, extraEqualityFields = []) {
  const filter = {};

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { nameTe: regex }, { code: regex }];
  }

  if (typeof query.isActive === 'boolean') {
    filter.isActive = query.isActive;
  }

  if (typeof query.isEditable === 'boolean') {
    filter.isEditable = query.isEditable;
  }

  if (query.verificationStatus) {
    filter.verificationStatus = query.verificationStatus;
  }

  for (const field of extraEqualityFields) {
    if (query[field] !== undefined) {
      filter[field] = query[field];
    }
  }

  return filter;
}

async function listDocs(
  Model,
  {
    query = {},
    extraEqualityFields = [],
    populate = [],
    allowedSortFields = ['name', 'createdAt', 'updatedAt'],
  } = {}
) {
  const filter = buildFilter(query, extraEqualityFields);
  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields,
    defaultSortField: 'name',
    defaultSortOrder: 'asc',
  });

  let dbQuery = Model.find(filter).sort(sort).skip(skip).limit(limit);
  for (const pop of populate) {
    dbQuery = dbQuery.populate(pop);
  }

  const [items, total] = await Promise.all([dbQuery.lean(), Model.countDocuments(filter)]);

  return buildPaginatedResult({ items, total, page, limit });
}

// ============================================================================
// Districts
// ============================================================================
export async function listDistricts(query) {
  return listDocs(District, { query });
}

export async function getDistrictById(id) {
  return ensureExists(District, id, 'District');
}

export async function createDistrict(payload) {
  return District.create(payload);
}

export async function updateDistrict(id, payload) {
  const updated = await District.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).lean();
  if (!updated) throw new ApiError(404, 'District not found');
  return updated;
}

export async function deleteDistrict(id) {
  await ensureExists(District, id, 'District');

  const [itdaCount, mandalCount] = await Promise.all([
    Itda.countDocuments({ district: id }),
    Mandal.countDocuments({ district: id }),
  ]);

  if (itdaCount > 0 || mandalCount > 0) {
    throw new ApiError(409, 'Cannot delete district while ITDAs or mandals are linked to it');
  }

  await District.findByIdAndDelete(id);
}

// ============================================================================
// ITDAs
// ============================================================================
export async function listItdas(query) {
  const searchTerm = query.q || query.search;
  let itdaQuery = { ...query };
  if (searchTerm) {
    const regex = new RegExp(escapeRegex(searchTerm), 'i');
    const districts = await District.find({ name: regex }).distinct('_id');
    itdaQuery.search = undefined;
    itdaQuery.q = undefined;
    const filter = buildFilter(itdaQuery, ['district']);
    filter.$or = [
      { name: regex },
      { nameTe: regex },
      { code: regex },
      { headquarters: regex },
      ...(districts.length ? [{ district: { $in: districts } }] : []),
    ];
    const { page, limit, skip, sort } = parseListQuery(query, {
      allowedSortFields: ['name', 'code', 'createdAt', 'updatedAt'],
      defaultSortField: 'name',
      defaultSortOrder: 'asc',
    });
    const filterQuery = Itda.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate({ path: 'district', select: 'name nameTe code' });
    const [items, total] = await Promise.all([filterQuery.lean(), Itda.countDocuments(filter)]);
    return buildPaginatedResult({ items, total, page, limit });
  }
  return listDocs(Itda, {
    query: itdaQuery,
    extraEqualityFields: ['district'],
    populate: [{ path: 'district', select: 'name nameTe code' }],
  });
}

export async function listItdasByDistrict(districtId, query) {
  await ensureExists(District, districtId, 'District');
  return listItdas({ ...query, district: districtId });
}

export async function getItdaById(id) {
  const doc = await Itda.findById(id).populate('district', 'name nameTe code').lean();
  if (!doc) throw new ApiError(404, 'ITDA not found');
  return doc;
}

export async function createItda(payload) {
  await ensureExists(District, payload.district, 'District');
  assertVerifiedSource(payload);
  const created = await Itda.create(payload);
  return getItdaById(created._id);
}

export async function searchItdas(query) {
  return listItdas({ ...query, q: query.q || query.search });
}

export async function updateItda(id, payload) {
  if (payload.district) {
    await ensureExists(District, payload.district, 'District');
  }
  if (payload.verificationStatus === 'verified') {
    const existing = await ensureExists(Itda, id, 'ITDA');
    assertVerifiedSource({ ...existing, ...payload });
  }

  const updated = await Itda.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  })
    .populate('district', 'name nameTe code')
    .lean();

  if (!updated) throw new ApiError(404, 'ITDA not found');
  return updated;
}

function assertVerifiedSource(record) {
  if (
    record.verificationStatus === 'verified' &&
    (!record.sourceName || !record.sourceUrl || !record.lastVerifiedAt)
  ) {
    throw new ApiError(
      400,
      'Verified ITDAs require a source name, source URL, and last verified date'
    );
  }
}

export async function deleteItda(id) {
  await ensureExists(Itda, id, 'ITDA');

  const [mandalCount, villageCount] = await Promise.all([
    Mandal.countDocuments({ itda: id }),
    Village.countDocuments({ itda: id }),
  ]);

  if (mandalCount > 0 || villageCount > 0) {
    throw new ApiError(409, 'Cannot delete ITDA while mandals or villages are linked to it');
  }

  await Itda.findByIdAndDelete(id);
}

// ============================================================================
// Mandals
// ============================================================================
export async function listMandals(query) {
  return listDocs(Mandal, {
    query,
    extraEqualityFields: ['itda', 'district'],
    populate: [
      { path: 'itda', select: 'name nameTe code' },
      { path: 'district', select: 'name nameTe code' },
    ],
  });
}

export async function listMandalsByItda(itdaId, query) {
  await ensureExists(Itda, itdaId, 'ITDA');
  return listMandals({ ...query, itda: itdaId });
}

export async function getMandalById(id) {
  const doc = await Mandal.findById(id)
    .populate('itda', 'name nameTe code')
    .populate('district', 'name nameTe code')
    .lean();
  if (!doc) throw new ApiError(404, 'Mandal not found');
  return doc;
}

export async function createMandal(payload) {
  const itdaDoc = await ensureExists(Itda, payload.itda, 'ITDA');
  const districtId = payload.district || itdaDoc.district;
  await ensureExists(District, districtId, 'District');

  const created = await Mandal.create({
    ...payload,
    district: districtId,
  });

  return getMandalById(created._id);
}

export async function updateMandal(id, payload) {
  const existing = await ensureExists(Mandal, id, 'Mandal');
  const updates = { ...payload };

  if (updates.itda) {
    const itdaDoc = await ensureExists(Itda, updates.itda, 'ITDA');
    if (!updates.district) {
      updates.district = itdaDoc.district;
    }
  }

  if (updates.district && String(updates.district) !== String(existing.district)) {
    await ensureExists(District, updates.district, 'District');
  }

  const updated = await Mandal.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  })
    .populate('itda', 'name nameTe code')
    .populate('district', 'name nameTe code')
    .lean();

  return updated;
}

export async function deleteMandal(id) {
  await ensureExists(Mandal, id, 'Mandal');

  const villageCount = await Village.countDocuments({ mandal: id });
  if (villageCount > 0) {
    throw new ApiError(409, 'Cannot delete mandal while villages are linked to it');
  }

  await Mandal.findByIdAndDelete(id);
}

// ============================================================================
// Villages
// ============================================================================
export async function listVillages(query) {
  return listDocs(Village, {
    query,
    extraEqualityFields: ['mandal', 'itda', 'district'],
    populate: [
      { path: 'mandal', select: 'name nameTe code' },
      { path: 'itda', select: 'name nameTe code' },
      { path: 'district', select: 'name nameTe code' },
    ],
  });
}

export async function listVillagesByMandal(mandalId, query) {
  await ensureExists(Mandal, mandalId, 'Mandal');
  return listVillages({ ...query, mandal: mandalId });
}

export async function getVillageById(id) {
  const doc = await Village.findById(id)
    .populate('mandal', 'name nameTe code')
    .populate('itda', 'name nameTe code')
    .populate('district', 'name nameTe code')
    .lean();
  if (!doc) throw new ApiError(404, 'Village not found');
  return doc;
}

export async function createVillage(payload) {
  const mandalDoc = await ensureExists(Mandal, payload.mandal, 'Mandal');
  const itdaId = payload.itda || mandalDoc.itda;
  const districtId = payload.district || mandalDoc.district;

  if (payload.itda) await ensureExists(Itda, itdaId, 'ITDA');
  if (payload.district) await ensureExists(District, districtId, 'District');

  const created = await Village.create({
    ...payload,
    itda: itdaId,
    district: districtId,
  });

  return getVillageById(created._id);
}

export async function updateVillage(id, payload) {
  await ensureExists(Village, id, 'Village');
  const updates = { ...payload };

  if (updates.mandal) {
    const mandalDoc = await ensureExists(Mandal, updates.mandal, 'Mandal');
    if (!updates.itda) updates.itda = mandalDoc.itda;
    if (!updates.district) updates.district = mandalDoc.district;
  }

  if (updates.itda) await ensureExists(Itda, updates.itda, 'ITDA');
  if (updates.district) await ensureExists(District, updates.district, 'District');

  const updated = await Village.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  })
    .populate('mandal', 'name nameTe code')
    .populate('itda', 'name nameTe code')
    .populate('district', 'name nameTe code')
    .lean();

  return updated;
}

export async function deleteVillage(id) {
  await ensureExists(Village, id, 'Village');
  await Village.findByIdAndDelete(id);
}
