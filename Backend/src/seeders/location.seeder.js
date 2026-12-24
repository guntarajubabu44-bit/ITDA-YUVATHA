import { logger } from '../config/logger.js';
import { District } from '../models/District.model.js';
import { Itda } from '../models/Itda.model.js';
import { Mandal } from '../models/Mandal.model.js';
import { Village } from '../models/Village.model.js';

const MAPPING_NOTE =
  'Editable starter mapping: mandal and village mappings must be verified with the AP Tribal Welfare Department.';

const STARTER_DISTRICTS = [
  { name: 'Alluri Sitharama Raju', nameTe: 'అల్లూరి సీతారామరాజు', code: 'AP-ASR' },
  { name: 'Parvathipuram Manyam', nameTe: 'పార్వతీపురం మన్యం', code: 'AP-PVP' },
  { name: 'Eluru', nameTe: 'ఏలూరు', code: 'AP-ELR' },
  { name: 'Nandyal', nameTe: 'నంద్యాల', code: 'AP-NDL' },
  { name: 'Sri Potti Sriramulu Nellore', nameTe: 'శ్రీ పొట్టి శ్రీరాములు నెల్లూరు', code: 'AP-NLR' },
];

const STARTER_ITDAS = [
  {
    name: 'Paderu',
    nameTe: 'పాడేరు',
    code: 'ITDA-PAD',
    districtName: 'Alluri Sitharama Raju',
    headquarters: 'Paderu',
    mandals: [
      { name: 'Paderu', nameTe: 'పాడేరు', villages: ['Paderu', 'Chintapalli Road', 'Gonduru'] },
      { name: 'Chintapalli', nameTe: 'చింతపల్లి', villages: ['Chintapalli', 'Lammasingi', 'Tajangi'] },
      {
        name: 'Araku Valley',
        nameTe: 'అరకు లోయ',
        villages: ['Araku', 'Padmapuram', 'Sunkarametta'],
      },
    ],
  },
  {
    name: 'Parvathipuram',
    nameTe: 'పార్వతీపురం',
    code: 'ITDA-PVP',
    districtName: 'Parvathipuram Manyam',
    headquarters: 'Parvathipuram',
    mandals: [
      { name: 'Parvathipuram', nameTe: 'పార్వతీపురం', villages: ['Parvathipuram', 'Addapuseela'] },
      { name: 'Kurupam', nameTe: 'కురుపాం', villages: ['Kurupam', 'Gummalakshmipuram'] },
    ],
  },
  {
    name: 'Seethampeta',
    nameTe: 'సీతంపేట',
    code: 'ITDA-STM',
    districtName: 'Parvathipuram Manyam',
    headquarters: 'Seethampeta',
    mandals: [
      { name: 'Seethampeta', nameTe: 'సీతంపేట', villages: ['Seethampeta', 'Donubai', 'Kusimi'] },
      { name: 'Palakonda', nameTe: 'పాలకొండ', villages: ['Palakonda', 'Ampili'] },
    ],
  },
  {
    name: 'Rampachodavaram',
    nameTe: 'రంపచోడవరం',
    code: 'ITDA-RMP',
    districtName: 'Alluri Sitharama Raju',
    headquarters: 'Rampachodavaram',
    mandals: [
      {
        name: 'Rampachodavaram',
        nameTe: 'రంపచోడవరం',
        villages: ['Rampachodavaram', 'Irlapalli', 'Maredumilli'],
      },
      { name: 'Addateegala', nameTe: 'అడ్డతీగల', villages: ['Addateegala', 'Ducharthi'] },
    ],
  },
  {
    name: 'Chintur',
    nameTe: 'చింతూరు',
    code: 'ITDA-CHT',
    districtName: 'Alluri Sitharama Raju',
    headquarters: 'Chintur',
    mandals: [
      { name: 'Chintur', nameTe: 'చింతూరు', villages: ['Chintur', 'Edugurallapalli'] },
      { name: 'Kunavaram', nameTe: 'కూనవరం', villages: ['Kunavaram', 'Rekhapalli'] },
    ],
  },
  {
    name: 'K.R. Puram',
    nameTe: 'కె.ఆర్. పురం',
    code: 'ITDA-KRP',
    districtName: 'Eluru',
    headquarters: 'Kota Ramachandrapuram',
    mandals: [
      {
        name: 'Buttaya Gudem',
        nameTe: 'బుట్టాయగూడెం',
        villages: ['K.R. Puram', 'Buttaya Gudem', 'Doramamidi'],
      },
      { name: 'Polavaram', nameTe: 'పోలవరం', villages: ['Polavaram', 'Pattiseema'] },
    ],
  },
  {
    name: 'Srisailam',
    nameTe: 'శ్రీశైలం',
    code: 'ITDA-SRS',
    districtName: 'Nandyal',
    headquarters: 'Sunnipenta',
    mandals: [
      { name: 'Srisailam', nameTe: 'శ్రీశైలం', villages: ['Sunnipenta', 'Srisailam', 'Hatakeswaram'] },
      { name: 'Atmakur', nameTe: 'ఆత్మకూరు', villages: ['Atmakur', 'Bairluty'] },
    ],
  },
  {
    name: 'Nellore',
    nameTe: 'నెల్లూరు',
    code: 'ITDA-NLR',
    districtName: 'Sri Potti Sriramulu Nellore',
    headquarters: 'Nellore',
    mandals: [
      { name: 'Nellore Rural', nameTe: 'నెల్లూరు రూరల్', villages: ['Ambapuram', 'Pottepalem'] },
      { name: 'Kovur', nameTe: 'కోవూరు', villages: ['Kovur', 'Inamadugu'] },
    ],
  },
];

/**
 * Idempotently seeds starter Districts, ITDAs, Mandals, and Villages for Andhra Pradesh.
 * Mandal and village mappings are explicitly flagged editable pending Tribal Welfare Dept verification.
 */
export async function seedLocations() {
  const districtMap = new Map();

  for (const d of STARTER_DISTRICTS) {
    const doc = await District.findOneAndUpdate(
      { name: d.name },
      { $setOnInsert: { ...d, state: 'Andhra Pradesh', isActive: true } },
      { upsert: true, new: true }
    );
    districtMap.set(d.name, doc);
  }

  let itdaCount = 0;
  let mandalCount = 0;
  let villageCount = 0;

  for (const item of STARTER_ITDAS) {
    const districtDoc = districtMap.get(item.districtName);
    const itdaDoc = await Itda.findOneAndUpdate(
      { name: item.name },
      {
        $setOnInsert: {
          name: item.name,
          nameTe: item.nameTe,
          code: item.code,
          district: districtDoc._id,
          headquarters: item.headquarters,
          isMappingEditable: true,
          mappingNote: MAPPING_NOTE,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
    itdaCount += 1;

    for (const m of item.mandals) {
      const mandalDoc = await Mandal.findOneAndUpdate(
        { itda: itdaDoc._id, name: m.name },
        {
          $setOnInsert: {
            name: m.name,
            nameTe: m.nameTe,
            itda: itdaDoc._id,
            district: districtDoc._id,
            isEditable: true,
            verifiedWithDepartment: false,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );
      mandalCount += 1;

      for (const villageName of m.villages) {
        await Village.findOneAndUpdate(
          { mandal: mandalDoc._id, name: villageName },
          {
            $setOnInsert: {
              name: villageName,
              mandal: mandalDoc._id,
              itda: itdaDoc._id,
              district: districtDoc._id,
              isEditable: true,
              verifiedWithDepartment: false,
              isActive: true,
            },
          },
          { upsert: true, new: true }
        );
        villageCount += 1;
      }
    }
  }

  logger.info('Location master data seeded', {
    districts: districtMap.size,
    itdas: itdaCount,
    mandals: mandalCount,
    villages: villageCount,
  });

  return {
    districts: districtMap.size,
    itdas: itdaCount,
    mandals: mandalCount,
    villages: villageCount,
  };
}
