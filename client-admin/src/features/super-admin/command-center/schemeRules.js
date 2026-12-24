import { evaluateSchemeEligibility } from '@yuvatha/shared/eligibility'

export const categoryOptions = ['SC', 'ST', 'BC', 'OC']
export const schemeCategoryOptions = [
  'training',
  'scholarship',
  'employment',
  'self_employment',
  'entrepreneurship',
]

export const emptyScheme = {
  title: '',
  department: '',
  category: 'employment',
  schemeType: 'government',
  targetItdaId: '',
  targetMandalId: '',
  description: '',
  benefits: '',
  availableSeats: '',
  selectionCriteria: '',
  contactDetails: '',
  startDate: '',
  endDate: '',
  requiredDocuments: '',
  ageMin: '',
  ageMax: '',
  categories: [],
  education: '',
  districts: [],
  itdas: [],
}

export function splitList(value) {
  return String(value || '')
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function eligibilityFrom(values) {
  const ageRange = {}
  if (values.ageMin !== '') ageRange.min = Number(values.ageMin)
  if (values.ageMax !== '') ageRange.max = Number(values.ageMax)
  return {
    ageRange,
    categories: values.categories,
    education: splitList(values.education),
    districts: values.districts,
    itdas: values.itdas,
  }
}

// The same body SuperAdminSchemesPage sends to POST /super/schemes. New schemes start as drafts
// so publishing (which notifies every student) stays a deliberate second step.
export function schemePayload(values) {
  return {
    title: values.title.trim(),
    department: values.department.trim(),
    category: values.category || 'employment',
    schemeType: values.schemeType || 'government',
    targetItdaId: values.targetItdaId || null,
    targetMandalId: values.targetMandalId || null,
    description: values.description.trim(),
    benefits: values.benefits.trim(),
    availableSeats: values.availableSeats === '' ? null : Number(values.availableSeats),
    selectionCriteria: String(values.selectionCriteria || '').trim(),
    contactDetails: String(values.contactDetails || '').trim(),
    startDate: values.startDate,
    endDate: values.endDate,
    status: 'draft',
    requiredDocuments: splitList(values.requiredDocuments),
    eligibility: eligibilityFrom(values),
  }
}

// Checks the server would also make, shown before submitting so the preview never describes a
// scheme the API will refuse.
export function schemeProblems(values) {
  const problems = []
  if (!schemeCategoryOptions.includes(values.category || 'employment')) problems.push('Choose a scheme category.')
  if (!['government', 'itda'].includes(values.schemeType || 'government')) problems.push('Choose a scheme type.')
  if (values.schemeType === 'itda' && !values.targetItdaId) problems.push('Choose a target ITDA for an ITDA scheme.')
  if (values.targetMandalId && !values.targetItdaId) problems.push('Choose a target ITDA before a target mandal.')
  for (const [key, label] of [
    ['title', 'a title'],
    ['department', 'a department'],
    ['description', 'a description'],
    ['benefits', 'the benefits'],
    ['startDate', 'a start date'],
    ['endDate', 'an end date'],
  ]) {
    if (!String(values[key] || '').trim()) problems.push(`Add ${label}.`)
  }
  for (const [key, label] of [
    ['ageMin', 'Minimum age'],
    ['ageMax', 'Maximum age'],
  ]) {
    if (values[key] === '') continue
    const age = Number(values[key])
    if (!Number.isInteger(age) || age < 0 || age > 120)
      problems.push(`${label} must be a whole number from 0 to 120.`)
  }
  if (
    values.ageMin !== '' &&
    values.ageMax !== '' &&
    Number(values.ageMax) < Number(values.ageMin)
  ) {
    problems.push('Maximum age must be at least the minimum age.')
  }
  if (values.startDate && values.endDate && values.endDate < values.startDate) {
    problems.push('The end date must be on or after the start date.')
  }
  if (values.availableSeats !== '' && (!Number.isInteger(Number(values.availableSeats)) || Number(values.availableSeats) < 0)) {
    problems.push('Available seats must be a whole number of zero or more.')
  }
  return problems
}

function listText(values) {
  if (values.length <= 1) return values.join('')
  return `${values.slice(0, -1).join(', ')} or ${values[values.length - 1]}`
}

// Plain-language summary of who qualifies.
export function ruleSummary(values, names = {}) {
  const rules = eligibilityFrom(values)
  const lines = []
  const { min, max } = rules.ageRange
  if (min !== undefined && max !== undefined) lines.push(`Aged ${min} to ${max}`)
  else if (min !== undefined) lines.push(`Aged ${min} or older`)
  else if (max !== undefined) lines.push(`Aged ${max} or younger`)
  if (rules.categories.length) lines.push(`Category ${listText(rules.categories)}`)
  if (rules.education.length) lines.push(`Education: ${listText(rules.education)}`)
  if (rules.districts.length)
    lines.push(
      `Living in ${listText(rules.districts.map((id) => names.districts?.[id] || id))} district`,
    )
  if (rules.itdas.length)
    lines.push(`Under ${listText(rules.itdas.map((id) => names.itdas?.[id] || id))} ITDA`)
  return lines
}

export function previewEligibility(values, applicant) {
  return evaluateSchemeEligibility(
    {
      age: applicant.age === '' ? null : Number(applicant.age),
      category: applicant.category,
      education: applicant.education,
      districtId: applicant.districtId,
      itdaId: applicant.itdaId,
    },
    { eligibility: eligibilityFrom(values) },
  )
}
