import { describe, expect, it } from 'vitest'
import { mockItdas } from './data'

describe('mock Paderu directory', () => {
  it('uses official 2011 Census villages by mandal without claiming a Panchayat mapping', () => {
    const paderu = mockItdas.find((itda) => itda.id === 'paderu')
    const names = paderu.mandals.map((mandal) => mandal.name.en)

    expect(names).toEqual([
      'Ananthagiri',
      'Araku Valley',
      'Chintapalle',
      'Dumbriguda',
      'G.Madugula',
      'Gudem Kotha Veedhi',
      'Hukumpeta',
      'Koyyuru',
      'Munchingi Puttu',
      'Paderu',
      'Peda Bayalu',
    ])
    expect(paderu.dataYear).toBe(2011)
    expect(paderu.villageData.censusDistrictCode).toBe('544')
    expect(paderu.supportsGramPanchayats).toBe(false)
    expect(
      paderu.mandals.map(
        (mandal) => mandal.villages.filter((village) => !village.userProvided).length,
      ),
    ).toEqual([315, 170, 249, 87, 328, 174, 168, 162, 325, 214, 271])
    const villageIds = paderu.mandals.flatMap((mandal) =>
      mandal.villages.filter((village) => !village.userProvided).map((village) => village.id),
    )
    expect(villageIds).toHaveLength(2463)
    expect(new Set(villageIds).size).toBe(2463)
    const supplementalVillages = paderu.mandals.flatMap((mandal) =>
      mandal.villages.filter((village) => village.userProvided),
    )
    expect(supplementalVillages).toHaveLength(9)
    expect(supplementalVillages.every((village) => village.dataYear === 2025)).toBe(true)
  })
})
