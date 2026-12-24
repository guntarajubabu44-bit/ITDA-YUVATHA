import { mockItdas, mockOpportunities } from './data'

const qualifications = ['intermediate', 'diploma', 'degree', 'postgraduate']
const genders = ['female', 'male', 'preferNotToSay']
// The same application statuses the server workflow uses.
const statuses = ['submitted', 'under_itda_review', 'itda_verified', 'more_info_needed', 'state_approved', 'itda_rejected']

export const demoAdminYouth = Array.from({ length: 40 }, (_, index) => {
  const itda = mockItdas[index % mockItdas.length]
  const mandal = itda.mandals[index % itda.mandals.length]
  const age = 18 + ((index * 7) % 13)
  return {
    id: `sample-youth-${String(index + 1).padStart(3, '0')}`,
    fullName: `Sample Youth ${String(index + 1).padStart(2, '0')}`,
    age,
    gender: genders[index % genders.length],
    qualification: qualifications[index % qualifications.length],
    itdaId: itda.id,
    itdaName: itda.name,
    mandalId: mandal.id,
    mandalName: mandal.name,
    mobile: null,
    email: `youth${index + 1}@example.org`,
    interests: index % 2 ? ['jobs', 'skill-development'] : ['group1', 'upsc-appsc'],
    profileCompleteness: 55 + ((index * 11) % 46),
    createdAt: new Date(Date.now() - index * 86_400_000).toISOString(),
    isDemo: true,
  }
})

export const demoAdminApplications = Array.from({ length: 32 }, (_, index) => {
  const youth = demoAdminYouth[(index * 3) % demoAdminYouth.length]
  const opportunity = mockOpportunities[index % mockOpportunities.length]
  return {
    id: `APP-2026-${String(index + 1).padStart(3, '0')}`,
    youthId: youth.id,
    youthName: youth.fullName,
    itdaId: youth.itdaId,
    itdaName: youth.itdaName,
    districtName: mockItdas.find((item) => item.id === youth.itdaId)?.district || '',
    mandalName: youth.mandalName,
    opportunityId: opportunity.id,
    opportunityTitle: opportunity.title,
    status: statuses[index % statuses.length],
    submittedAt: new Date(Date.now() - (index + 2) * 86_400_000).toISOString(),
    remarks: '',
    isDemo: true,
  }
})

export const demoAdminUsers = mockItdas.map((itda, index) => ({
  id: `sample-admin-${itda.id}`,
  name: `Sample ITDA Officer ${index + 1}`,
  email: `officer${index + 1}@example.org`,
  role: 'itda_admin',
  itdaId: itda.id,
  itdaName: itda.name,
  active: index !== 2,
  isDemo: true,
}))

export const demoAuditLogs = Array.from({ length: 24 }, (_, index) => {
  const itda = mockItdas[index % mockItdas.length]
  return {
    id: `audit-${index + 1}`,
    action: ['opportunity.created', 'application.status_changed', 'youth.exported', 'admin.updated'][index % 4],
    actor: index % 4 === 3 ? 'State Administrator' : `Sample ITDA Officer ${(index % mockItdas.length) + 1}`,
    itdaId: itda.id,
    itdaName: itda.name,
    target: index % 2 ? 'APP-2026-014' : 'sample-youth-008',
    createdAt: new Date(Date.now() - index * 3_600_000).toISOString(),
    isDemo: true,
  }
})
