import { paderuVillageData } from '../../../shared/paderu-villages-2011.mjs'
import { paderuVillageAdditions2025 } from '../../../shared/paderu-villages-2025-additions.mjs'
import { itdaVillageDirectories2025 } from '../../../shared/itda-villages-2025.mjs'

const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString()

const villageData2025 = {
  year: itdaVillageDirectories2025.itdas.parvathipuram.year,
  snapshotDate: itdaVillageDirectories2025.snapshotDate,
  sourceUrl: itdaVillageDirectories2025.sourceUrl,
  archiveUrl: itdaVillageDirectories2025.archiveUrl,
}
const directoryMandals = (id) =>
  itdaVillageDirectories2025.itdas[id].mandals.map((mandal) => ({
    ...mandal,
    name: { en: mandal.name },
    villages: mandal.villages.map((village) => ({
      ...village,
      name: { en: village.name, ...(village.localName ? { te: village.localName } : {}) },
    })),
  }))
const nelloreMandals = directoryMandals('nellore')

const rampachodavaramMandalTeluguNames = {
  Rampachodavaram: 'రంపచోడవరం',
  Devipatnam: 'దేవీపట్నం',
  'Y. Ramavaram': 'వై. రామవరం',
  Gurtedu: 'గుర్తేడు',
  Addateegala: 'అడ్డతీగల',
  Gangavaram: 'గంగవరం',
  Maredumilli: 'మారేడుమిల్లి',
  Rajavommangi: 'రాజవొమ్మంగి',
}
const rampachodavaramMandals = directoryMandals('rampachodavaram').map((mandal) => ({
  ...mandal,
  name: {
    en: mandal.name.en,
    te: rampachodavaramMandalTeluguNames[mandal.name.en] || mandal.name.en,
  },
}))

const parvathipuramMandalTeluguNames = {
  Gummalakshmipuram: 'గుమ్మలక్ష్మీపురం',
  Kurupam: 'కురుపాం',
  Jiyyammavalasa: 'జియ్యమ్మవలస',
  Komarada: 'కొమరాడ',
  Parvathipuram: 'పార్వతీపురం',
  Makkuva: 'మక్కువ',
  Saluru: 'సాలూరు',
  Pachipenta: 'పాచిపెంట',
}
const parvathipuramMandals = directoryMandals('parvathipuram').map((mandal) => ({
  ...mandal,
  name: {
    en: mandal.name.en,
    te: parvathipuramMandalTeluguNames[mandal.name.en] || mandal.name.en,
  },
}))
const seethampetaMandals = directoryMandals('seethampeta')
const krPuramMandals = directoryMandals('kr-puram')
const srisailamMandals = directoryMandals('srisailam')

const chinturMandals = directoryMandals('chintur')

const paderuMandals = paderuVillageData.mandals.map(({ id, name, villages }) => ({
  id,
  name: { en: name },
  villages:
    id === '04847'
      ? [
          ...villages,
          ...paderuVillageAdditions2025.map((name) => ({
            id: `paderu-2025-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            name,
            dataYear: 2025,
            userProvided: true,
          })),
        ]
      : villages,
}))

export const mockItdas = [
  {
    id: 'paderu',
    name: { en: 'Paderu', te: 'పాడేరు' },
    district: 'Alluri Sitharama Raju',
    hq: 'Paderu',
    hqTown: 'Paderu',
    dataYear: paderuVillageData.year,
    supportsGramPanchayats: false,
    villageData: {
      year: paderuVillageData.year,
      sourceUrl: paderuVillageData.sourceUrl,
      censusDistrictCode: paderuVillageData.censusDistrictCode,
      district: paderuVillageData.district,
    },
  },
  {
    id: 'parvathipuram',
    name: { en: 'Parvathipuram', te: 'పార్వతీపురం' },
    district: 'Parvathipuram Manyam',
    hq: 'Parvathipuram',
    hqTown: 'Parvathipuram',
    supportsGramPanchayats: false,
    dataYear: villageData2025.year,
    villageData: villageData2025,
  },
  {
    id: 'seethampeta',
    name: { en: 'Seethampeta', te: 'సీతంపేట' },
    district: 'Parvathipuram Manyam',
    hq: 'Seethampeta',
    supportsGramPanchayats: false,
    dataYear: villageData2025.year,
    villageData: villageData2025,
  },
  {
    id: 'rampachodavaram',
    name: { en: 'Rampachodavaram', te: 'రంపచోడవరం' },
    district: 'Polavaram',
    dataYear: villageData2025.year,
    villageData: villageData2025,
  },
  {
    id: 'chintur',
    name: { en: 'Chintur', te: 'చింతూరు' },
    dataYear: villageData2025.year,
    villageData: villageData2025,
  },
  { id: 'kr-puram', name: { en: 'K.R. Puram', te: 'కె.ఆర్. పురం' } },
  { id: 'srisailam', name: { en: 'Srisailam', te: 'శ్రీశైలం' } },
  {
    id: 'nellore',
    code: 'nellore',
    name: { en: 'Nellore', te: 'నెల్లూరు' },
    hq: 'Nellore',
    district: 'Sri Potti Sriramulu Nellore',
    districtCode: null,
    isActive: true,
    villageData: {
      ...villageData2025,
    },
  },
].map((itda, index) => ({
  ...itda,
  ...(itda.id !== 'paderu' ? { dataYear: villageData2025.year } : {}),
  ...(itda.id === 'kr-puram'
    ? {
        district: 'Eluru',
        hq: 'K.R. Puram',
        dataYear: villageData2025.year,
        supportsGramPanchayats: false,
        villageData: villageData2025,
      }
    : {}),
  ...(itda.id === 'srisailam'
    ? {
        district: 'Nandyal',
        hq: 'Srisailam',
        supportsGramPanchayats: false,
        dataYear: villageData2025.year,
        villageData: villageData2025,
      }
    : {}),
  slug: itda.id,
  isDemo: true,
  about: {
    en: `Sample directory information for ${itda.name.en}. Confirm current services and contacts with the responsible office.`,
    te: `${itda.name.te} కోసం నమూనా జాబితా సమాచారం. ప్రస్తుత సేవలు, సంప్రదింపు వివరాలను సంబంధిత కార్యాలయంలో నిర్ధారించండి.`,
  },
  mandals:
    itda.id === 'nellore'
      ? nelloreMandals
      : itda.id === 'rampachodavaram'
        ? rampachodavaramMandals
        : itda.id === 'chintur'
          ? chinturMandals
          : itda.id === 'paderu'
            ? paderuMandals
            : itda.id === 'parvathipuram'
              ? parvathipuramMandals
              : itda.id === 'seethampeta'
                ? seethampetaMandals
                : itda.id === 'kr-puram'
                  ? krPuramMandals
                  : itda.id === 'srisailam'
                    ? srisailamMandals
                    : [
                        {
                          id: `${itda.id}-sample-mandal`,
                          name: { en: `Sample mandal ${index + 1}`, te: `నమూనా మండలం ${index + 1}` },
                        },
                      ],
  contactOfficer: {
    name: { en: 'Sample ITDA contact', te: 'నమూనా ఐటిడిఏ సంప్రదింపు' },
    role: { en: 'Community contact (sample)', te: 'సమాజ సంప్రదింపు (నమూనా)' },
  },
}))

export const mockStats = {
  registeredYouth: 12480,
  activeTrainings: 36,
  itdasCovered: mockItdas.length,
  isDemo: true,
}

export const mockOpportunities = [
  {
    id: 'group-one-coaching',
    type: 'exam',
    category: 'group1',
    title: { en: 'Group 1 exam preparation', te: 'గ్రూప్ 1 పరీక్షా సన్నద్ధత' },
    summary: {
      en: 'A sample coaching program with guided study sessions and practice tests.',
      te: 'మార్గదర్శక అధ్యయన తరగతులు, నమూనా పరీక్షలతో కూడిన నమూనా కోచింగ్ కార్యక్రమం.',
    },
    description: {
      en: 'This illustrative listing previews how exam preparation opportunities will appear. Check official notices for confirmed details.',
      te: 'పరీక్షా సన్నద్ధత అవకాశాలు ఎలా కనిపిస్తాయో చూపించే నమూనా ప్రకటన ఇది. ఖరారు చేసిన వివరాలకు అధికారిక ప్రకటనలను చూడండి.',
    },
    itdaId: 'paderu',
    qualification: 'degree',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'open',
    deadline: inDays(28),
    startDate: inDays(35),
    endDate: inDays(120),
    seats: 40,
  },
  {
    id: 'python-foundations',
    type: 'skill',
    category: 'skill-development',
    title: { en: 'Python foundations for beginners', te: 'ప్రారంభకుల కోసం పైథాన్ పునాదులు' },
    summary: {
      en: 'Build practical coding skills through a beginner-friendly sample course.',
      te: 'ప్రారంభకులకు అనుకూలమైన నమూనా కోర్సుతో ప్రాయోగిక కోడింగ్ నైపుణ్యాలు నేర్చుకోండి.',
    },
    description: {
      en: 'An illustrative course listing for the discovery experience. Course dates and providers are sample information.',
      te: 'అవకాశాల అన్వేషణను చూపించే నమూనా కోర్సు ప్రకటన. కోర్సు తేదీలు, నిర్వహణ వివరాలు నమూనా సమాచారం మాత్రమే.',
    },
    itdaId: 'parvathipuram',
    qualification: 'intermediate',
    ageMin: 18,
    ageMax: 30,
    mode: 'online',
    status: 'open',
    deadline: inDays(16),
    startDate: inDays(24),
    endDate: inDays(80),
    seats: 60,
  },
  {
    id: 'upsc-study-circle',
    type: 'exam',
    category: 'upsc-appsc',
    title: { en: 'UPSC and APPSC study circle', te: 'యూపీఎస్సీ, ఏపీపీఎస్సీ అధ్యయన బృందం' },
    summary: {
      en: 'A sample peer-learning and mentoring opportunity for civil service aspirants.',
      te: 'సివిల్ సర్వీసెస్ ఆశావహుల కోసం నమూనా సహ అభ్యాస, మార్గదర్శక అవకాశం.',
    },
    description: {
      en: 'This sample preview represents a study circle. Confirm eligibility and schedule with the organizer before applying.',
      te: 'ఈ నమూనా ప్రివ్యూ అధ్యయన బృందాన్ని సూచిస్తుంది. దరఖాస్తు ముందు అర్హత, షెడ్యూల్‌ను నిర్వాహకులతో నిర్ధారించండి.',
    },
    itdaId: 'seethampeta',
    qualification: 'degree',
    ageMin: 18,
    ageMax: 30,
    mode: 'hybrid',
    status: 'closing',
    deadline: inDays(6),
    startDate: inDays(15),
    endDate: inDays(110),
    seats: 30,
  },
  {
    id: 'banking-exam-prep',
    type: 'exam',
    category: 'banking',
    title: { en: 'Banking exam preparation', te: 'బ్యాంకింగ్ పరీక్షా సన్నద్ధత' },
    summary: {
      en: 'Practice quantitative aptitude, reasoning, and communication in this sample program.',
      te: 'ఈ నమూనా కార్యక్రమంలో గణిత సామర్థ్యం, తార్కికత, సంభాషణ నైపుణ్యాలను అభ్యసించండి.',
    },
    description: {
      en: 'An illustrative exam-preparation listing. Exam requirements and dates are not official.',
      te: 'పరీక్షా సన్నద్ధతను చూపించే నమూనా ప్రకటన. పరీక్ష అర్హతలు, తేదీలు అధికారికమైనవి కావు.',
    },
    itdaId: 'rampachodavaram',
    qualification: 'any',
    ageMin: 18,
    ageMax: 30,
    mode: 'online',
    status: 'open',
    deadline: inDays(38),
    startDate: inDays(46),
    endDate: inDays(95),
    seats: 50,
  },
  {
    id: 'community-digital-skills',
    type: 'training',
    category: 'sports-leadership',
    title: { en: 'Community leadership workshop', te: 'సమాజ నాయకత్వ శిక్షణ' },
    summary: {
      en: 'Explore teamwork, communication, and community project planning.',
      te: 'బృందపని, సంభాషణ, సమాజ ప్రాజెక్ట్ ప్రణాళికను నేర్చుకోండి.',
    },
    description: {
      en: 'A sample workshop listing for the portal preview. Verify venue and dates with the organizer.',
      te: 'పోర్టల్ ప్రివ్యూ కోసం నమూనా శిక్షణ ప్రకటన. వేదిక, తేదీలను నిర్వాహకులతో నిర్ధారించండి.',
    },
    itdaId: 'chintur',
    qualification: 'any',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'open',
    deadline: inDays(20),
    startDate: inDays(29),
    endDate: inDays(32),
    seats: 25,
  },
  {
    id: 'digital-literacy-training',
    type: 'training',
    category: 'skill-development',
    title: { en: 'Digital Literacy and Computer Basics', te: 'డిజిటల్ అక్షరాస్యత మరియు కంప్యూటర్ ప్రాథమికాలు' },
    summary: {
      en: 'Learn computer basics, internet use, email, and digital document skills.',
      te: 'కంప్యూటర్ ప్రాథమికాలు, ఇంటర్నెట్ వినియోగం, ఈమెయిల్ మరియు డిజిటల్ డాక్యుమెంట్ నైపుణ్యాలు నేర్చుకోండి.',
    },
    description: {
      en: 'A sample foundational digital-skills training for tribal youth.',
      te: 'గిరిజన యువత కోసం నమూనా డిజిటల్ నైపుణ్యాల ప్రాథమిక శిక్షణ.',
    },
    itdaId: 'paderu',
    qualification: 'any',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'open',
    deadline: inDays(18),
    startDate: inDays(25),
    endDate: inDays(39),
    seats: 40,
  },
  {
    id: 'organic-farming-training',
    type: 'training',
    category: 'agriculture',
    title: { en: 'Organic Farming and Nursery Management', te: 'సేంద్రియ వ్యవసాయం మరియు నర్సరీ నిర్వహణ' },
    summary: {
      en: 'Training in organic cultivation, seedling care, composting, and nursery operations.',
      te: 'సేంద్రియ సాగు, మొలకల సంరక్షణ, కంపోస్ట్ తయారీ మరియు నర్సరీ నిర్వహణలో శిక్షణ.',
    },
    description: {
      en: 'A sample practical agriculture training for youth interested in sustainable farming.',
      te: 'స్థిరమైన వ్యవసాయంలో ఆసక్తి ఉన్న యువత కోసం నమూనా ప్రాయోగిక శిక్షణ.',
    },
    itdaId: 'rampachodavaram',
    qualification: 'any',
    ageMin: 18,
    ageMax: 35,
    mode: 'offline',
    status: 'open',
    deadline: inDays(22),
    startDate: inDays(30),
    endDate: inDays(44),
    seats: 35,
  },
  {
    id: 'tailoring-embroidery-training',
    type: 'training',
    category: 'skill-development',
    title: { en: 'Tailoring and Embroidery Skills', te: 'టైలరింగ్ మరియు ఎంబ్రాయిడరీ నైపుణ్యాలు' },
    summary: {
      en: 'Learn garment stitching, measuring, alterations, and basic embroidery.',
      te: 'గార్మెంట్ల కుట్టింపు, కొలతలు, మార్పులు మరియు ప్రాథమిక ఎంబ్రాయిడరీ నేర్చుకోండి.',
    },
    description: {
      en: 'A sample vocational training designed to support self-employment skills.',
      te: 'స్వయం ఉపాధి నైపుణ్యాలకు ఉపయోగపడే నమూనా వృత్తి శిక్షణ.',
    },
    itdaId: 'seethampeta',
    qualification: 'any',
    ageMin: 18,
    ageMax: 35,
    mode: 'offline',
    status: 'open',
    deadline: inDays(15),
    startDate: inDays(20),
    endDate: inDays(55),
    seats: 30,
  },
  {
    id: 'driving-training',
    type: 'training',
    category: 'employment',
    title: { en: 'Light Motor Vehicle Driving Training', te: 'లైట్ మోటార్ వెహికల్ డ్రైవింగ్ శిక్షణ' },
    summary: {
      en: 'Practical driving instruction and preparation for a light-motor-vehicle licence.',
      te: 'ప్రాయోగిక డ్రైవింగ్ శిక్షణ మరియు లైట్ మోటార్ వెహికల్ లైసెన్స్ తయారీ.',
    },
    description: {
      en: 'A sample driving training listing with practical and theory sessions.',
      te: 'ప్రాక్టికల్ మరియు థియరీ సెషన్లతో కూడిన నమూనా డ్రైవింగ్ శిక్షణ.',
    },
    itdaId: 'parvathipuram',
    qualification: '10th',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'open',
    deadline: inDays(12),
    startDate: inDays(18),
    endDate: inDays(38),
    seats: 25,
  },
  {
    id: 'hospitality-training',
    type: 'training',
    category: 'employment',
    title: { en: 'Hospitality and Customer Service Training', te: 'హాస్పిటాలిటీ మరియు కస్టమర్ సేవ శిక్షణ' },
    summary: {
      en: 'Build food service, housekeeping, communication, and customer-care skills.',
      te: 'ఫుడ్ సర్వీస్, హౌస్‌కీపింగ్, సంభాషణ మరియు కస్టమర్ కేర్ నైపుణ్యాలు అభ్యసించండి.',
    },
    description: {
      en: 'A sample employability training for hotel and hospitality roles.',
      te: 'హోటల్ మరియు హాస్పిటాలిటీ ఉద్యోగాలకు నమూనా ఉపాధి నైపుణ్యాల శిక్షణ.',
    },
    itdaId: 'chintur',
    qualification: 'intermediate',
    ageMin: 18,
    ageMax: 30,
    mode: 'hybrid',
    status: 'open',
    deadline: inDays(26),
    startDate: inDays(34),
    endDate: inDays(69),
    seats: 45,
  },
  {
    id: 'youth-apprenticeship',
    type: 'apprenticeship',
    category: 'apprenticeships',
    title: { en: 'Entry-level apprenticeship pathway', te: 'ప్రారంభ స్థాయి అప్రెంటిస్‌షిప్ మార్గం' },
    summary: {
      en: 'A sample apprenticeship listing with supervised work experience.',
      te: 'పర్యవేక్షణలో పని అనుభవాన్ని అందించే నమూనా అప్రెంటిస్‌షిప్ ప్రకటన.',
    },
    description: {
      en: 'This demo listing illustrates an apprenticeship opportunity. No employer or placement is confirmed.',
      te: 'అప్రెంటిస్‌షిప్ అవకాశాన్ని చూపించే నమూనా ప్రకటన ఇది. యజమాని లేదా ఉద్యోగ నియామకం ఖరారు కాలేదు.',
    },
    itdaId: 'kr-puram',
    qualification: 'intermediate',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'closing',
    deadline: inDays(4),
    startDate: inDays(18),
    endDate: inDays(200),
    seats: 12,
  },
  {
    id: 'youth-job-fair',
    type: 'job_fair',
    category: 'job-fairs',
    title: { en: 'Youth opportunity and job fair', te: 'యువత అవకాశాలు, ఉద్యోగ మేళా' },
    summary: {
      en: 'A sample event preview for meeting employers and learning about openings.',
      te: 'యజమానులను కలసి ఉద్యోగ వివరాలు తెలుసుకునే నమూనా కార్యక్రమ ప్రివ్యూ.',
    },
    description: {
      en: 'This illustrative event is not a confirmed fair. Check official updates before making travel plans.',
      te: 'ఈ నమూనా కార్యక్రమం ఖరారైన ఉద్యోగ మేళా కాదు. ప్రయాణ ఏర్పాట్లకు ముందు అధికారిక సమాచారం చూడండి.',
    },
    itdaId: 'srisailam',
    qualification: 'any',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'open',
    deadline: inDays(42),
    startDate: inDays(50),
    endDate: inDays(50),
    seats: 100,
  },
  {
    id: 'community-support-role',
    type: 'job',
    category: 'jobs',
    title: { en: 'Community outreach assistant', te: 'సమాజ అవుట్‌రీచ్ సహాయకుడు' },
    summary: {
      en: 'A sample role preview focused on communication and community support.',
      te: 'సంభాషణ, సమాజ సేవపై దృష్టి పెట్టిన నమూనా ఉద్యోగ ప్రివ్యూ.',
    },
    description: {
      en: 'This role is a demo record only. Employer, pay, and vacancy details are not verified.',
      te: 'ఈ ఉద్యోగం నమూనా వివరాల కోసం మాత్రమే. యజమాని, వేతనం, ఖాళీల వివరాలు నిర్ధారించబడలేదు.',
    },
    itdaId: 'nellore',
    qualification: 'degree',
    ageMin: 18,
    ageMax: 30,
    mode: 'offline',
    status: 'open',
    deadline: inDays(32),
    startDate: inDays(45),
    endDate: inDays(150),
    seats: 4,
  },
].map((opportunity, index) => ({
  ...opportunity,
  createdAt: inDays(-index),
}))

export function localize(value, language) {
  if (value && typeof value === 'object') return value[language] || value.en
  return value
}
