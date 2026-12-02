import { useEffect, useRef, useState } from 'react'

export type MapPinPlace = {
  id: number
  name: string
  detail: string
  lat: number
  lng: number
}

type LatLng = { lat: number; lng: number }

type GoogleInfo = {
  setContent: (html: string) => void
  open: (options: { map: GoogleMap; anchor: GoogleMarker }) => void
}

type GoogleMarker = {
  setMap: (map: GoogleMap | null) => void
  addListener: (event: string, handler: () => void) => void
}

type GoogleMap = {
  fitBounds: (bounds: { extend: (point: LatLng) => void }, padding?: number) => void
  panTo: (point: LatLng) => void
  setCenter: (point: LatLng) => void
  setZoom: (zoom: number) => void
  getZoom: () => number | undefined
}

type GoogleNamespace = {
  maps: {
    Map: new (element: HTMLElement, options: object) => GoogleMap
    Marker: new (options: object) => GoogleMarker
    LatLngBounds: new () => { extend: (point: LatLng) => void }
    InfoWindow: new () => GoogleInfo
  }
}

declare global {
  interface Window {
    google?: GoogleNamespace
    gm_authFailure?: () => void
  }
}

const scripts = new Map<string, Promise<void>>()

function loadGoogleMaps(apiKey: string) {
  const cached = scripts.get(apiKey)
  if (cached) return cached
  const pending = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('load'))
    document.head.appendChild(script)
  })
  scripts.set(apiKey, pending)
  return pending
}

function popup(place: MapPinPlace) {
  const detail = place.detail ? `<br>${escapeHtml(place.detail)}` : ''
  return `<strong>${escapeHtml(place.name)}</strong>${detail}`
}

/** Google map of the places already saved for this brand. The key is the one saved on the visible map. */
export function SavedPlacesMap({ places, activeId, apiKey }: { places: MapPinPlace[]; activeId: number | null; apiKey: string }) {
  const node = useRef<HTMLDivElement>(null)
  const mapRef = useRef<GoogleMap | null>(null)
  const markers = useRef<GoogleMarker[]>([])
  const info = useRef<GoogleInfo | null>(null)
  const fitted = useRef('')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const placeKey = places.map((place) => `${place.id}:${place.lat.toFixed(5)}:${place.lng.toFixed(5)}`).join('|')
  const placesRef = useRef(places)
  placesRef.current = places

  useEffect(() => {
    const key = apiKey.trim()
    if (key.length < 10) {
      setReady(false)
      setError('Save a Google map key to show this map.')
      return
    }
    let cancel = false
    const previous = window.gm_authFailure
    window.gm_authFailure = () => {
      if (!cancel) setError('Google rejected this map key in the browser. Allow this website on the key and turn on Maps JavaScript API.')
    }
    setError('')
    setReady(false)
    void loadGoogleMaps(key)
      .then(() => { if (!cancel) setReady(true) })
      .catch(() => { if (!cancel) setError('Google Maps could not load. Turn on Maps JavaScript API for this key.') })
    return () => {
      cancel = true
      window.gm_authFailure = previous
    }
  }, [apiKey])

  useEffect(() => {
    const host = node.current
    const google = window.google
    if (!ready || !host || !google) return
    host.replaceChildren()
    const first = placesRef.current[0]
    const map = new google.maps.Map(host, {
      center: { lat: first?.lat ?? 51.47, lng: first?.lng ?? -0.45 },
      zoom: 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
    })
    mapRef.current = map
    info.current = new google.maps.InfoWindow()
    fitted.current = ''
    return () => {
      mapRef.current = null
      markers.current = []
      info.current = null
      host.replaceChildren()
    }
  }, [ready])

  useEffect(() => {
    const map = mapRef.current
    const google = window.google
    const current = placesRef.current
    const windowInfo = info.current
    if (!map || !google || !windowInfo || !current.length) return
    for (const marker of markers.current) marker.setMap(null)
    const bounds = new google.maps.LatLngBounds()
    markers.current = current.map((place) => {
      const position = { lat: place.lat, lng: place.lng }
      const marker = new google.maps.Marker({ position, map, title: place.name })
      marker.addListener('click', () => {
        windowInfo.setContent(popup(place))
        windowInfo.open({ map, anchor: marker })
      })
      bounds.extend(position)
      if (place.id === activeId) {
        windowInfo.setContent(popup(place))
        windowInfo.open({ map, anchor: marker })
      }
      return marker
    })
    const chosen = current.find((place) => place.id === activeId)
    if (fitted.current !== placeKey) {
      fitted.current = placeKey
      if (current.length === 1) {
        map.setCenter({ lat: current[0].lat, lng: current[0].lng })
        map.setZoom(14)
      } else map.fitBounds(bounds, 36)
    } else if (chosen) {
      map.panTo({ lat: chosen.lat, lng: chosen.lng })
      map.setZoom(Math.max(map.getZoom() ?? 12, 14))
    }
  }, [ready, placeKey, activeId])

  return (
    <div className="relative h-72 w-full bg-[var(--tint-2)]">
      <div ref={node} className="h-full w-full" role="img" aria-label="Google map of saved places" />
      {!ready && !error && <p className="absolute inset-0 grid place-items-center text-[13px] text-muted">Loading Google Maps…</p>}
      {error && <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-[13px] text-muted">{error}</p>}
    </div>
  )
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
