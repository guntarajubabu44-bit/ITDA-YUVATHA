import { config } from '../config/env.js'
import { calculateAge } from '../utils/auth.js'

export function calculateCertificateEligibility(user, certificates, now = new Date()) {
  const age = calculateAge(user.dateOfBirth, now)
  const requiredTypes = config.eligibilityRequiredCertificateTypes
  let status = 'verification_required'
  const missingTypes = []

  if (age !== null) {
    if (age < config.eligibilityMinAge || age > config.eligibilityMaxAge) {
      status = 'not_eligible'
    } else {
      const relevant = requiredTypes.map((type) => {
        const record = certificates
          .filter((certificate) => certificate.type === type)
          .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))[0]
        const expiresTodayOrLater = record?.expiresAt
          ? new Date(record.expiresAt).toISOString().slice(0, 10) >= now.toISOString().slice(0, 10)
          : true
        if (!record || !expiresTodayOrLater) {
          missingTypes.push(type)
          return 'missing'
        }
        return record.verificationStatus
      })
      if (relevant.includes('rejected')) status = 'certificate_rejected'
      else if (relevant.includes('pending')) status = 'pending_verification'
      else if (missingTypes.length) status = 'certificate_required'
      else status = 'eligible'
    }
  }

  return {
    age,
    minimumAge: config.eligibilityMinAge,
    maximumAge: config.eligibilityMaxAge,
    requiredCertificateTypes: requiredTypes,
    missingCertificateTypes: missingTypes,
    status,
  }
}
