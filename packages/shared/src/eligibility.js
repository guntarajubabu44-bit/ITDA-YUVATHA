// Scheme eligibility rules shared by the client and (in future) the server.
// They mirror getSchemeEligibility in server/src/routes/studentPortal.js: age range,
// category, education, district and ITDA. Each rule is reported separately so a UI can
// show a match percentage and exactly what is missing.

export const eligibilityCriteria = ['age', 'category', 'education', 'district', 'itda', 'mandal']

function normalized(value) {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase()
}

function idOf(value) {
  return String(value?.id ?? value?._id ?? value ?? '')
}

export function ageOn(dateOfBirth, today = new Date()) {
  if (!dateOfBirth) return null
  const birth = new Date(dateOfBirth)
  if (Number.isNaN(birth.getTime()) || birth > today) return null
  return (
    today.getFullYear() -
    birth.getFullYear() -
    (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0)
  )
}

function hasValue(value) {
  return value !== undefined && value !== null && value !== ''
}

/**
 * Evaluate one scheme against a set of answers.
 * @param {{ age?: number|null, category?: string, education?: string, districtId?: string, itdaId?: string }} answers
 *   Leave a field empty when the person does not know it: the rule is then reported as "unknown".
 * @param {{ eligibility?: object }} scheme a scheme as returned by GET /api/schemes
 */
export function evaluateSchemeEligibility(answers = {}, scheme = {}) {
  const rules = scheme.eligibility || {}
  const ageRange = rules.ageRange || {}
  const results = []

  if (ageRange.min != null || ageRange.max != null) {
    const age = hasValue(answers.age) ? Number(answers.age) : null
    const met =
      age === null || Number.isNaN(age)
        ? null
        : (ageRange.min == null || age >= ageRange.min) &&
          (ageRange.max == null || age <= ageRange.max)
    results.push({ key: 'age', met, min: ageRange.min ?? null, max: ageRange.max ?? null })
  }

  if (rules.categories?.length) {
    results.push({
      key: 'category',
      met: hasValue(answers.category) ? rules.categories.includes(answers.category) : null,
      allowed: [...rules.categories],
    })
  }

  if (rules.education?.length) {
    results.push({
      key: 'education',
      met: hasValue(answers.education)
        ? rules.education.some((value) => normalized(value) === normalized(answers.education))
        : null,
      allowed: [...rules.education],
    })
  }

  if (rules.districts?.length) {
    results.push({
      key: 'district',
      met: hasValue(answers.districtId)
        ? rules.districts.some((district) => idOf(district) === String(answers.districtId))
        : null,
      allowed: rules.districts.map((district) => district?.name || idOf(district)),
    })
  }

  if (rules.itdas?.length) {
    results.push({
      key: 'itda',
      met: hasValue(answers.itdaId)
        ? rules.itdas.some((itda) => idOf(itda) === String(answers.itdaId))
        : null,
      allowed: rules.itdas.map((itda) => itda?.name || idOf(itda)),
    })
  }

  const targetItdaId = idOf(scheme.targetItda || scheme.targetItdaId)
  if (targetItdaId && !rules.itdas?.some((itda) => idOf(itda) === targetItdaId)) {
    results.push({
      key: 'itda',
      met: hasValue(answers.itdaId) ? targetItdaId === String(answers.itdaId) : null,
      allowed: [scheme.targetItda?.name || targetItdaId],
    })
  }
  const targetMandalId = idOf(scheme.targetMandal || scheme.targetMandalId)
  if (targetMandalId) {
    results.push({
      key: 'mandal',
      met: hasValue(answers.mandalId) ? targetMandalId === String(answers.mandalId) : null,
      allowed: [scheme.targetMandal?.name || targetMandalId],
    })
  }

  const metCount = results.filter((result) => result.met === true).length
  const matchPercent = results.length ? Math.round((metCount / results.length) * 100) : 100
  return {
    eligible: results.every((result) => result.met === true),
    matchPercent,
    criteria: results,
    missing: results.filter((result) => result.met !== true),
  }
}

/**
 * Turn a student profile (GET /api/student/profile) into answers for evaluateSchemeEligibility.
 */
export function answersFromProfile(profile, today = new Date()) {
  if (!profile) return {}
  return {
    age: ageOn(profile.dateOfBirth, today),
    category: profile.category || '',
    education: profile.education || '',
    districtId: profile.districtId || '',
    itdaId: profile.itdaId || '',
    mandalId: profile.mandalId || '',
  }
}

/**
 * Rank schemes for a set of answers: eligible first, then by match percentage, then by
 * closing date.
 */
export function rankSchemes(answers, schemes = []) {
  return schemes
    .map((scheme) => ({ scheme, result: evaluateSchemeEligibility(answers, scheme) }))
    .sort(
      (first, second) =>
        Number(second.result.eligible) - Number(first.result.eligible) ||
        second.result.matchPercent - first.result.matchPercent ||
        new Date(first.scheme.endDate || 0) - new Date(second.scheme.endDate || 0),
    )
}
