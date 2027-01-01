import { useState, useEffect, useRef } from 'react'
import { MapPin, Search, Navigation, Loader2 } from 'lucide-react'
import { searchLocations, POPULAR_CITIES } from '../services/airQualityService.js'
import { fill } from '../services/translations.js'
import Card from './Card.jsx'

const samePlace = (a, b) => a?.lat === b.lat && a?.lon === b.lon

export default function LocationSelector({ currentLocation, onSelectLocation, t }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null) // null until a search has answered
  const [searching, setSearching] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [geoError, setGeoError] = useState(null)
  const boxRef = useRef(null)
  const text = query.trim()

  useEffect(() => {
    setActive(-1)
    setResults(null)
    if (text.length < 2) {
      setSearching(false)
      setIsOpen(false)
      return
    }
    // A slow answer to an earlier query must not replace the newer one
    const controller = new AbortController()
    setSearching(true)
    const timer = setTimeout(async () => {
      const found = await searchLocations(text, controller.signal)
      if (controller.signal.aborted) return
      setResults(found)
      setSearching(false)
      setIsOpen(true)
    }, 280)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [text])

  useEffect(() => {
    const close = (e) => { if (!boxRef.current?.contains(e.target)) setIsOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  const select = (loc) => {
    setGeoError(null)
    setQuery('')
    setIsOpen(false)
    onSelectLocation(loc)
  }

  const onKeyDown = (e) => {
    const n = results?.length || 0
    if (e.key === 'Escape') setIsOpen(false)
    else if (n === 0) return
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setIsOpen(true)
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % n : (i <= 0 ? n : i) - 1))
    } else if (e.key === 'Enter' && isOpen) {
      e.preventDefault()
      select(results[Math.max(active, 0)])
    }
  }

  const detect = () => {
    setGeoError(null)
    if (!navigator.geolocation) return setGeoError('geoUnsupported')
    setDetecting(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDetecting(false)
        // About 1 km: plenty for air quality, and it keeps an exact address out of the request
        select({ name: t.myLocation, mine: true, lat: Math.round(coords.latitude * 100) / 100, lon: Math.round(coords.longitude * 100) / 100 })
      },
      (err) => {
        setDetecting(false)
        setGeoError(err.code === err.PERMISSION_DENIED ? 'geoDenied' : 'geoFailed')
      },
      { timeout: 10_000, maximumAge: 300_000 },
    )
  }

  const showList = isOpen && results !== null
  return (
    <Card icon={MapPin} title={t.place} headingId="place-heading">
      <div className="space-y-3">
        <div className="relative" ref={boxRef}>
          <label htmlFor="city-search" className="sr-only">{t.locationSection}</label>
          <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            id="city-search"
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            aria-expanded={showList}
            aria-autocomplete="list"
            aria-controls="location-results"
            aria-activedescendant={showList && active >= 0 ? `place-${active}` : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => results && setIsOpen(true)}
            onKeyDown={onKeyDown}
            placeholder={t.searchPlaceholder}
            className="field w-full min-h-[48px] pl-11 pr-11 rounded-2xl text-base sm:text-sm"
          />
          {searching && <Loader2 className="w-4 h-4 text-teal-500 animate-spin absolute right-4 top-1/2 -translate-y-1/2" aria-hidden="true" />}
          {showList && (
            <div className="absolute inset-x-0 top-full mt-2 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/60 z-30 max-h-72 overflow-auto p-1.5">
              <ul id="location-results" role="listbox" aria-label={t.locationSection}>
                {results.map((loc, i) => (
                  <li
                    key={`${loc.lat},${loc.lon}`}
                    id={`place-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onClick={() => select(loc)}
                    onPointerMove={() => setActive(i)}
                    className={`px-3.5 py-3 text-sm rounded-xl cursor-pointer flex items-center justify-between gap-3 ${i === active ? 'bg-teal-500/10 text-teal-200' : 'text-slate-200'}`}
                  >
                    <span>{loc.display}</span>
                    <span className="font-mono text-[11px] text-slate-500">{loc.countryCode}</span>
                  </li>
                ))}
              </ul>
              {results.length === 0 && <p role="status" className="px-3.5 py-3 text-sm text-slate-400">{fill(t.noResults, { query: text })}</p>}
            </div>
          )}
        </div>

        <button type="button" onClick={detect} disabled={detecting} className="chip w-full min-h-[48px] justify-center rounded-2xl text-sm">
          {detecting ? <Loader2 className="w-4 h-4 animate-spin text-teal-500" aria-hidden="true" /> : <Navigation className="w-4 h-4 text-teal-500" aria-hidden="true" />}
          {detecting ? t.detectingLocation : t.useMyLocation}
        </button>
        {geoError && <p role="alert" className="text-sm text-amber-300 leading-relaxed">{t[geoError]}</p>}

        <div>
          <p className="eyebrow mb-2.5 mt-1" id="popular-label">{t.popularCities}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="popular-label">
            {POPULAR_CITIES.map((c) => (
              <button key={c.name} type="button" aria-pressed={samePlace(currentLocation, c)} onClick={() => select(c)} className={`chip rounded-full text-[13px] ${samePlace(currentLocation, c) ? 'chip-on' : ''}`}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}
