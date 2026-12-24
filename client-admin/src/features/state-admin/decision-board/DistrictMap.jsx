import { useEffect, useMemo, useRef, useState } from 'react'
import { boundsOf, layoutDistricts, tilesGeoJson } from './districtTiles'

function supportsWebGl() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function cssColor(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value ? `rgb(${value.split(/\s+/).join(', ')})` : fallback
}

// District map with application counts. MapLibre draws the tiles (or licensed boundaries passed
// as `geojson`); the list beside it carries the same counts for keyboard and screen-reader use
// and is what filters the board, so the canvas is never the only way in.
export function DistrictMap({ districts, selectedId, onSelect, metricLabel, geojson, theme }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const markers = useRef([])
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect
  const metricLabelRef = useRef(metricLabel)
  metricLabelRef.current = metricLabel
  const [state, setState] = useState('loading')
  const placed = useMemo(() => layoutDistricts(districts), [districts])
  const data = useMemo(() => geojson || tilesGeoJson(placed), [geojson, placed])
  const max = Math.max(1, ...districts.map((district) => district.count))

  useEffect(() => {
    if (!container.current || !supportsWebGl()) {
      setState('unavailable')
      return undefined
    }
    let cancelled = false
    let map
    Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')])
      .then(([module]) => {
        if (cancelled) return
        const maplibregl = module.default || module
        map = new maplibregl.Map({
          container: container.current,
          style: {
            version: 8,
            sources: {},
            layers: [
              {
                id: 'background',
                type: 'background',
                paint: { 'background-color': cssColor('--pathway-surface-muted', '#f1f5f9') },
              },
            ],
          },
          bounds: boundsOf(data),
          fitBoundsOptions: { padding: 16 },
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        })
        map.touchZoomRotate.disableRotation()
        map.scrollZoom.disable()
        map
          .getCanvas()
          .setAttribute(
            'aria-label',
            `Schematic district map shaded by ${metricLabelRef.current.toLocaleLowerCase()}. The list next to it has the same figures.`,
          )
        map.on('load', () => {
          map.addSource('districts', { type: 'geojson', data, promoteId: 'districtId' })
          map.addLayer({
            id: 'district-fill',
            type: 'fill',
            source: 'districts',
            paint: {
              'fill-color': [
                'interpolate',
                ['linear'],
                ['get', 'count'],
                0,
                '#e8f3ec',
                max,
                '#145238',
              ],
              'fill-opacity': 0.9,
            },
          })
          map.addLayer({
            id: 'district-outline',
            type: 'line',
            source: 'districts',
            paint: {
              'line-color': [
                'case',
                ['boolean', ['feature-state', 'selected'], false],
                '#c2410c',
                '#ffffff',
              ],
              'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 3, 1],
            },
          })
          map.on('click', 'district-fill', (event) => {
            const id = event.features?.[0]?.properties?.districtId
            if (id) selectRef.current(id)
          })
          map.on('mouseenter', 'district-fill', () => {
            map.getCanvas().style.cursor = 'pointer'
          })
          map.on('mouseleave', 'district-fill', () => {
            map.getCanvas().style.cursor = ''
          })
          mapRef.current = { map, maplibregl }
          setState('ready')
        })
      })
      .catch(() => {
        if (!cancelled) setState('unavailable')
      })
    return () => {
      cancelled = true
      markers.current.forEach((marker) => marker.remove())
      markers.current = []
      map?.remove()
      mapRef.current = null
    }
    // The map is created once; data and selection updates are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme])

  useEffect(() => {
    if (state !== 'ready' || !mapRef.current) return
    const { map, maplibregl } = mapRef.current
    map.getSource('districts')?.setData(data)
    map.setPaintProperty('district-fill', 'fill-color', [
      'interpolate',
      ['linear'],
      ['get', 'count'],
      0,
      '#e8f3ec',
      max,
      '#145238',
    ])
    markers.current.forEach((marker) => marker.remove())
    markers.current = data.features.map((feature) => {
      const element = document.createElement('span')
      element.className =
        'pointer-events-none rounded bg-white/90 px-1 text-[11px] font-bold leading-4 text-slate-900 shadow'
      element.textContent = String(feature.properties.count)
      element.setAttribute('aria-hidden', 'true')
      const center =
        feature.properties.centerLng !== undefined
          ? [feature.properties.centerLng, feature.properties.centerLat]
          : boundsOf({ features: [feature] }).reduce((a, b) => [
              (a[0] + b[0]) / 2,
              (a[1] + b[1]) / 2,
            ])
      return new maplibregl.Marker({ element }).setLngLat(center).addTo(map)
    })
  }, [data, max, state])

  useEffect(() => {
    if (state !== 'ready' || !mapRef.current) return
    const { map } = mapRef.current
    for (const feature of data.features) {
      map.setFeatureState(
        { source: 'districts', id: feature.properties.districtId },
        { selected: feature.properties.districtId === selectedId },
      )
    }
  }, [data, selectedId, state])

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <figure className="m-0">
        <div
          ref={container}
          className="h-80 w-full overflow-hidden rounded-card border border-border bg-surface-muted"
          data-map-state={state}
        />
        <figcaption className="mt-2 text-xs text-text-secondary">
          {geojson
            ? 'District boundaries from the configured map data.'
            : 'Schematic layout: one tile per district, placed approximately. Not a boundary map.'}
          {state === 'unavailable' &&
            ' The map needs WebGL, which this browser does not offer; use the list.'}
        </figcaption>
      </figure>
      <div>
        <p className="mb-2 text-sm font-semibold">{metricLabel} by district</p>
        <ul
          aria-label={`${metricLabel} by district`}
          className="grid max-h-80 gap-1 overflow-y-auto pr-1"
        >
          {[...districts]
            .sort(
              (first, second) =>
                second.count - first.count || first.districtName.localeCompare(second.districtName),
            )
            .map((district) => (
              <li key={district.districtId}>
                <button
                  type="button"
                  aria-pressed={district.districtId === selectedId}
                  onClick={() => onSelect(district.districtId)}
                  className="flex min-h-10 w-full items-center justify-between gap-2 rounded-control px-2 text-left text-sm hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-pressed:bg-accent aria-pressed:text-on-accent"
                >
                  <span className="truncate">{district.districtName}</span>
                  <span className="sr-only">: </span>
                  <span className="font-bold tabular-nums">{district.count}</span>
                </button>
              </li>
            ))}
        </ul>
      </div>
    </div>
  )
}
