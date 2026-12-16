function normalized(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase()
}

function calculateAge(value) {
  if (!value) return null
  const birth = new Date(value)
  if (Number.isNaN(birth.getTime()) || birth > new Date()) return null
  const today = new Date()
  return (
    today.getFullYear() -
    birth.getFullYear() -
    (today < new Date(today.getFullYear(), birth.getMonth(), birth.getDate()) ? 1 : 0)
  )
}

function sameId(first, second) {
  return (
    String(first?.id || first?._id || first || '') ===
    String(second?.id || second?._id || second || '')
  )
}

export function getSchemeEligibility(profile, scheme) {
  const reasons = []
  if (
    !profile ||
    !profile.dateOfBirth ||
    !profile.gender ||
    !profile.category ||
    !profile.education ||
    !profile.districtId ||
    !profile.mandalId ||
    !profile.villageId ||
    !profile.address ||
    !profile.itdaId
  ) {
    return { eligible: false, reasons: [{ key: 'profile' }] }
  }

  const eligibility = scheme.eligibility || {}
  const ageRange = eligibility.ageRange || {}
  const age = calculateAge(profile.dateOfBirth)
  if (
    (ageRange.min != null && (age == null || age < ageRange.min)) ||
    (ageRange.max != null && (age == null || age > ageRange.max))
  ) {
    reasons.push({ key: 'age', min: ageRange.min ?? null, max: ageRange.max ?? null })
  }
  if (eligibility.categories?.length && !eligibility.categories.includes(profile.category)) {
    reasons.push({ key: 'category', allowed: eligibility.categories })
  }
  if (
    eligibility.education?.length &&
    !eligibility.education.some((value) => normalized(value) === normalized(profile.education))
  ) {
    reasons.push({ key: 'education', allowed: eligibility.education })
  }
  if (
    eligibility.districts?.length &&
    !eligibility.districts.some((district) => sameId(district, profile.districtId))
  ) {
    reasons.push({ key: 'district' })
  }
  if (
    eligibility.itdas?.length &&
    !eligibility.itdas.some((itda) => sameId(itda, profile.itdaId))
  ) {
    reasons.push({ key: 'itda' })
  }
  return { eligible: reasons.length === 0, reasons }
}
