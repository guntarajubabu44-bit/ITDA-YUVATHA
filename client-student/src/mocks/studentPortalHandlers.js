// Mock handlers for server/src/routes/studentPortal.js. Paths, status codes, response shapes and
// error messages follow the real routes.
import { http, HttpResponse } from 'msw'
import { answersFromProfile, evaluateSchemeEligibility } from '@yuvatha/shared/eligibility'
import {
  initialPortalApplications,
  initialPortalProfile,
  portalDistricts,
  portalMandals,
  portalSchemes,
  portalVillages,
} from './studentPortalData'

const documentTypes = ['application/pdf', 'image/jpeg']
const photoTypes = ['image/jpeg', 'image/png']
const maxFileSize = 2 * 1024 * 1024
const categories = ['SC', 'ST', 'BC', 'OC']
const genders = ['female', 'male', 'other', 'prefer_not_to_say']

let profile = { ...initialPortalProfile }
let photo = null
let applications = initialPortalApplications()
let applicationCounter = 117

export function resetStudentPortalMocks() {
  profile = { ...initialPortalProfile }
  photo = null
  applications = initialPortalApplications()
  applicationCounter = 117
}

const error = (status, message) => HttpResponse.json({ message }, { status })
const now = () => new Date().toISOString()

function activeSchemes() {
  const time = Date.now()
  return portalSchemes.filter(
    (scheme) => new Date(scheme.startDate) <= time && new Date(scheme.endDate) >= time,
  )
}

function ageOf(dateOfBirth) {
  return answersFromProfile({ dateOfBirth }).age
}

function profileComplete(value) {
  return [
    'dateOfBirth',
    'gender',
    'category',
    'education',
    'districtId',
    'mandalId',
    'villageId',
    'address',
    'itdaId',
  ].every((field) => Boolean(value[field]))
}

// Returns an error response, or null when every file is acceptable. Multer rejects oversized
// files with 413 "File too large" and the type filter with 400.
function checkFiles(files, allowedTypes, label) {
  for (const file of files) {
    if (file.size > maxFileSize) return error(413, 'File too large')
    if (!allowedTypes.includes(file.type)) return error(400, label)
  }
  return null
}

function parseTypes(value, count) {
  let types
  try {
    types = JSON.parse(value || '[]')
  } catch {
    return { message: 'Document names are invalid.' }
  }
  if (!Array.isArray(types) || types.length !== count || types.some((type) => !String(type).trim()))
    return { message: 'Select one document name for each uploaded file.' }
  if (new Set(types).size !== types.length)
    return { message: 'Upload each document type only once per submission.' }
  return { types }
}

export const studentPortalHandlers = [
  http.get('*/api/schemes', ({ request }) => {
    const url = new URL(request.url)
    const query = (url.searchParams.get('q') || url.searchParams.get('search') || '')
      .trim()
      .toLocaleLowerCase()
    const category = url.searchParams.get('category')
    if (category && !categories.includes(category))
      return error(400, 'The category filter is invalid.')
    const items = activeSchemes()
      .filter((scheme) => !category || scheme.eligibility.categories.includes(category))
      .filter(
        (scheme) =>
          !query ||
          `${scheme.title} ${scheme.description} ${scheme.department}`
            .toLocaleLowerCase()
            .includes(query),
      )
    return HttpResponse.json({ items })
  }),
  http.get('*/api/schemes/:id', ({ params }) => {
    const scheme = activeSchemes().find((item) => item.id === params.id)
    if (!scheme) return error(404, 'Scheme not found.')
    return HttpResponse.json({ scheme: { ...scheme, eligibilityResult: null } })
  }),
  http.get('*/api/student/locations/districts', () =>
    HttpResponse.json({ items: portalDistricts.map(({ id, name }) => ({ id, name })) }),
  ),
  http.get('*/api/student/locations/districts/:districtId/mandals', ({ params }) => {
    if (!portalDistricts.some((district) => district.id === params.districtId))
      return error(404, 'District not found.')
    return HttpResponse.json({
      items: portalMandals
        .filter((mandal) => mandal.districtId === params.districtId)
        .map(({ id, name, nameTe }) => ({ id, name, nameTe })),
    })
  }),
  http.get('*/api/student/locations/mandals/:mandalId/villages', ({ params }) => {
    if (!portalMandals.some((mandal) => mandal.id === params.mandalId))
      return error(404, 'Mandal not found.')
    return HttpResponse.json({
      items: portalVillages
        .filter((village) => village.mandalId === params.mandalId)
        .map(({ id, name, nameTe }) => ({ id, name, nameTe })),
    })
  }),
  http.get('*/api/student/profile', () => HttpResponse.json({ profile })),
  http.patch('*/api/student/profile', async ({ request }) => {
    const form = await request.formData()
    let input
    try {
      input = JSON.parse(form.get('profile') || '')
    } catch {
      return error(400, 'Profile information is invalid.')
    }
    const upload = form.get('photo')
    if (upload && typeof upload !== 'string') {
      const problem = checkFiles([upload], photoTypes, 'Choose a JPG or PNG photo.')
      if (problem) return problem
    }
    if (!String(input.fullName || '').trim())
      return error(400, 'Full name is required and must be at most 120 characters.')
    const age = ageOf(input.dateOfBirth)
    if (age === null || age < 18 || age > 30)
      return error(400, 'The profile must be for a youth aged 18–30.')
    if (!genders.includes(input.gender)) return error(400, 'Choose a valid gender.')
    if (!categories.includes(input.category)) return error(400, 'Choose a valid category.')
    if (!String(input.education || '').trim())
      return error(400, 'Education is required and must be at most 120 characters.')
    if (!String(input.address || '').trim())
      return error(400, 'Address is required and must be at most 500 characters.')
    const district = portalDistricts.find((item) => item.id === input.districtId)
    const mandal = portalMandals.find(
      (item) => item.id === input.mandalId && item.districtId === input.districtId,
    )
    const village = portalVillages.find(
      (item) => item.id === input.villageId && item.mandalId === input.mandalId,
    )
    if (!district || !mandal || !village)
      return error(400, 'Choose a matching district, mandal, and village.')
    if (upload && typeof upload !== 'string') photo = upload
    profile = {
      ...profile,
      fullName: input.fullName.trim(),
      email: String(input.email || '').trim(),
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      category: input.category,
      education: input.education.trim(),
      districtId: district.id,
      districtName: district.name,
      mandalId: mandal.id,
      mandalName: mandal.name,
      villageId: village.id,
      villageName: village.name,
      itdaId: village.itda.id,
      itdaName: village.itda.name,
      address: input.address.trim(),
      photoAvailable: Boolean(photo),
      profileCompletePercent: 100,
    }
    return HttpResponse.json({ profile })
  }),
  http.get('*/api/student/profile/photo', () => {
    if (!photo) return error(404, 'Profile photo not found.')
    return new HttpResponse(photo, { headers: { 'Content-Type': photo.type } })
  }),
  http.get('*/api/student/applications', () => HttpResponse.json({ items: applications })),
  http.get('*/api/student/applications/:id', ({ params }) => {
    const application = applications.find((item) => item.id === params.id)
    if (!application) return error(404, 'Application not found.')
    return HttpResponse.json({ application })
  }),
  http.post('*/api/student/schemes/:schemeId/applications', async ({ params, request }) => {
    const scheme = activeSchemes().find((item) => item.id === params.schemeId)
    if (!scheme) return error(404, 'Scheme not found or applications are closed.')
    if (!profileComplete(profile))
      return error(400, 'Complete your profile before applying to a scheme.')
    if (!evaluateSchemeEligibility(answersFromProfile(profile), scheme).eligible)
      return error(403, 'Your profile does not meet this scheme eligibility.')
    if (applications.some((item) => item.scheme?.id === scheme.id && item.status !== 'withdrawn'))
      return error(409, 'You have already applied to this scheme.')
    const form = await request.formData()
    const files = form.getAll('documents').filter((file) => typeof file !== 'string')
    const parsed = parseTypes(form.get('documentTypes'), files.length)
    if (parsed.message) return error(400, parsed.message)
    if (parsed.types.some((type) => !scheme.requiredDocuments.includes(type)))
      return error(400, 'Upload only the documents required for this scheme.')
    if (scheme.requiredDocuments.some((type) => !parsed.types.includes(type)))
      return error(400, 'Upload every required document before submitting.')
    const problem = checkFiles(files, documentTypes, 'Only PDF and JPG documents are accepted.')
    if (problem) return problem
    applicationCounter += 1
    const id = `64b0000000000000000${String(applicationCounter).padStart(5, '0')}`
    const application = {
      id,
      applicationNo: `YUV-${new Date().getFullYear()}-${String(applicationCounter).padStart(6, '0')}`,
      status: 'submitted',
      submittedAt: now(),
      updatedAt: now(),
      itdaName: profile.itdaName,
      scheme: { id: scheme.id, title: scheme.title },
      documents: parsed.types.map((type, index) => ({
        id: `${id}-d${index}`,
        type,
        verifiedStatus: 'pending',
        remark: '',
      })),
      timeline: [{ status: 'submitted', at: now(), remark: '', by: profile.fullName }],
      remarks: [],
      requiredDocuments: [...scheme.requiredDocuments],
      canReupload: false,
    }
    applications = [application, ...applications]
    return HttpResponse.json(
      {
        application: {
          id: application.id,
          applicationNo: application.applicationNo,
          status: application.status,
        },
      },
      { status: 201 },
    )
  }),
  http.post('*/api/student/applications/:id/documents', async ({ params, request }) => {
    const application = applications.find(
      (item) => item.id === params.id && item.status === 'more_info_needed',
    )
    if (!application) return error(404, 'Application is not awaiting more information.')
    const form = await request.formData()
    const files = form.getAll('documents').filter((file) => typeof file !== 'string')
    if (!files.length) return error(400, 'Choose at least one replacement document.')
    const parsed = parseTypes(form.get('documentTypes'), files.length)
    if (parsed.message) return error(400, parsed.message)
    if (parsed.types.some((type) => !application.requiredDocuments.includes(type)))
      return error(400, 'Upload only the documents required for this scheme.')
    const problem = checkFiles(files, documentTypes, 'Only PDF and JPG documents are accepted.')
    if (problem) return problem
    application.documents = application.documents.map((document) =>
      parsed.types.includes(document.type)
        ? { ...document, verifiedStatus: 'pending', remark: '' }
        : document,
    )
    application.status = 'submitted'
    application.canReupload = false
    application.updatedAt = now()
    application.timeline = [
      ...application.timeline,
      {
        status: 'submitted',
        at: now(),
        remark: 'Updated documents submitted after a request for more information.',
        by: profile.fullName,
      },
    ]
    return HttpResponse.json({
      application: {
        id: application.id,
        applicationNo: application.applicationNo,
        status: application.status,
      },
    })
  }),
]
