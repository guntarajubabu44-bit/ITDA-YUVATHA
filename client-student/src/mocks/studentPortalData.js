// Sample data for the scheme and student-portal endpoints (server/src/routes/studentPortal.js).
// Shapes match publicScheme, publicProfile and publicApplication on the server.
const day = 86_400_000
const isoFromNow = (days) => new Date(Date.now() + days * day).toISOString()

export const portalItdas = {
  paderu: { id: '64b000000000000000000a01', name: 'Paderu', code: 'PDR' },
  parvathipuram: { id: '64b000000000000000000a02', name: 'Parvathipuram', code: 'PVP' },
  krPuram: { id: '64b000000000000000000a03', name: 'K.R. Puram', code: 'KRP' },
}

export const portalDistricts = [
  { id: '64b000000000000000000d01', name: 'Alluri Sitharama Raju' },
  { id: '64b000000000000000000d02', name: 'Parvathipuram Manyam' },
  { id: '64b000000000000000000d03', name: 'Eluru' },
]

export const portalMandals = [
  {
    id: '64b000000000000000000b01',
    districtId: portalDistricts[0].id,
    name: 'Paderu',
    nameTe: 'పాడేరు',
  },
  {
    id: '64b000000000000000000b02',
    districtId: portalDistricts[0].id,
    name: 'Araku Valley',
    nameTe: 'అరకు లోయ',
  },
  {
    id: '64b000000000000000000b03',
    districtId: portalDistricts[1].id,
    name: 'Seethampeta',
    nameTe: 'సీతంపేట',
  },
  {
    id: '64b000000000000000000b04',
    districtId: portalDistricts[2].id,
    name: 'Buttayagudem',
    nameTe: 'బుట్టాయిగూడెం',
  },
]

export const portalVillages = [
  {
    id: '64b000000000000000000c01',
    mandalId: portalMandals[0].id,
    name: 'Minumuluru',
    nameTe: 'మినుములూరు',
    itda: portalItdas.paderu,
  },
  {
    id: '64b000000000000000000c02',
    mandalId: portalMandals[0].id,
    name: 'Vanugupalli',
    nameTe: 'వనుగుపల్లి',
    itda: portalItdas.paderu,
  },
  {
    id: '64b000000000000000000c03',
    mandalId: portalMandals[1].id,
    name: 'Sunkarametta',
    nameTe: 'సుంకరమెట్ట',
    itda: portalItdas.paderu,
  },
  {
    id: '64b000000000000000000c04',
    mandalId: portalMandals[2].id,
    name: 'Kusimi',
    nameTe: 'కుసిమి',
    itda: portalItdas.parvathipuram,
  },
  {
    id: '64b000000000000000000c05',
    mandalId: portalMandals[3].id,
    name: 'Kotarumamidi',
    nameTe: 'కోటరుమామిడి',
    itda: portalItdas.krPuram,
  },
]

export const portalSchemes = [
  {
    id: '64b000000000000000000e01',
    title: 'Tribal Youth Skill Development Stipend (Sample)',
    description:
      'Monthly stipend while you complete an approved skill training course at a partner centre.',
    department: 'Tribal Welfare Department',
    eligibility: {
      ageRange: { min: 18, max: 30 },
      categories: ['ST'],
      education: ['Intermediate', 'Degree', 'Diploma'],
      districts: [],
      itdas: [],
    },
    requiredDocuments: ['Aadhaar card', 'Caste certificate'],
    startDate: isoFromNow(-30),
    endDate: isoFromNow(6),
    benefits: '₹3,000 a month for up to 6 months',
  },
  {
    id: '64b000000000000000000e02',
    title: 'Paderu ITDA Self-Employment Support (Sample)',
    description: 'Subsidised loan and mentoring to start a small business in your village.',
    department: 'ITDA Paderu',
    eligibility: {
      ageRange: { min: 21, max: 30 },
      categories: ['ST'],
      education: [],
      districts: [{ id: portalDistricts[0].id, name: portalDistricts[0].name }],
      itdas: [{ ...portalItdas.paderu }],
    },
    requiredDocuments: ['Aadhaar card', 'Business plan'],
    startDate: isoFromNow(-10),
    endDate: isoFromNow(20),
    benefits: 'Up to ₹1,00,000 with 60% subsidy',
  },
  {
    id: '64b000000000000000000e03',
    title: 'Higher Education Fee Reimbursement (Sample)',
    description: 'Full tuition fee reimbursement for degree and postgraduate students.',
    department: 'Social Welfare Department',
    eligibility: {
      ageRange: { min: 18, max: 28 },
      categories: ['SC', 'ST'],
      education: ['Degree', 'Postgraduate'],
      districts: [],
      itdas: [],
    },
    requiredDocuments: ['Aadhaar card', 'Fee receipt'],
    startDate: isoFromNow(-60),
    endDate: isoFromNow(45),
    benefits: 'Tuition fee paid directly to your college',
  },
  {
    id: '64b000000000000000000e04',
    title: 'Seethampeta Driving Licence Training (Sample)',
    description: 'Free light-motor-vehicle driving training and licence fees.',
    department: 'ITDA Parvathipuram',
    eligibility: {
      ageRange: { min: 18, max: 30 },
      categories: [],
      education: ['10th class', 'Intermediate'],
      districts: [{ id: portalDistricts[1].id, name: portalDistricts[1].name }],
      itdas: [{ ...portalItdas.parvathipuram }],
    },
    requiredDocuments: ['Aadhaar card'],
    startDate: isoFromNow(-5),
    endDate: isoFromNow(12),
    benefits: 'Free training and licence',
  },
]

export const initialPortalProfile = {
  id: 'demo-youth-001',
  fullName: 'Sita Kumari (Sample)',
  mobile: '+91 90000 00321',
  email: 'sita.demo@example.org',
  dateOfBirth: '2002-05-14',
  gender: 'female',
  category: 'ST',
  education: 'Degree',
  districtId: portalDistricts[0].id,
  districtName: portalDistricts[0].name,
  mandalId: portalMandals[0].id,
  mandalName: portalMandals[0].name,
  villageId: portalVillages[0].id,
  villageName: portalVillages[0].name,
  itdaId: portalItdas.paderu.id,
  itdaName: portalItdas.paderu.name,
  address: 'House 4, Main street, Minumuluru',
  photoAvailable: false,
  profileCompletePercent: 100,
}

export function initialPortalApplications() {
  const scheme = portalSchemes[2]
  return [
    {
      id: '64b000000000000000000f01',
      applicationNo: 'YUV-2026-000117',
      status: 'more_info_needed',
      submittedAt: isoFromNow(-6),
      updatedAt: isoFromNow(-1),
      itdaName: portalItdas.paderu.name,
      scheme: { id: scheme.id, title: scheme.title },
      documents: [
        {
          id: '64b000000000000000000f11',
          type: 'Aadhaar card',
          verifiedStatus: 'verified',
          remark: '',
        },
        {
          id: '64b000000000000000000f12',
          type: 'Fee receipt',
          verifiedStatus: 'rejected',
          remark: 'The receipt is blurred. Upload a clear photo showing the college seal.',
        },
      ],
      timeline: [
        { status: 'submitted', at: isoFromNow(-6), remark: '', by: 'Sita Kumari (Sample)' },
        { status: 'under_itda_review', at: isoFromNow(-5), remark: '', by: 'Paderu ITDA Officer' },
        {
          status: 'more_info_needed',
          at: isoFromNow(-1),
          remark: 'Fee receipt is not readable.',
          by: 'Paderu ITDA Officer',
        },
      ],
      remarks: [],
      requiredDocuments: [...scheme.requiredDocuments],
      canReupload: true,
    },
  ]
}
