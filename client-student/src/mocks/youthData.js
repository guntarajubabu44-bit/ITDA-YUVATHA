const daysFromNow = (days) => new Date(Date.now() + days * 86_400_000).toISOString()

export const initialDemoYouthProfile = {
  id: 'demo-youth-001',
  fullName: 'Sita Kumari (Sample)',
  dateOfBirth: '2002-05-14',
  age: 24,
  gender: 'female',
  mobile: '+91 90000 00321',
  email: 'sita.demo@example.org',
  district: 'Alluri Sitharama Raju',
  itdaId: 'paderu',
  itdaSlug: 'paderu',
  mandalId: 'paderu-sample-mandal',
  mandal: 'Sample mandal 1',
  village: 'Sample village',
  qualification: 'degree',
  specialization: 'Computer Science',
  skills: ['Python', 'Communication'],
  experience: 'Fresher',
  interests: ['group1', 'skill-development', 'jobs'],
  notificationPreferences: {
    dashboard: true,
    sms: false,
    whatsapp: false,
    email: true,
    push: false,
  },
  maskedIdentity: {
    aadhaar: 'XXXX-XXXX-4321',
    certificate: 'ST certificate ending 8712',
  },
  isDemo: true,
}

export const initialDemoApplications = [
  {
    id: 'YAP-2026-001',
    opportunityId: 'digital-literacy-training',
    status: 'under_review',
    submittedAt: daysFromNow(-9),
    documentsReceived: 1,
    timeline: [
      { status: 'applied', date: daysFromNow(-9) },
      { status: 'under_review', date: daysFromNow(-5) },
    ],
  },
  {
    id: 'YAP-2026-002',
    opportunityId: 'organic-farming-training',
    status: 'shortlisted',
    submittedAt: daysFromNow(-18),
    documentsReceived: 0,
    timeline: [
      { status: 'applied', date: daysFromNow(-18) },
      { status: 'under_review', date: daysFromNow(-14) },
      { status: 'shortlisted', date: daysFromNow(-7) },
    ],
  },
  {
    id: 'YAP-2026-003',
    opportunityId: 'tailoring-embroidery-training',
    status: 'applied',
    submittedAt: daysFromNow(-4),
    documentsReceived: 2,
    timeline: [
      { status: 'applied', date: daysFromNow(-4) },
    ],
  },
  {
    id: 'YAP-2026-004',
    opportunityId: 'driving-training',
    status: 'selected',
    submittedAt: daysFromNow(-25),
    documentsReceived: 3,
    timeline: [
      { status: 'applied', date: daysFromNow(-25) },
      { status: 'under_review', date: daysFromNow(-20) },
      { status: 'shortlisted', date: daysFromNow(-12) },
      { status: 'selected', date: daysFromNow(-3) },
    ],
  },
  {
    id: 'YAP-2026-005',
    opportunityId: 'hospitality-training',
    status: 'rejected',
    submittedAt: daysFromNow(-32),
    documentsReceived: 1,
    timeline: [
      { status: 'applied', date: daysFromNow(-32) },
      { status: 'under_review', date: daysFromNow(-28) },
      { status: 'rejected', date: daysFromNow(-10) },
    ],
  },
]

export const initialDemoSavedOpportunityIds = ['banking-exam-prep', 'youth-job-fair']
