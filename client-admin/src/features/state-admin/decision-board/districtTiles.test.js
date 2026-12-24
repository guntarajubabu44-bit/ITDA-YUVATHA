import { describe, expect, it } from 'vitest'
import { layoutDistricts, tileFor, tilesGeoJson } from './districtTiles'
import { boardCsv } from './DecisionBoardPage'

const apDistricts = [
  'Srikakulam',
  'Parvathipuram Manyam',
  'Vizianagaram',
  'Visakhapatnam',
  'Alluri Sitharama Raju',
  'Anakapalli',
  'Kakinada',
  'East Godavari',
  'Dr. B.R. Ambedkar Konaseema',
  'Eluru',
  'West Godavari',
  'NTR',
  'Krishna',
  'Palnadu',
  'Guntur',
  'Bapatla',
  'Prakasam',
  'Sri Potti Sriramulu Nellore',
  'Kurnool',
  'Nandyal',
  'Anantapur',
  'Sri Sathya Sai',
  'YSR Kadapa',
  'Annamayya',
  'Tirupati',
  'Chittoor',
]

describe('schematic district tiles', () => {
  it('gives each of the 26 districts its own tile', () => {
    const placed = layoutDistricts(
      apDistricts.map((name, index) => ({
        districtId: String(index),
        districtName: name,
        count: 0,
      })),
    )
    expect(placed.every((district) => district.schematic)).toBe(true)
    expect(new Set(placed.map((district) => `${district.col},${district.row}`)).size).toBe(26)
  })

  it('recognises common spellings', () => {
    expect(tileFor('Nellore')?.key).toBe('nellore')
    expect(tileFor('Kadapa')?.key).toBe('kadapa')
    expect(tileFor('Ananthapuramu')?.key).toBe('anantapur')
    expect(tileFor('Konaseema')?.key).toBe('konaseema')
    expect(tileFor('E2E District')).toBeNull()
  })

  it('still shows districts it does not know, below the state', () => {
    const [known, unknown] = layoutDistricts([
      { districtId: 'a', districtName: 'Guntur', count: 3 },
      { districtId: 'b', districtName: 'Test District', count: 5 },
    ])
    expect(known.schematic).toBe(true)
    expect(unknown).toMatchObject({ schematic: false, row: 9, col: 0 })
    const geojson = tilesGeoJson([known, unknown])
    expect(geojson.features.map((feature) => feature.properties.count)).toEqual([3, 5])
  })
})

describe('board export', () => {
  it('writes one row per card and neutralises spreadsheet formulas', () => {
    const csv = boardCsv([
      {
        title: 'Awaiting decision',
        items: [
          {
            applicationNo: 'APP-1',
            student: { name: '=HYPERLINK("x")' },
            scheme: { title: 'Skills' },
          },
        ],
      },
    ])
    const lines = csv.trim().split('\r\n')
    expect(lines).toHaveLength(2)
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`)
  })
})
