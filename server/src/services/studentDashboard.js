function normalized(value) {
  return String(value || '').trim().toLocaleLowerCase()
}

function referenceId(value) {
  return String(value?._id || value || '')
}

function matchesReference(values, candidate) {
  if (!values?.length) return true
  if (!candidate) return false
  const candidateId = referenceId(candidate)
  const candidateName = normalized(candidate?.name || candidate)
  return values.some((value) => {
    const valueCode = normalized(value?.code)
    return referenceId(value) === candidateId
      || normalized(value?.name || value) === candidateName
      || (valueCode && valueCode === candidateName)
  })
}

function calculateAge(value) {
  if (!value) return null
  const birthDate = new Date(value)
  if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return null
  const today = new Date()
  return today.getFullYear() - birthDate.getFullYear()
    - (today < new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate()) ? 1 : 0)
}

export function calculateStudentProfileCompleteness(user, profile) {
  const fields = [
    user.fullName,
    user.mobile,
    profile?.dob || user.dateOfBirth,
    profile?.gender || user.gender,
    profile?.category,
    profile?.education || user.qualification,
    profile?.district || user.district,
    profile?.mandal || user.mandal,
    profile?.village || user.village,
    profile?.itdaId || user.itdaId,
  ]
  return Math.round((fields.filter(Boolean).length / fields.length) * 100)
}

export function summarizeStudentApplications(applications) {
  const summary = {
    total: applications.length,
    applied: 0,
    under_review: 0,
    shortlisted: 0,
    selected: 0,
    rejected: 0,
  }
  for (const { status } of applications) {
    if (status === 'submitted') summary.applied += 1
    else if (['under_itda_review', 'itda_verified', 'more_info_needed'].includes(status)) summary.under_review += 1
    else if (status === 'state_approved') summary.selected += 1
    else if (['itda_rejected', 'state_rejected'].includes(status)) summary.rejected += 1
  }
  return summary
}

export function isSchemeEligibleForStudent(scheme, user, profile) {
  const eligibility = scheme.eligibility || {}
  const ageRange = eligibility.ageRange || {}
  const age = calculateAge(profile?.dob || user.dateOfBirth) ?? user.age ?? null
  if ((ageRange.min != null && (age == null || age < ageRange.min))
    || (ageRange.max != null && (age == null || age > ageRange.max))) return false

  const category = profile?.category
  if (eligibility.categories?.length && (!category || !eligibility.categories.includes(category))) return false

  const education = profile?.education || user.qualification
  if (eligibility.education?.length && !eligibility.education.some((value) => normalized(value) === normalized(education))) return false

  const district = profile?.district || user.district
  if (!matchesReference(eligibility.districts, district)) return false

  const itda = profile?.itdaId || user.itdaId
  if (!matchesReference(eligibility.itdas, itda)) return false

  return true
}
