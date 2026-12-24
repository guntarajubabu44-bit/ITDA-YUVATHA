const qualificationRank = {
  any: 0,
  '10th': 1,
  intermediate: 2,
  diploma: 3,
  degree: 4,
  postgraduate: 5,
}

export function getEligibility(profile, opportunity) {
  const reasons = []
  const age = Number(profile.age)
  const minAge = Number(opportunity.ageMin ?? 18)
  const maxAge = Number(opportunity.ageMax ?? 30)

  if (!Number.isFinite(age) || age < minAge || age > maxAge) {
    reasons.push({ key: 'age', min: minAge, max: maxAge })
  }

  const requiredQualification = String(opportunity.qualification || 'any').trim().toLowerCase()
  const studentQualification = String(profile.qualification || '').trim().toLowerCase()
  const requiredRank = qualificationRank[requiredQualification]
  const studentRank = qualificationRank[studentQualification]
  if (
    requiredQualification !== 'any'
    && ((requiredRank !== undefined && studentRank !== undefined && studentRank < requiredRank)
      || (requiredRank === undefined && studentQualification !== requiredQualification))
  ) {
    reasons.push({ key: 'qualification', required: requiredQualification })
  }

  if (opportunity.itdaId && profile.itdaId && opportunity.itdaId !== profile.itdaId) {
    reasons.push({ key: 'itda', itdaId: opportunity.itdaId })
  }

  if (opportunity.status === 'closed') reasons.push({ key: 'closed' })

  return { eligible: reasons.length === 0, reasons }
}

export function rankOpportunities(profile, opportunities) {
  return opportunities
    .filter((opportunity) => opportunity.status !== 'closed')
    .map((opportunity) => {
      const eligibility = getEligibility(profile, opportunity)
      const interestMatch = (profile.interests || []).includes(opportunity.category)
      const itdaMatch = profile.itdaId === opportunity.itdaId
      const score = (eligibility.eligible ? 50 : 0) + (itdaMatch ? 25 : 0) + (interestMatch ? 25 : 0)
      return { opportunity, eligibility, score }
    })
    .sort((first, second) => second.score - first.score)
}
