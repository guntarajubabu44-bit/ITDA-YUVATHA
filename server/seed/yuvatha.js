import 'dotenv/config'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import Application from '../src/models/Application.js'
import District from '../src/models/District.js'
import Itda from '../src/models/Itda.js'
import Mandal from '../src/models/Mandal.js'
import Scheme from '../src/models/Scheme.js'
import State from '../src/models/State.js'
import StudentProfile from '../src/models/StudentProfile.js'
import User from '../src/models/User.js'
import Village from '../src/models/Village.js'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function requireSeedPassword(name) {
  const password = process.env[name]
  if (!password || password.length < 12) {
    throw new Error(`${name} must be set to a password with at least 12 characters.`)
  }
  return password
}

async function upsert(Model, filter, values) {
  return Model.findOneAndUpdate(
    filter,
    { $set: values },
    { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
  )
}

export async function seedYuvatha() {
  const adminPassword = requireSeedPassword('SEED_ADMIN_PASSWORD')
  const studentPassword = requireSeedPassword('SEED_STUDENT_PASSWORD')
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
  if (!mongoUri) throw new Error('Set MONGO_URI in server/.env before running the demo seed.')

  await mongoose.connect(mongoUri)

  try {
    const [adminPasswordHash, studentPasswordHash] = await Promise.all([
      bcrypt.hash(adminPassword, 12),
      bcrypt.hash(studentPassword, 12),
    ])

    const state = await upsert(State, { code: 'AP' }, { code: 'AP', name: 'Andhra Pradesh' })
    const districts = await Promise.all([
      upsert(
        District,
        { stateId: state._id, code: 'ASR' },
        { stateId: state._id, code: 'ASR', name: 'Alluri Sitharama Raju' },
      ),
      upsert(
        District,
        { stateId: state._id, code: 'NEL' },
        { stateId: state._id, code: 'NEL', name: 'Sri Potti Sriramulu Nellore' },
      ),
    ])
    const districtByCode = new Map(districts.map((district) => [district.code, district]))

    const itdas = await Promise.all([
      upsert(
        Itda,
        { code: 'paderu' },
        {
          code: 'paderu',
          name: 'Paderu',
          hq: 'Paderu',
          hqTown: 'Paderu',
          headquarters: 'Paderu',
          district: districtByCode.get('ASR').name,
          districtCode: 'ASR',
          districtId: districtByCode.get('ASR')._id,
          state: state.name,
          stateId: state._id,
          isActive: true,
        },
      ),
      upsert(
        Itda,
        { code: 'nellore' },
        {
          code: 'nellore',
          name: 'Nellore',
          hq: 'Nellore',
          hqTown: 'Nellore',
          headquarters: 'Nellore',
          district: districtByCode.get('NEL').name,
          districtCode: 'NEL',
          districtId: districtByCode.get('NEL')._id,
          state: state.name,
          stateId: state._id,
          isActive: true,
        },
      ),
    ])
    const itdaByCode = new Map(itdas.map((itda) => [itda.code, itda]))

    const adminSpecs = [
      {
        name: 'Yuvatha Super Admin',
        email: 'superadmin@yuvatha.example',
        mobile: '+919999990001',
        role: 'super_admin',
      },
      {
        name: 'Yuvatha State Admin',
        email: 'stateadmin@yuvatha.example',
        mobile: '+919999990002',
        role: 'state_admin',
        assignedState: state._id,
      },
      {
        name: 'Paderu ITDA Admin',
        email: 'paderu.admin@yuvatha.example',
        mobile: '+919999990003',
        role: 'itda_admin',
        assignedState: state._id,
        assignedItda: itdaByCode.get('paderu')._id,
        itdaId: 'paderu',
        itdaName: 'Paderu',
      },
      {
        name: 'Nellore ITDA Admin',
        email: 'nellore.admin@yuvatha.example',
        mobile: '+919999990004',
        role: 'itda_admin',
        assignedState: state._id,
        assignedItda: itdaByCode.get('nellore')._id,
        itdaId: 'nellore',
        itdaName: 'Nellore',
      },
    ]

    const admins = await Promise.all(
      adminSpecs.map(({ name, email, mobile, role, ...assignments }) =>
        upsert(
          User,
          { email },
          {
            name,
            fullName: name,
            email,
            mobile,
            passwordHash: adminPasswordHash,
            role,
            status: 'active',
            isActive: true,
            isVerified: true,
            ...assignments,
          },
        ),
      ),
    )
    const stateAdmin = admins.find((admin) => admin.role === 'state_admin')

    const locationSpecs = [
      {
        itda: itdaByCode.get('paderu'),
        district: districtByCode.get('ASR'),
        mandalCode: 'SEED-PADERU-001',
        mandalName: 'Paderu Sample Mandal',
        villageCode: 'SEED-PADERU-V001',
        villageName: 'Paderu Sample Village',
      },
      {
        itda: itdaByCode.get('paderu'),
        district: districtByCode.get('ASR'),
        mandalCode: 'SEED-PADERU-002',
        mandalName: 'Hukumpeta Sample Mandal',
        villageCode: 'SEED-PADERU-V002',
        villageName: 'Hukumpeta Sample Village',
      },
      {
        itda: itdaByCode.get('nellore'),
        district: districtByCode.get('NEL'),
        mandalCode: 'SEED-NELLORE-001',
        mandalName: 'Nellore Sample Mandal',
        villageCode: 'SEED-NELLORE-V001',
        villageName: 'Nellore Sample Village',
      },
      {
        itda: itdaByCode.get('nellore'),
        district: districtByCode.get('NEL'),
        mandalCode: 'SEED-NELLORE-002',
        mandalName: 'Kovur Sample Mandal',
        villageCode: 'SEED-NELLORE-V002',
        villageName: 'Kovur Sample Village',
      },
    ]

    const locations = await Promise.all(
      locationSpecs.map(async (location) => {
        const mandal = await upsert(
          Mandal,
          { itdaId: location.itda._id, code: location.mandalCode },
          {
            itdaId: location.itda._id,
            stateId: state._id,
            districtId: location.district._id,
            code: location.mandalCode,
            name: location.mandalName,
            villageCount: 1,
          },
        )
        const village = await upsert(
          Village,
          { lgdCode: location.villageCode },
          {
            lgdCode: location.villageCode,
            code: location.villageCode,
            name: location.villageName,
            stateId: state._id,
            districtId: location.district._id,
            itdaId: location.itda._id,
            mandalId: mandal._id,
          },
        )
        return { ...location, mandal, village }
      }),
    )

    const year = new Date().getFullYear()
    const youthSchemes = [
      {
        title: 'Pradhan Mantri Kaushal Vikas Yojana',
        description: 'Industry-relevant short-term skill training and certification for young people.',
        department: 'Ministry of Skill Development and Entrepreneurship',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Identity proof', 'Education or skill certificate'],
        benefits: 'Free skill training, assessment and certification through an approved training centre.',
      },
      {
        title: 'National Apprenticeship Promotion Scheme',
        description: 'Work-based training for young people through apprenticeship opportunities in establishments.',
        department: 'Ministry of Skill Development and Entrepreneurship',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['10th class', 'Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Educational qualification', 'Bank account'],
        benefits: 'Apprenticeship stipend and practical workplace experience.',
      },
      {
        title: 'PM Internship Scheme',
        description: 'Twelve-month internship opportunities for eligible youth in top Indian companies.',
        department: 'Ministry of Corporate Affairs',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Educational qualification', 'Bank account'],
        benefits: 'Monthly assistance and a one-time joining support, subject to current scheme rules.',
      },
      {
        title: 'PM Vishwakarma',
        description: 'Support for youth and artisans entering traditional family trades and craft businesses.',
        department: 'Ministry of Micro, Small and Medium Enterprises',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Business or trade details', 'Bank account'],
        benefits: 'Recognition, skill training, toolkit support and collateral-free credit support.',
      },
      {
        title: 'PMEGP - Prime Minister Employment Generation Programme',
        description: 'Credit-linked subsidy for youth to establish a new micro-enterprise or small manufacturing unit.',
        department: 'Ministry of Micro, Small and Medium Enterprises',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['10th class', 'Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Project report', 'Caste certificate', 'Bank account'],
        benefits: 'Margin subsidy and bank credit for an eligible new micro-enterprise.',
      },
      {
        title: 'Stand-Up India',
        description: 'Bank loans for eligible youth entrepreneurs to start a greenfield enterprise.',
        department: 'Department of Financial Services',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Caste certificate', 'Business plan', 'Bank account'],
        benefits: 'Composite bank loan from ₹10 lakh to ₹1 crore for a greenfield enterprise.',
      },
      {
        title: 'Post-Matric Scholarship for Scheduled Tribe Students',
        description: 'Financial assistance for Scheduled Tribe students studying after matriculation.',
        department: 'Tribal Welfare Department',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['ST'], education: ['Intermediate', 'Diploma', 'Degree', 'Postgraduate'], districts: districts.map((district) => district._id), itdas: itdas.map((itda) => itda._id) },
        requiredDocuments: ['Caste certificate', 'Aadhaar card', 'Income certificate', 'Admission proof'],
        benefits: 'Maintenance allowance and approved academic support based on course and eligibility.',
      },
      {
        title: 'Pre-Matric Scholarship for Scheduled Tribe Students',
        description: 'Scholarship support for eligible Scheduled Tribe students studying in classes IX and X.',
        department: 'Tribal Welfare Department',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['ST'], education: ['10th class'], districts: districts.map((district) => district._id), itdas: itdas.map((itda) => itda._id) },
        requiredDocuments: ['Caste certificate', 'Aadhaar card', 'Income certificate', 'School certificate'],
        benefits: 'Day-school and hosteller support subject to current government rules.',
      },
      {
        title: 'National Fellowship and Scholarship for Higher Education of ST Students',
        description: 'Fellowship and higher-education scholarship support for eligible Scheduled Tribe students.',
        department: 'Ministry of Tribal Affairs',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['ST'], education: ['Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Caste certificate', 'Aadhaar card', 'Admission proof', 'Academic certificates'],
        benefits: 'Higher-education fellowship or scholarship support subject to official selection and eligibility.',
      },
      {
        title: 'National Overseas Scholarship for ST Students',
        description: 'Government support for selected Scheduled Tribe students pursuing approved higher studies abroad.',
        department: 'Ministry of Tribal Affairs',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['ST'], education: ['Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Caste certificate', 'Passport', 'Admission letter', 'Academic certificates'],
        benefits: 'Overseas study support for approved programmes and categories.',
      },
      {
        title: 'Jagananna Vidya Deevena',
        description: 'Fee reimbursement support for eligible Andhra Pradesh students studying in approved institutions.',
        department: 'Government of Andhra Pradesh',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Intermediate', 'Diploma', 'Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'White ration card or income proof', 'Admission proof', 'Bank account'],
        benefits: 'Full fee reimbursement for eligible courses and institutions under current government rules.',
      },
      {
        title: 'Jagananna Vasathi Deevena',
        description: 'Hostel and maintenance support for eligible Andhra Pradesh students in higher education.',
        department: 'Government of Andhra Pradesh',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Intermediate', 'Diploma', 'Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Income proof', 'Admission proof', 'Bank account'],
        benefits: 'Maintenance allowance for hostel or mess support as per current government norms.',
      },
      {
        title: 'Jagananna Videshi Vidya Deevena',
        description: 'Financial support for eligible Andhra Pradesh students pursuing postgraduate education overseas.',
        department: 'Government of Andhra Pradesh',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Passport', 'Admission letter', 'Academic certificates', 'Income proof'],
        benefits: 'Scholarship support for approved overseas postgraduate programmes.',
      },
      {
        title: 'Khelo India',
        description: 'Sports development, coaching and talent-identification opportunities for young athletes.',
        department: 'Ministry of Youth Affairs and Sports',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Sports registration', 'Medical fitness certificate'],
        benefits: 'Training, competition exposure and selected athlete support subject to official programmes.',
      },
      {
        title: 'Deendayal Antyodaya Yojana - National Rural Livelihoods Mission',
        description: 'Livelihood, enterprise and skills support for rural youth through self-help groups and local institutions.',
        department: 'Ministry of Rural Development',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Household or community identification', 'Bank account'],
        benefits: 'Self-employment support, livelihood training, enterprise linkage and bank credit.',
      },
      {
        title: 'Pradhan Mantri Mudra Yojana',
        description: 'Collateral-free micro-credit support for youth starting or expanding a non-farm enterprise.',
        department: 'Department of Financial Services',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Business plan or existing business proof', 'Bank account'],
        benefits: 'Access to Shishu, Kishore or Tarun loans through participating banks and financial institutions.',
      },
      {
        title: 'PM SVANidhi',
        description: 'Working-capital support and digital transactions incentive for eligible street-vending youth.',
        department: 'Ministry of Housing and Urban Affairs',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Vending identity or recommendation certificate', 'Bank account'],
        benefits: 'Collateral-free working-capital loan and digital payment incentives subject to urban local body verification.',
      },
      {
        title: 'PM Formalisation of Micro Food Processing Enterprises',
        description: 'Support for youth-led micro food processing units through credit-linked grants and technical assistance.',
        department: 'Ministry of Food Processing Industries',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['10th class', 'Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Food enterprise details', 'Bank account', 'Project report'],
        benefits: 'Credit-linked individual grant support, training and common-infrastructure assistance.',
      },
      {
        title: 'National Career Service',
        description: 'Free job search, career counselling and employment exchange services for young job seekers.',
        department: 'Ministry of Labour and Employment',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Educational qualification', 'Identity proof'],
        benefits: 'Access to verified jobs, career counselling, counselling tools and skill development information.',
      },
      {
        title: 'Startup India Seed Fund Scheme',
        description: 'Financial support for eligible young entrepreneurs to develop prototypes, proof of concept and market entry.',
        department: 'Department for Promotion of Industry and Internal Trade',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Diploma', 'Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Startup recognition', 'Business plan', 'Bank account'],
        benefits: 'Seed funding for validation, prototype development and product trials through eligible incubators.',
      },
      {
        title: 'Credit Guarantee Scheme for Micro and Small Enterprises',
        description: 'Collateral-free credit guarantee support for eligible youth starting or strengthening an MSE.',
        department: 'Ministry of Micro, Small and Medium Enterprises',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Udyam registration', 'Business details', 'Bank account'],
        benefits: 'Credit guarantee coverage for term loans or working capital from participating lenders.',
      },
      {
        title: 'Udyam Registration and MSME Support',
        description: 'Government MSME registration and access to support, priority schemes and market opportunities.',
        department: 'Ministry of Micro, Small and Medium Enterprises',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'PAN', 'Business address', 'Bank account'],
        benefits: 'Official MSME recognition and access to government benefits, finance and market programmes.',
      },
      {
        title: 'AICTE Pragati Scholarship for Girls',
        description: 'Scholarship support for eligible girl students pursuing technical diploma or degree education.',
        department: 'All India Council for Technical Education',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Admission proof', 'Income certificate', 'Bank account'],
        benefits: 'Annual tuition-fee and incidental-expense support for eligible technical education students.',
      },
      {
        title: 'AICTE Saksham Scholarship',
        description: 'Financial assistance for specially abled students pursuing AICTE-approved technical education.',
        department: 'All India Council for Technical Education',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Disability certificate', 'Admission proof', 'Income certificate'],
        benefits: 'Annual scholarship support for eligible specially abled technical diploma or degree students.',
      },
      {
        title: 'Indira Gandhi Scholarship for Single Girl Child',
        description: 'Higher-education scholarship support for a single girl child pursuing postgraduate study.',
        department: 'University Grants Commission',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Admission proof', 'Declaration of single girl child', 'Bank account'],
        benefits: 'Monthly fellowship support for the duration of an eligible postgraduate programme.',
      },
      {
        title: 'National Scholarship for Post Graduate Studies',
        description: 'Scholarship support for meritorious students pursuing regular first postgraduate degree programmes.',
        department: 'University Grants Commission',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Degree certificates', 'Admission proof', 'Bank account'],
        benefits: 'Monthly scholarship support for eligible postgraduate study at recognised institutions.',
      },
      {
        title: 'Ishan Uday Special Scholarship',
        description: 'Scholarship support for students from the North Eastern Region studying in general degree courses.',
        department: 'University Grants Commission',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Residence proof', 'Admission proof', 'Bank account'],
        benefits: 'Monthly maintenance and annual academic support for eligible NER students.',
      },
      {
        title: 'Dr. Ambedkar Post-Matric Scholarship for SC Students',
        description: 'Fee and maintenance support for Scheduled Caste students pursuing post-matric education.',
        department: 'Social Justice and Empowerment',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC'], education: ['Intermediate', 'Diploma', 'Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Caste certificate', 'Aadhaar card', 'Admission proof', 'Income certificate', 'Bank account'],
        benefits: 'Maintenance allowance and approved academic fee support subject to government norms.',
      },
      {
        title: 'National Overseas Scholarship for SC Students',
        description: 'Support for selected Scheduled Caste students pursuing approved higher studies abroad.',
        department: 'Social Justice and Empowerment',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC'], education: ['Degree', 'Postgraduate'], districts: [], itdas: [] },
        requiredDocuments: ['Caste certificate', 'Passport', 'Admission letter', 'Academic certificates'],
        benefits: 'Scholarship support for approved overseas postgraduate or doctoral programmes.',
      },
      {
        title: 'NSS Youth Volunteering and Leadership',
        description: 'Youth volunteering, leadership, social service and community development programme opportunities.',
        department: 'Ministry of Youth Affairs and Sports',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: ['10th class', 'Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Institution or NSS registration', 'Identity proof'],
        benefits: 'Community service exposure, leadership development and recognised volunteer certification.',
      },
      {
        title: 'Nehru Yuva Kendra Youth Development',
        description: 'Community leadership, volunteer activities and skill-development opportunities for young people.',
        department: 'Ministry of Youth Affairs and Sports',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Identity proof', 'Local membership or registration'],
        benefits: 'Youth leadership, volunteering, skill and community development programme access.',
      },
      {
        title: 'National Sports Talent Search Scheme',
        description: 'Identification and development support for young athletes through district and national sports pathways.',
        department: 'Ministry of Youth Affairs and Sports',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['SC', 'ST', 'BC', 'OC'], education: [], districts: [], itdas: [] },
        requiredDocuments: ['Aadhaar card', 'Sports registration', 'Medical fitness certificate', 'Achievement certificates'],
        benefits: 'Talent identification, coaching, competition exposure and athlete development support.',
      },
      {
        title: 'PM Young Achievers Scholarship Scheme',
        description: 'Training and scholarship support for young achievers identified through approved competitive programmes.',
        department: 'Ministry of Tribal Affairs',
        eligibility: { ageRange: { min: 18, max: 30 }, categories: ['ST'], education: ['Intermediate', 'Diploma', 'Degree'], districts: [], itdas: [] },
        requiredDocuments: ['Caste certificate', 'Aadhaar card', 'Admission or selection proof', 'Income certificate'],
        benefits: 'Scholarship and academic or vocational support for eligible young Scheduled Tribe achievers.',
      },
    ]

    const officialUrls = {
      'Pradhan Mantri Kaushal Vikas Yojana': 'https://www.pmkvyofficial.org/',
      'National Apprenticeship Promotion Scheme': 'https://apprenticeshipindia.gov.in/',
      'PM Internship Scheme': 'https://pminternship.mca.gov.in/',
      'PM Vishwakarma': 'https://pmvishwakarma.gov.in/',
      'PMEGP - Prime Minister Employment Generation Programme': 'https://kviconline.gov.in/pmegpeportal/pmegphome/index.jsp',
      'Stand-Up India': 'https://www.standupmitra.in/',
      'Post-Matric Scholarship for Scheduled Tribe Students': 'https://scholarships.gov.in/',
      'Pre-Matric Scholarship for Scheduled Tribe Students': 'https://scholarships.gov.in/',
      'National Fellowship and Scholarship for Higher Education of ST Students': 'https://tribal.nic.in/',
      'National Overseas Scholarship for ST Students': 'https://tribal.nic.in/',
      'Jagananna Vidya Deevena': 'https://jnanabhumi.ap.gov.in/',
      'Jagananna Vasathi Deevena': 'https://jnanabhumi.ap.gov.in/',
      'Jagananna Videshi Vidya Deevena': 'https://jnanabhumi.ap.gov.in/',
      'Khelo India': 'https://kheloindia.gov.in/',
      'Deendayal Antyodaya Yojana - National Rural Livelihoods Mission': 'https://aajeevika.gov.in/',
      'Pradhan Mantri Mudra Yojana': 'https://www.mudra.org.in/',
      'PM SVANidhi': 'https://pmsvanidhi.mohua.gov.in/',
      'PM Formalisation of Micro Food Processing Enterprises': 'https://pmfme.mofpi.gov.in/',
      'National Career Service': 'https://www.ncs.gov.in/',
      'Startup India Seed Fund Scheme': 'https://seedfund.startupindia.gov.in/',
      'Credit Guarantee Scheme for Micro and Small Enterprises': 'https://www.cgtmse.in/',
      'Udyam Registration and MSME Support': 'https://udyamregistration.gov.in/',
      'AICTE Pragati Scholarship for Girls': 'https://www.aicte-india.org/schemes/students-development-schemes',
      'AICTE Saksham Scholarship': 'https://www.aicte-india.org/schemes/students-development-schemes',
      'Indira Gandhi Scholarship for Single Girl Child': 'https://www.ugc.gov.in/',
      'National Scholarship for Post Graduate Studies': 'https://www.ugc.gov.in/',
      'Ishan Uday Special Scholarship': 'https://www.ugc.gov.in/',
      'Dr. Ambedkar Post-Matric Scholarship for SC Students': 'https://scholarships.gov.in/',
      'National Overseas Scholarship for SC Students': 'https://socialjustice.gov.in/',
      'NSS Youth Volunteering and Leadership': 'https://nss.gov.in/',
      'Nehru Yuva Kendra Youth Development': 'https://nyks.nic.in/',
      'National Sports Talent Search Scheme': 'https://sportsauthorityofindia.nic.in/',
      'PM Young Achievers Scholarship Scheme': 'https://tribal.nic.in/',
    }

    const schemes = await Promise.all(
      youthSchemes.map((scheme) =>
        upsert(
          Scheme,
          { department: scheme.department, title: scheme.title },
          {
            ...scheme,
            officialUrl: officialUrls[scheme.title] || '',
            startDate: new Date(`${year}-01-01T00:00:00.000Z`),
            endDate: new Date(`${year}-12-31T23:59:59.999Z`),
            status: 'active',
            createdBy: stateAdmin._id,
          },
        ),
      ),
    )
    await Scheme.deleteMany({
      title: {
        $in: [
          'Youth Skills Scholarship',
          'Tribal Higher Education Support',
          'Pre-Matric Scholarship for Scheduled Tribe Students',
        ],
      },
    })

    const studentSpecs = [
      {
        name: 'Sample Student One',
        email: 'student1@yuvatha.example',
        mobile: '+919999990005',
        index: 0,
      },
      {
        name: 'Sample Student Two',
        email: 'student2@yuvatha.example',
        mobile: '+919999990006',
        index: 2,
      },
    ]
    const students = await Promise.all(
      studentSpecs.map(async ({ name, email, mobile, index }) => {
        const user = await upsert(
          User,
          { email },
          {
            name,
            fullName: name,
            email,
            mobile,
            passwordHash: studentPasswordHash,
            role: 'student',
            status: 'active',
            isActive: true,
            isVerified: true,
            assignedState: state._id,
            assignedItda: locations[index].itda._id,
            itdaId: locations[index].itda.code,
            itdaName: locations[index].itda.name,
          },
        )

        await upsert(
          StudentProfile,
          { userId: user._id },
          {
            userId: user._id,
            aadhaarLast4: index === 0 ? '0001' : '0002',
            dob: new Date('2005-10-12T00:00:00.000Z'),
            gender: index === 0 ? 'female' : 'male',
            category: index === 0 ? 'ST' : 'BC',
            education: 'Intermediate',
            district: locations[index].district._id,
            mandal: locations[index].mandal._id,
            village: locations[index].village._id,
            itdaId: locations[index].itda._id,
            address: 'Sample address for local development only',
            profileCompletePercent: 80,
          },
        )

        return user
      }),
    )

    // Sample applications at two workflow stages, so the ITDA desk, State board and reports
    // have something to show. Created once (the application number comes from a counter).
    const itdaAdmin = admins.find((admin) => admin.itdaId === 'paderu')
    const applicationSpecs = [
      {
        student: students[0],
        location: locations[0],
        history: [
          { status: 'submitted', by: students[0]._id },
          { status: 'under_itda_review', by: itdaAdmin._id },
          { status: 'itda_verified', by: itdaAdmin._id, remark: 'Sample: documents checked.' },
        ],
      },
      {
        student: students[1],
        location: locations[2],
        history: [{ status: 'submitted', by: students[1]._id }],
      },
    ]
    const applications = []
    for (const { student, location, history } of applicationSpecs) {
      const existing = await Application.findOne({ studentId: student._id, schemeId: schemes[0]._id })
      applications.push(
        existing ||
          (await Application.create({
            studentId: student._id,
            schemeId: schemes[0]._id,
            itdaId: location.itda._id,
            districtId: location.district._id,
            status: history.at(-1).status,
            statusHistory: history.map((entry) => ({ ...entry, at: new Date() })),
          })),
      )
    }

    const loadStudents = await seedLoadTestStudents({
      count: Number(process.env.SEED_LOAD_STUDENTS || 0),
      passwordHash: studentPasswordHash,
      state,
      location: locations[0],
    })

    return {
      state,
      districts,
      itdas,
      admins,
      locations,
      schemes,
      students,
      applications,
      loadStudents,
    }
  } finally {
    await mongoose.disconnect()
  }
}

// A pool of complete, eligible student accounts for the k6 load test (load/k6). Each is
// loadtest00001@yuvatha.example, loadtest00002@... with SEED_STUDENT_PASSWORD. Re-running the seed
// deletes their applications, so every load run can submit again. Local and staging only.
async function seedLoadTestStudents({ count, passwordHash, state, location }) {
  if (!count) return 0
  if (!Number.isInteger(count) || count < 1 || count > 99999) {
    throw new Error('SEED_LOAD_STUDENTS must be a whole number from 1 to 99999.')
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Load-test students are not created when NODE_ENV=production.')
  }
  const specs = Array.from({ length: count }, (_, index) => {
    const number = String(index + 1).padStart(5, '0')
    return { email: `loadtest${number}@yuvatha.example`, mobile: `+9188880${number}`, number }
  })
  await User.bulkWrite(
    specs.map(({ email, mobile, number }) => ({
      updateOne: {
        filter: { email },
        update: {
          $set: {
            name: `Load Test Student ${number}`,
            fullName: `Load Test Student ${number}`,
            email,
            mobile,
            passwordHash,
            role: 'student',
            status: 'active',
            isActive: true,
            isVerified: true,
            failedLoginAttempts: 0,
            lockUntil: null,
            assignedState: state._id,
            assignedItda: location.itda._id,
            itdaId: location.itda.code,
            itdaName: location.itda.name,
          },
        },
        upsert: true,
      },
    })),
  )
  const users = await User.find({ email: { $in: specs.map(({ email }) => email) } }).select('_id')
  await StudentProfile.bulkWrite(
    users.map((user) => ({
      updateOne: {
        filter: { userId: user._id },
        update: {
          $set: {
            userId: user._id,
            dob: new Date('2004-06-01T00:00:00.000Z'),
            gender: 'female',
            category: 'ST',
            education: 'Degree',
            district: location.district._id,
            mandal: location.mandal._id,
            village: location.village._id,
            itdaId: location.itda._id,
            address: 'Load test address',
            profileCompletePercent: 100,
          },
        },
        upsert: true,
      },
    })),
  )
  await Application.deleteMany({ studentId: { $in: users.map(({ _id }) => _id) } })
  return users.length
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  seedYuvatha()
    .then(({ admins, districts, locations, schemes, students, applications, loadStudents }) => {
      console.info(
        `Yuvatha demo seed complete: ${admins.length} admins, ${districts.length} districts, ${locations.length} mandals/villages, ${schemes.length} schemes, ${students.length} students, ${applications.length} applications, ${loadStudents} load-test students.`,
      )
    })
    .catch((error) => {
      console.error(`Yuvatha demo seed failed: ${error.message}`)
      process.exitCode = 1
    })
}
