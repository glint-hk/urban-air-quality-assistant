import { useState, useEffect, useMemo, useCallback } from 'react'
import Header from './components/Header.jsx'
import LocationSelector from './components/LocationSelector.jsx'
import UserProfileForm from './components/UserProfileForm.jsx'
import VerdictCard, { VerdictSkeleton, VerdictUnavailable } from './components/VerdictCard.jsx'
import BestTimeWindow from './components/BestTimeWindow.jsx'
import PollutantBreakdown from './components/PollutantBreakdown.jsx'
import AIAssistantChat from './components/AIAssistantChat.jsx'
import A11yAnnouncer from './components/A11yAnnouncer.jsx'
import { POPULAR_CITIES, fetchAirQualityData, fetchCurrentAqi } from './services/airQualityService.js'
import { evaluateAirQuality, conditionsFor, clock, hourOf } from './engine/decisionEngine.js'
import { TRANSLATIONS, fill } from './services/translations.js'

const REFRESH_MS = 15 * 60_000

/** State kept on this device. The health profile is never stored. */
function useSaved(key, fallback, isValid) {
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`vayuvani.${key}`))
      return isValid(saved) ? saved : fallback
    } catch {
      return fallback
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(`vayuvani.${key}`, JSON.stringify(value))
    } catch { /* private mode or full: the app works without it */ }
  }, [key, value])
  return [value, setValue]
}

const isPlace = (p) => typeof p?.name === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lon)
const MAX_SAVED = 8

export default function App() {
  const [lang, setLang] = useSaved('lang', navigator.language?.startsWith('hi') ? 'hi' : 'en', (v) => v === 'en' || v === 'hi')
  const [highContrast, setHighContrast] = useSaved('contrast', false, (v) => typeof v === 'boolean')
  const [location, setLocation] = useSaved('place', POPULAR_CITIES[0], isPlace)
  const [saved, setSaved] = useSaved('places', [], (v) => Array.isArray(v) && v.length <= MAX_SAVED && v.every(isPlace))
  const [aqiAt, setAqiAt] = useState({}) // 'lat,lon' -> US AQI now, for the places to pick from
  const [announcement, setAnnouncement] = useState('')
  const [sensitivity, setSensitivity] = useState('general')
  const [activity, setActivity] = useState('general_outdoor')
  const [timeWindow, setTimeWindow] = useState('now')
  const [air, setAir] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  const t = TRANSLATIONS[lang]
  const place = location.mine ? t.myLocation : location.name

  useEffect(() => {
    document.documentElement.classList.toggle('hc', highContrast)
    document.documentElement.lang = lang
  }, [highContrast, lang])

  useEffect(() => {
    const controller = new AbortController()
    const load = async (quiet) => {
      if (!quiet) setAir({ status: 'loading' })
      try {
        const data = await fetchAirQualityData(location.lat, location.lon, controller.signal)
        setAir({ status: 'ready', data, at: Date.now() })
      } catch (err) {
        if (controller.signal.aborted) return
        console.warn('Air quality could not be loaded:', err.message)
        // A failed refresh keeps a recent reading, which shows its time. An old one is not worth keeping.
        setAir((prev) => (quiet && prev.status === 'ready' && Date.now() - prev.at < 2 * 3_600_000 ? prev : { status: 'failed' }))
      }
    }
    load(false)
    const timer = setInterval(() => load(true), REFRESH_MS)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [location.lat, location.lon, attempt])

  // The numbers on the place buttons are an extra: without them the buttons still work
  useEffect(() => {
    const controller = new AbortController()
    const places = [...POPULAR_CITIES, ...saved]
    const load = () => fetchCurrentAqi(places, controller.signal)
      .then((all) => setAqiAt(Object.fromEntries(places.map((p, i) => [`${p.lat},${p.lon}`, all[i]]))))
      .catch((err) => { if (!controller.signal.aborted) console.warn('Place readings could not be loaded:', err.message) })
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [saved])

  const data = air.status === 'ready' ? air.data : null

  const planned = useMemo(() => (data ? conditionsFor(timeWindow, data.forecast) : null), [data, timeWindow])
  const conditions = planned || data
  const decision = useMemo(
    () => (data && evaluateAirQuality({ aqi: conditions.aqi, pollutants: conditions.pollutants, sensitivity, activity, forecast: data.forecast })),
    [data, conditions, sensitivity, activity],
  )

  const note = !data
    ? null
    : timeWindow === 'now'
    ? data.updatedAt && fill(t.updated, { time: clock(hourOf(data.updatedAt)).replace(':00', data.updatedAt.slice(13, 16)) })
    : planned
    ? fill(t.forWindow, { time: clock(hourOf(planned.time)) })
    : t.windowMissing

  // Say the new verdict whenever it changes, whatever changed it
  const spoken = decision && `${place}. US AQI ${decision.aqi}. ${conditions.india ? `${t.indiaAqi} ${conditions.india.aqi}. ` : ''}${t.verdicts[decision.verdict]}: ${lang === 'hi' ? decision.verdictHindi : decision.verdictTitle}`
  useEffect(() => { if (spoken) setAnnouncement(spoken) }, [spoken])
  const announce = useCallback((msg) => setAnnouncement(msg), [])

  const savePlace = () => {
    setSaved((list) => [...list, location].slice(-MAX_SAVED))
    announce(fill(t.placeSaved, { place }))
  }
  const removePlace = (p) => {
    setSaved((list) => list.filter((x) => x.lat !== p.lat || x.lon !== p.lon))
    announce(fill(t.placeRemoved, { place: p.name }))
  }

  const advisorContext = useMemo(
    () => decision && {
      location: location.mine ? 'the user’s area' : location.name,
      sensitivity,
      activity,
      timeWindow: planned ? timeWindow : 'now',
      aqi: conditions.aqi,
      pollutants: conditions.pollutants,
      indiaAqi: conditions.india?.aqi ?? null,
      forecast: data.forecast.map(({ time, aqi }) => ({ time, aqi })),
    },
    [decision, location, sensitivity, activity, planned, timeWindow, conditions, data],
  )

  return (
    <div className="min-h-screen text-slate-100">
      <A11yAnnouncer message={announcement} />
      <Header lang={lang} setLang={setLang} highContrast={highContrast} setHighContrast={setHighContrast} t={t} />

      <main id="main-content" tabIndex={-1} className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5 sm:space-y-6 focus:outline-none">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-5 sm:gap-6 items-start">
          {/* On phones the order is place, verdict, profile: the answer comes before the fine-tuning */}
          <div className="lg:col-span-5 lg:row-start-1"><LocationSelector currentLocation={location} onSelectLocation={setLocation} {...{ saved, savePlace, removePlace, aqiAt, t }} /></div>
          <div className="lg:col-span-7 lg:row-start-1 lg:row-span-2 space-y-5 sm:space-y-6" aria-busy={air.status === 'loading'}>
            {air.status === 'loading' && <VerdictSkeleton text={fill(t.loading, { place })} />}
            {air.status === 'failed' && <VerdictUnavailable t={t} place={place} onRetry={() => setAttempt((n) => n + 1)} />}
            {decision && (
              <>
                <VerdictCard decision={decision} t={t} lang={lang} place={place} india={conditions.india} when={planned ? timeWindow : 'now'} note={note} />
                <BestTimeWindow bestTimeWindow={decision.bestTimeWindow} forecast={data.forecast} t={t} lang={lang} />
                <PollutantBreakdown pollutants={conditions.pollutants} t={t} />
              </>
            )}
          </div>
          <div className="lg:col-span-5 lg:row-start-2">
            <UserProfileForm {...{ sensitivity, setSensitivity, activity, setActivity, timeWindow, setTimeWindow, t }} />
          </div>
        </div>

        <AIAssistantChat context={advisorContext} t={t} lang={lang} announce={announce} />

        <footer className="pt-8 pb-10 border-t border-slate-800 text-center text-[13px] text-slate-400 leading-relaxed space-y-2">
          <p className="max-w-2xl mx-auto">{t.disclaimer}</p>
          <p>{t.credit}</p>
        </footer>
      </main>
    </div>
  )
}
