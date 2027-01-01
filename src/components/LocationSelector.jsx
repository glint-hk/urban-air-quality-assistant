import { useState, useEffect, useRef } from 'react'
import { MapPin, Search, Navigation, Loader2, Bookmark, X } from 'lucide-react'
import { searchLocations, POPULAR_CITIES } from '../services/airQualityService.js'
import { getAqiCategory } from '../engine/aqiCalculators.js'
import { fill } from '../services/translations.js'
import Card from './Card.jsx'

const samePlace = (a, b) => a?.lat === b.lat && a?.lon === b.lon

function PlaceChip({ place, on, aqi, onSelect, children }) {
  return (
    <span className={`chip rounded-full text-[13px] !px-0 ${on ? 'chip-on' : ''}`}>
      <button type="button" aria-pressed={on} onClick={onSelect} className={`inline-flex items-center gap-2 min-h-[42px] rounded-full pl-4 ${children ? 'pr-1' : 'pr-4'}`}>
        {place.name}
        {Number.isFinite(aqi) && (
          <span className="inline-flex items-center gap-1.5 tabular-nums text-slate-100">
            <span className="sr-only">, US AQI</span>
            <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ background: getAqiCategory(aqi).color }} />
            {aqi}
          </span>
        )}
      </button>
      {children}
    </span>
  )
}

export default function LocationSelector({ currentLocation, onSelectLocation, saved, savePlace, removePlace, aqiAt, t }) {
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

  const aqiOf = (p) => aqiAt[`${p.lat},${p.lon}`]
  const canSave = !currentLocation.mine && ![...POPULAR_CITIES, ...saved].some((p) => samePlace(currentLocation, p))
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
                    <span className="font-mono text-xs text-slate-400">{loc.countryCode}</span>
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

        {canSave && (
          <button type="button" onClick={savePlace} className="chip w-full min-h-[48px] justify-center rounded-2xl text-sm">
            <Bookmark className="w-4 h-4 text-teal-500" aria-hidden="true" />
            {fill(t.savePlace, { place: currentLocation.name })}
          </button>
        )}

        {saved.length > 0 && (
          <div>
            <p className="eyebrow mb-2.5 mt-1" id="saved-label">{t.savedPlaces}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="saved-label">
              {saved.map((p) => (
                <PlaceChip key={`${p.lat},${p.lon}`} place={p} on={samePlace(currentLocation, p)} aqi={aqiOf(p)} onSelect={() => select(p)}>
                  <button type="button" onClick={() => removePlace(p)} aria-label={fill(t.removePlace, { place: p.name })} className="w-9 h-[42px] inline-flex items-center justify-center rounded-full text-slate-400 hover:text-slate-50">
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </PlaceChip>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="eyebrow mb-2.5 mt-1" id="popular-label">{t.popularCities}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="popular-label">
            {POPULAR_CITIES.map((c) => (
              <PlaceChip key={c.name} place={c} on={samePlace(currentLocation, c)} aqi={aqiOf(c)} onSelect={() => select(c)} />
            ))}
          </div>
          <p className="text-[13px] text-slate-400 mt-3">{t.chipNote}</p>
        </div>
      </div>
    </Card>
  )
}
