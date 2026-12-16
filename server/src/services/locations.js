import mongoose from 'mongoose'
import Itda from '../models/Itda.js'
import Mandal from '../models/Mandal.js'
import Panchayat from '../models/Panchayat.js'
import GramPanchayat from '../models/GramPanchayat.js'
import Village from '../models/Village.js'
import { itdas as staticItdas } from '../data/itdas.js'

const staticItdaCodes = new Set(staticItdas.flatMap((itda) => [itda.id, itda.slug]))
const staticMandalLocations = new Map()
const staticVillageLocations = new Map()
for (const itda of staticItdas.filter((entry) => entry.villageData?.censusDistrictCode)) {
  for (const mandal of itda.mandals) {
    staticMandalLocations.set(mandal.id, { _id: mandal.id, itdaCode: itda.id, isStatic: true })
    for (const village of mandal.villages || []) {
      staticVillageLocations.set(village.id, {
        _id: village.id,
        itdaCode: itda.id,
        mandalId: mandal.id,
        isStatic: true,
      })
    }
  }
}
for (const itda of staticItdas.filter((entry) => entry.supportsGramPanchayats)) {
  for (const mandal of itda.mandals) {
    staticMandalLocations.set(mandal.id, { _id: mandal.id, itdaCode: itda.id, isStatic: true })
  }
}

const locationModels = {
  itda: { Model: Itda, key: 'itdaId', parent: null, codeField: 'code' },
  mandal: { Model: Mandal, key: 'mandalId', parent: 'itdaId', codeField: 'lgdCode' },
  panchayat: { Model: Panchayat, key: 'panchayatId', parent: 'mandalId', codeField: 'lgdCode' },
  gramPanchayat: {
    Model: GramPanchayat,
    key: 'gramPanchayatId',
    parent: 'mandalId',
    codeField: 'code',
  },
  village: { Model: Village, key: 'villageId', parent: null, codeField: 'lgdCode' },
}

function invalidLocation(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

export async function findLocationByIdOrCode(Model, value, codeField = 'lgdCode') {
  if (value === undefined || value === null || value === '') return null
  const text = String(value).trim()
  if (mongoose.isValidObjectId(text)) {
    const byId = await Model.findById(text)
    if (byId) return byId
  }
  return Model.findOne({ [codeField]: text })
}

export async function resolveLocationSelection(selection = {}, expectedItdaCode = '') {
  const input = {
    itdaId: selection.itdaId,
    mandalId: selection.mandalId,
    panchayatId: selection.panchayatId,
    gramPanchayatId: selection.gramPanchayatId,
    villageId: selection.villageId,
  }
  const selected = {}
  for (const kind of ['itda', 'mandal', 'panchayat', 'gramPanchayat', 'village']) {
    const { Model, key, codeField } = locationModels[kind]
    const value = input[key]
    if (value === undefined || value === null || value === '') continue
    selected[kind] = await findLocationByIdOrCode(Model, value, codeField)
    if (!selected[kind] && kind === 'gramPanchayat') {
      selected[kind] = await findLocationByIdOrCode(GramPanchayat, value, 'lgdCode')
    }
    if (!selected[kind]) throw invalidLocation(`The selected ${kind} location does not exist.`)
  }

  if (selected.village?.gramPanchayatId && !selected.gramPanchayat) {
    selected.gramPanchayat = await GramPanchayat.findById(selected.village.gramPanchayatId)
  }
  if (selected.village?.panchayatId && !selected.panchayat) {
    selected.panchayat = await Panchayat.findById(selected.village.panchayatId)
  }
  if (selected.gramPanchayat && !selected.mandal) {
    selected.mandal = await Mandal.findById(selected.gramPanchayat.mandalId)
  }
  if (selected.panchayat && !selected.mandal) {
    selected.mandal = await Mandal.findById(selected.panchayat.mandalId)
  }
  if (selected.mandal && !selected.itda) {
    selected.itda = await Itda.findById(selected.mandal.itdaId)
  }
  if (selected.panchayat && !selected.itda) {
    selected.itda = await Itda.findById(selected.panchayat.itdaId)
  }
  if (selected.gramPanchayat && !selected.itda) {
    selected.itda = await Itda.findById(selected.gramPanchayat.itdaId)
  }
  if (selected.village && !selected.itda) {
    selected.itda = await Itda.findById(selected.village.itdaId)
  }

  const lineage = [
    ['itda', 'mandal'],
    ['mandal', 'panchayat'],
    ['mandal', 'gramPanchayat'],
  ]
  for (const [parentKind, childKind] of lineage) {
    const parent = selected[parentKind]
    const child = selected[childKind]
    if (!parent || !child) continue
    const parentField = locationModels[childKind].parent
    if (String(child[parentField]) !== String(parent._id)) {
      throw invalidLocation(
        `The selected ${childKind} does not belong to the selected ${parentKind}.`,
      )
    }
  }
  for (const [childKind, parentKind] of [
    ['village', 'panchayat'],
    ['village', 'gramPanchayat'],
  ]) {
    const parent = selected[parentKind]
    const child = selected[childKind]
    if (
      parent &&
      child &&
      String(child[`${parentKind === 'panchayat' ? 'panchayat' : 'gramPanchayat'}Id`]) !==
        String(parent._id)
    ) {
      throw invalidLocation(`The selected village does not belong to the selected ${parentKind}.`)
    }
  }

  if (expectedItdaCode && selected.itda && selected.itda.code !== expectedItdaCode) {
    throw invalidLocation('The selected location does not belong to the selected ITDA.')
  }
  if (Object.values(selected).some((value) => !value)) {
    throw invalidLocation('The selected location has an incomplete parent hierarchy.')
  }

  const location = {}
  for (const kind of ['itda', 'mandal', 'panchayat', 'gramPanchayat', 'village']) {
    if (selected[kind]) location[locationModels[kind].key] = selected[kind]._id
  }
  return { location, records: selected }
}

export function buildYouthTargetFilter(target = {}) {
  const filter = { role: { $in: ['student', 'youth'] }, isVerified: true, isActive: true }
  if (target.itdaCodes?.length) filter.itdaId = { $in: target.itdaCodes }
  else if (target.itdaCode) filter.itdaId = target.itdaCode
  const locationClauses = []
  for (const [plural, singular, extraPaths, historicalPath] of [
    ['mandalIds', 'mandalId', ['mandalId'], 'censusLocation.mandalCode'],
    ['panchayatIds', 'panchayatId', [], null],
    ['gramPanchayatIds', 'gramPanchayatId', ['gramPanchayatId'], null],
    ['villageIds', 'villageId', ['villageId'], 'censusLocation.villageRecordId'],
  ]) {
    const ids = target[plural]?.length ? target[plural] : target[singular] ? [target[singular]] : []
    if (!ids.length) continue
    const strings = ids.map(String)
    const objectIds = strings
      .filter(mongoose.isValidObjectId)
      .map((id) => new mongoose.Types.ObjectId(id))
    const alternatives = []
    if (objectIds.length) alternatives.push({ [`location.${singular}`]: { $in: objectIds } })
    for (const path of extraPaths) {
      if (path.startsWith('location.') && objectIds.length) continue
      alternatives.push({ [path]: { $in: strings } })
    }
    const historicalIds = strings.filter((id) => !mongoose.isValidObjectId(id))
    if (historicalPath && historicalIds.length)
      alternatives.push({ [historicalPath]: { $in: historicalIds } })
    if (alternatives.length === 1) Object.assign(filter, alternatives[0])
    else if (alternatives.length > 1) locationClauses.push({ $or: alternatives })
  }
  if (locationClauses.length) filter.$and = locationClauses
  if (
    (target.ageMin !== null && target.ageMin !== undefined) ||
    (target.ageMax !== null && target.ageMax !== undefined)
  ) {
    filter.age = {}
    if (target.ageMin !== null && target.ageMin !== undefined) filter.age.$gte = target.ageMin
    if (target.ageMax !== null && target.ageMax !== undefined) filter.age.$lte = target.ageMax
  }
  if (target.qualifications?.length) filter.qualification = { $in: target.qualifications }
  else if (target.qualification) filter.qualification = target.qualification
  if (target.interests?.length) filter.interests = { $in: target.interests }
  if (target.gender) filter.gender = target.gender
  return filter
}

export async function normalizeYouthTarget(rawTarget = {}, user) {
  if (!rawTarget || typeof rawTarget !== 'object' || Array.isArray(rawTarget)) {
    throw invalidLocation('Target filters must be an object.')
  }
  if (
    rawTarget.location !== undefined &&
    (!rawTarget.location ||
      typeof rawTarget.location !== 'object' ||
      Array.isArray(rawTarget.location))
  ) {
    throw invalidLocation('Target locations must be provided in a location object.')
  }
  const location = rawTarget.location || {}
  const asValues = (value) =>
    value === undefined || value === null || value === ''
      ? []
      : Array.isArray(value)
        ? value
        : [value]
  const uniqueStrings = (values) => [
    ...new Set(values.map((value) => String(value).trim()).filter(Boolean)),
  ]
  const itdaValues = uniqueStrings([
    ...asValues(rawTarget.itdaIds),
    ...asValues(rawTarget.itdaId || rawTarget.itdaCode),
    ...asValues(location.itdaId),
  ])
  const itdaCodes = []
  for (const value of itdaValues) {
    let record = null
    if (mongoose.isValidObjectId(value) || mongoose.connection.readyState === 1) {
      record = await findLocationByIdOrCode(Itda, value, 'code')
    }
    const code = record?.code || (staticItdaCodes.has(value) ? value : '')
    if (!code || (record && !record.isActive))
      throw invalidLocation('The selected ITDA does not exist or is inactive.')
    itdaCodes.push(code)
  }
  if (user.role === 'itda_admin') {
    const assignedItdaCode = user.adminScope?.itdaCode || user.itdaId
    if (itdaCodes.some((code) => code !== assignedItdaCode)) {
      throw invalidLocation('ITDA administrators may target only their assigned ITDA.')
    }
    itdaCodes.splice(0, itdaCodes.length, assignedItdaCode)
  }

  const locationKinds = [
    { type: 'mandal', Model: Mandal, field: 'mandalIds', codeField: 'lgdCode' },
    { type: 'panchayat', Model: Panchayat, field: 'panchayatIds', codeField: 'lgdCode' },
    { type: 'gramPanchayat', Model: GramPanchayat, field: 'gramPanchayatIds', codeField: 'code' },
    { type: 'village', Model: Village, field: 'villageIds', codeField: 'lgdCode' },
  ]
  const selectedIds = {}
  const selectedRecords = {}
  for (const { type, Model, field, codeField } of locationKinds) {
    const singular = `${type}Id`
    const values = uniqueStrings([
      ...asValues(rawTarget[field]),
      ...asValues(rawTarget[singular]),
      ...asValues(location[singular]),
    ])
    selectedRecords[type] = []
    for (const value of values) {
      const staticRecord =
        type === 'mandal'
          ? staticMandalLocations.get(value)
          : type === 'village'
            ? staticVillageLocations.get(value)
            : null
      const record = staticRecord || (await findLocationByIdOrCode(Model, value, codeField))
      if (!record) throw invalidLocation(`The selected ${type} location does not exist.`)
      selectedRecords[type].push(record)
    }
    selectedIds[field] = selectedRecords[type].map((record) => record._id)
  }

  const resolvedItdaCodes = [...itdaCodes]
  const addItdaForLocation = async (itdaId) => {
    const itda = await Itda.findById(itdaId)
    if (!itda || !itda.isActive)
      throw invalidLocation('A selected location has an invalid or inactive ITDA parent.')
    if (resolvedItdaCodes.length && !resolvedItdaCodes.includes(itda.code)) {
      throw invalidLocation('A selected location is outside the notification ITDA.')
    }
    if (!resolvedItdaCodes.includes(itda.code)) resolvedItdaCodes.push(itda.code)
    if (user.role === 'itda_admin' && itda.code !== (user.adminScope?.itdaCode || user.itdaId)) {
      throw invalidLocation('ITDA administrators may target only their assigned ITDA.')
    }
  }
  const selectedMandalIds = selectedIds.mandalIds.map(String)
  const selectedPanchayatIds = selectedIds.panchayatIds.map(String)
  const selectedGramPanchayatIds = selectedIds.gramPanchayatIds.map(String)
  for (const mandal of selectedRecords.mandal) {
    if (mandal.isStatic) {
      if (resolvedItdaCodes.length && !resolvedItdaCodes.includes(mandal.itdaCode)) {
        throw invalidLocation('A selected mandal is outside the notification ITDA.')
      }
      if (!resolvedItdaCodes.includes(mandal.itdaCode)) resolvedItdaCodes.push(mandal.itdaCode)
      if (
        user.role === 'itda_admin' &&
        mandal.itdaCode !== (user.adminScope?.itdaCode || user.itdaId)
      ) {
        throw invalidLocation('ITDA administrators may target only their assigned ITDA.')
      }
      continue
    }
    await addItdaForLocation(mandal.itdaId)
  }
  for (const panchayat of selectedRecords.panchayat) {
    const mandal = await Mandal.findById(panchayat.mandalId)
    if (!mandal || (selectedMandalIds.length && !selectedMandalIds.includes(String(mandal._id)))) {
      throw invalidLocation('A selected panchayat does not belong to a selected mandal.')
    }
    if (String(mandal.itdaId) !== String(panchayat.itdaId)) {
      throw invalidLocation('A selected panchayat has an invalid ITDA parent.')
    }
    await addItdaForLocation(panchayat.itdaId)
  }
  for (const gramPanchayat of selectedRecords.gramPanchayat) {
    const mandal = await Mandal.findById(gramPanchayat.mandalId)
    if (!mandal || (selectedMandalIds.length && !selectedMandalIds.includes(String(mandal._id)))) {
      throw invalidLocation('A selected gram panchayat does not belong to a selected mandal.')
    }
    if (String(mandal.itdaId) !== String(gramPanchayat.itdaId)) {
      throw invalidLocation('A selected gram panchayat has an invalid ITDA parent.')
    }
    await addItdaForLocation(gramPanchayat.itdaId)
  }
  for (const village of selectedRecords.village) {
    if (village.isStatic) {
      if (selectedMandalIds.length && !selectedMandalIds.includes(String(village.mandalId))) {
        throw invalidLocation('A selected village does not belong to a selected mandal.')
      }
      if (selectedPanchayatIds.length)
        throw invalidLocation('2011 Census villages do not have panchayat records.')
      if (resolvedItdaCodes.length && !resolvedItdaCodes.includes(village.itdaCode)) {
        throw invalidLocation('A selected village is outside the notification ITDA.')
      }
      if (!resolvedItdaCodes.includes(village.itdaCode)) resolvedItdaCodes.push(village.itdaCode)
      if (
        user.role === 'itda_admin' &&
        village.itdaCode !== (user.adminScope?.itdaCode || user.itdaId)
      ) {
        throw invalidLocation('ITDA administrators may target only their assigned ITDA.')
      }
      continue
    }
    const parent = village.gramPanchayatId
      ? await GramPanchayat.findById(village.gramPanchayatId)
      : await Panchayat.findById(village.panchayatId)
    const selectedParents = village.gramPanchayatId
      ? selectedGramPanchayatIds
      : selectedPanchayatIds
    if (!parent || (selectedParents.length && !selectedParents.includes(String(parent._id)))) {
      throw invalidLocation('A selected village does not belong to a selected panchayat.')
    }
    if (
      String(parent.mandalId) !== String(village.mandalId) ||
      String(parent.itdaId) !== String(village.itdaId)
    ) {
      throw invalidLocation('A selected village has an invalid parent hierarchy.')
    }
    await addItdaForLocation(village.itdaId)
  }
  if (
    user.role === 'itda_admin' &&
    resolvedItdaCodes.some((code) => code !== (user.adminScope?.itdaCode || user.itdaId))
  ) {
    throw invalidLocation('ITDA administrators may target only their assigned ITDA.')
  }

  const ageMin =
    rawTarget.ageMin === '' || rawTarget.ageMin === undefined || rawTarget.ageMin === null
      ? null
      : Number(rawTarget.ageMin)
  const ageMax =
    rawTarget.ageMax === '' || rawTarget.ageMax === undefined || rawTarget.ageMax === null
      ? null
      : Number(rawTarget.ageMax)
  if (
    (ageMin !== null && (!Number.isInteger(ageMin) || ageMin < 18 || ageMin > 100)) ||
    (ageMax !== null && (!Number.isInteger(ageMax) || ageMax < 18 || ageMax > 100)) ||
    (ageMin !== null && ageMax !== null && ageMin > ageMax)
  ) {
    throw invalidLocation('Provide a valid age range.')
  }
  const interests = rawTarget.interests === undefined ? [] : rawTarget.interests
  if (
    !Array.isArray(interests) ||
    interests.some((value) => typeof value !== 'string' || value.length > 80)
  ) {
    throw invalidLocation('Interests must be a list of valid strings.')
  }
  const qualifications = uniqueStrings([
    ...asValues(rawTarget.qualifications),
    ...asValues(rawTarget.qualification),
  ])
  if (qualifications.some((value) => value.length > 120))
    throw invalidLocation('Qualification filter is too long.')
  const gender = String(rawTarget.gender || '').trim()
  if (gender.length > 30) throw invalidLocation('Gender filter is too long.')
  const target = {
    ageMin,
    ageMax,
    qualification: qualifications.length === 1 ? qualifications[0] : '',
    qualifications,
    interests: [...new Set(interests.map((value) => value.trim()).filter(Boolean))],
    gender,
  }
  if (resolvedItdaCodes.length) {
    target.itdaCodes = [...new Set(resolvedItdaCodes)]
    if (target.itdaCodes.length === 1) target.itdaCode = target.itdaCodes[0]
  }
  for (const { field } of locationKinds) {
    if (selectedIds[field].length) {
      target[field] = selectedIds[field]
      if (selectedIds[field].length === 1) {
        target[field.slice(0, -1)] = selectedIds[field][0]
      }
    }
  }
  return target
}

export function locationPublicRecord(record, type, parents = {}) {
  return {
    id: String(record._id),
    locationId: String(record._id),
    lgdCode: record.lgdCode || null,
    code: record.code || record.lgdCode || null,
    name: record.name,
    ...(record.nameTe ? { nameTe: record.nameTe } : {}),
    type,
    ...parents,
    ...(record.revenueDivision ? { revenueDivision: record.revenueDivision } : {}),
  }
}
