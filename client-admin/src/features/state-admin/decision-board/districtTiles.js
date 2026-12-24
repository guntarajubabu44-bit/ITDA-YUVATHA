// A schematic tile map of Andhra Pradesh's 26 districts: one equal square per district, placed
// roughly where the district lies (north-east at the top right, Rayalaseema at the bottom left).
// It is deliberately not a boundary map: official boundaries must come from the Survey of India
// or APSAC. Swap in licensed GeoJSON by passing `geojson` to <DistrictMap>; the tiles are used
// only when none is given.

const tiles = [
  { key: 'srikakulam', label: 'Srikakulam', col: 7, row: 0, aliases: [] },
  { key: 'parvathipuram', label: 'Parvathipuram Manyam', col: 6, row: 0, aliases: ['manyam'] },
  { key: 'vizianagaram', label: 'Vizianagaram', col: 6, row: 1, aliases: [] },
  { key: 'alluri', label: 'Alluri Sitharama Raju', col: 5, row: 1, aliases: ['asr', 'paderu'] },
  { key: 'visakhapatnam', label: 'Visakhapatnam', col: 7, row: 1, aliases: ['vizag'] },
  { key: 'anakapalli', label: 'Anakapalli', col: 6, row: 2, aliases: [] },
  { key: 'kakinada', label: 'Kakinada', col: 5, row: 2, aliases: [] },
  { key: 'eastgodavari', label: 'East Godavari', col: 4, row: 2, aliases: ['rajamahendravaram'] },
  { key: 'eluru', label: 'Eluru', col: 3, row: 2, aliases: [] },
  {
    key: 'konaseema',
    label: 'Dr. B.R. Ambedkar Konaseema',
    col: 5,
    row: 3,
    aliases: ['amalapuram'],
  },
  { key: 'westgodavari', label: 'West Godavari', col: 4, row: 3, aliases: ['bhimavaram'] },
  { key: 'ntr', label: 'NTR', col: 3, row: 3, aliases: ['vijayawada'] },
  { key: 'krishna', label: 'Krishna', col: 4, row: 4, aliases: ['machilipatnam'] },
  { key: 'palnadu', label: 'Palnadu', col: 2, row: 3, aliases: ['narasaraopet'] },
  { key: 'guntur', label: 'Guntur', col: 3, row: 4, aliases: [] },
  { key: 'bapatla', label: 'Bapatla', col: 3, row: 5, aliases: [] },
  { key: 'prakasam', label: 'Prakasam', col: 2, row: 4, aliases: ['ongole', 'markapuram'] },
  { key: 'kurnool', label: 'Kurnool', col: 0, row: 4, aliases: [] },
  { key: 'nandyal', label: 'Nandyal', col: 1, row: 4, aliases: [] },
  { key: 'nellore', label: 'Sri Potti Sriramulu Nellore', col: 2, row: 5, aliases: ['spsr'] },
  {
    key: 'anantapur',
    label: 'Anantapur',
    col: 0,
    row: 5,
    aliases: ['anantapuramu', 'ananthapuramu'],
  },
  { key: 'kadapa', label: 'YSR Kadapa', col: 1, row: 5, aliases: ['ysr', 'cuddapah'] },
  { key: 'sathyasai', label: 'Sri Sathya Sai', col: 0, row: 6, aliases: ['puttaparthi'] },
  { key: 'annamayya', label: 'Annamayya', col: 1, row: 6, aliases: ['rayachoti'] },
  { key: 'tirupati', label: 'Tirupati', col: 2, row: 6, aliases: [] },
  { key: 'chittoor', label: 'Chittoor', col: 1, row: 7, aliases: [] },
]

export const tileColumns = 8

function compact(value) {
  return String(value || '')
    .toLocaleLowerCase()
    .replace(/[^a-z]/g, '')
}

export function tileFor(name) {
  const text = compact(name)
  if (!text) return null
  return (
    tiles.find((tile) => compact(tile.label) === text) ||
    tiles.find((tile) => [tile.key, ...tile.aliases].some((alias) => text.includes(alias))) ||
    null
  )
}

// Districts the layout does not know (a new or renamed district, test data) are still shown, in
// a row of their own below the state, so no count is ever hidden.
export function layoutDistricts(districts = []) {
  const used = new Set()
  let overflow = 0
  return districts.map((district) => {
    const tile = tileFor(district.districtName)
    if (tile && !used.has(tile.key)) {
      used.add(tile.key)
      return { ...district, col: tile.col, row: tile.row, schematic: true }
    }
    const index = overflow++
    return {
      ...district,
      col: index % tileColumns,
      row: 9 + Math.floor(index / tileColumns),
      schematic: false,
    }
  })
}

// Tiles as GeoJSON in a made-up coordinate space near AP's real longitude and latitude, so
// MapLibre can draw, fit and hit-test them like any other polygon layer.
const origin = { lng: 76.8, lat: 19.4 }
const size = 0.9
const gap = 0.08

export function tilesGeoJson(placed) {
  return {
    type: 'FeatureCollection',
    features: placed.map((district) => {
      const west = origin.lng + district.col * (size + gap)
      const north = origin.lat - district.row * (size + gap)
      const east = west + size
      const south = north - size
      return {
        type: 'Feature',
        id: district.districtId,
        properties: {
          districtId: district.districtId,
          name: district.districtName,
          count: district.count,
          centerLng: (west + east) / 2,
          centerLat: (north + south) / 2,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [west, north],
              [east, north],
              [east, south],
              [west, south],
              [west, north],
            ],
          ],
        },
      }
    }),
  }
}

export function boundsOf(geojson) {
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  for (const feature of geojson.features) {
    for (const [lng, lat] of feature.geometry.coordinates[0]) {
      west = Math.min(west, lng)
      east = Math.max(east, lng)
      south = Math.min(south, lat)
      north = Math.max(north, lat)
    }
  }
  return [
    [west, south],
    [east, north],
  ]
}
