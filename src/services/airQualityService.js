/**
 * Air Quality and Geocoding Service.
 * Default provider: Open-Meteo Air Quality & Geocoding API (Free, global, no API key required).
 * If live data can't be loaded this throws: invented numbers must never reach a health verdict.
 */

import { calculateAqiFromPollutants, calculateIndiaAqi, reading } from '../engine/aqiCalculators.js'

// Predefined major urban centers for instant quick-selection
export const POPULAR_CITIES = [
  { name: 'Delhi', state: 'Delhi', country: 'India', lat: 28.6139, lon: 77.2090 },
  { name: 'Mumbai', state: 'Maharashtra', country: 'India', lat: 19.0760, lon: 72.8777 },
  { name: 'Bengaluru', state: 'Karnataka', country: 'India', lat: 12.9716, lon: 77.5946 },
  { name: 'Kolkata', state: 'West Bengal', country: 'India', lat: 22.5726, lon: 88.3639 },
  { name: 'London', state: 'England', country: 'United Kingdom', lat: 51.5074, lon: -0.1278 },
  { name: 'New York', state: 'New York', country: 'United States', lat: 40.7128, lon: -74.0060 },
  { name: 'Los Angeles', state: 'California', country: 'United States', lat: 34.0522, lon: -118.2437 },
]

/**
 * Searches locations using Open-Meteo Geocoding API
 */
export async function searchLocations(query, signal) {
  if (!query || query.trim().length < 2) return []

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=en&format=json`
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error('Geocoding request failed')
    const data = await res.json()

    if (!data.results || !Array.isArray(data.results)) {
      return []
    }

    return data.results.map((r) => ({
      name: r.name,
      state: r.admin1 || '',
      country: r.country || '',
      countryCode: r.country_code || '',
      lat: r.latitude,
      lon: r.longitude,
      display: [r.name, r.admin1, r.country].filter((x, i, all) => x && all.indexOf(x) === i).join(', '),
    }))
  } catch (err) {
    if (signal?.aborted) return []
    console.warn('Geocoding fetch failed, falling back to local matches:', err)
    // Local filter fallback
    const q = query.trim().toLowerCase()
    return POPULAR_CITIES.filter((c) =>
      c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
    ).map((c) => ({
      ...c,
      display: `${c.name}, ${c.country}`,
    }))
  }
}

/** The US AQI right now for several places, in one request. A place without a reading is null. */
export async function fetchCurrentAqi(places, signal) {
  if (!places.length) return []
  const params = new URLSearchParams({ latitude: places.map((p) => p.lat).join(), longitude: places.map((p) => p.lon).join(), current: 'us_aqi' })
  const timeout = AbortSignal.timeout(10_000)
  const res = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  if (!res.ok) throw new Error(`Open-Meteo returned status ${res.status}`)
  const found = [await res.json()].flat() // one place comes back on its own, several as a list
  return places.map((_, i) => {
    const aqi = reading(found[i]?.current?.us_aqi)
    return aqi === null ? null : Math.round(aqi)
  })
}

const round1 = (v) => {
  const n = reading(v)
  return n === null ? null : Math.round(n * 10) / 10
}

/** The reported US AQI, else one worked out from particles, else null. */
function aqiOf(reported, pm2_5, pm10) {
  const direct = reading(reported)
  if (direct !== null) return Math.round(direct)
  return reading(pm2_5) === null && reading(pm10) === null ? null : calculateAqiFromPollutants({ pm2_5, pm10 })
}

/** The average of the `hours` up to and including hour i, or null if over a quarter of them are missing. */
function averageUpTo(values, i, hours) {
  if (!Array.isArray(values) || i < 0) return null
  const known = values.slice(Math.max(0, i - hours + 1), i + 1).map(reading).filter((v) => v !== null)
  return known.length >= hours * 0.75 ? known.reduce((a, b) => a + b, 0) / known.length : null
}

/** Turns Open-Meteo's answer into what the app uses. Missing readings stay null. */
export function parseAirQuality(data) {
  const current = data?.current || {}
  const hourly = data?.hourly || {}
  const times = Array.isArray(hourly.time) ? hourly.time : []

  const aqi = aqiOf(current.us_aqi, current.pm2_5, current.pm10)
  if (aqi === null) throw new Error('No air quality reading for this place')

  // Both are local to the place, so "this hour" is a plain text comparison
  const thisHour = String(current.time || '').slice(0, 13)
  const start = Math.max(0, times.findIndex((time) => time.slice(0, 13) >= thisHour))

  // India has one time zone and shares it with nobody, so it also identifies "my location"
  const inIndia = data?.timezone === 'Asia/Kolkata' || data?.timezone === 'Asia/Calcutta'
  const indiaAt = (i) => {
    if (!inIndia) return null
    const co = averageUpTo(hourly.carbon_monoxide, i, 8)
    return calculateIndiaAqi({
      pm2_5: averageUpTo(hourly.pm2_5, i, 24),
      pm10: averageUpTo(hourly.pm10, i, 24),
      no2: averageUpTo(hourly.nitrogen_dioxide, i, 24),
      so2: averageUpTo(hourly.sulphur_dioxide, i, 24),
      o3: averageUpTo(hourly.ozone, i, 8),
      co: co === null ? null : co / 1000,
    })
  }
  // The day BEFORE the hour, so a spike is not hidden by being part of its own average
  const pm25Before = (i) => round1(averageUpTo(hourly.pm2_5, i - 1, 24))

  const forecast = times.slice(start, start + 24).flatMap((time, n) => {
    const i = start + n
    const hourAqi = aqiOf(hourly.us_aqi?.[i], hourly.pm2_5?.[i], hourly.pm10?.[i])
    if (hourAqi === null) return []
    return [{
      time,
      aqi: hourAqi,
      pm2_5: round1(hourly.pm2_5?.[i]),
      pm10: round1(hourly.pm10?.[i]),
      o3: round1(hourly.ozone?.[i]),
      no2: round1(hourly.nitrogen_dioxide?.[i]),
      pm2_5_avg: pm25Before(i),
      india: indiaAt(i),
    }]
  })

  const co = reading(current.carbon_monoxide)
  return {
    aqi,
    india: indiaAt(start),
    pollutants: {
      pm2_5: round1(current.pm2_5),
      pm2_5_avg: pm25Before(start),
      pm10: round1(current.pm10),
      o3: round1(current.ozone),
      no2: round1(current.nitrogen_dioxide),
      so2: round1(current.sulphur_dioxide),
      co: co === null ? null : Math.round(co / 10) / 100, // mg/m³
    },
    forecast,
    updatedAt: current.time || null,
    zone: data?.timezone_abbreviation || '',
  }
}

/** Current air quality and the next 24 hours for a place. Throws if it can't be had. */
export async function fetchAirQualityData(lat, lon, signal) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone',
    hourly: 'us_aqi,pm10,pm2_5,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide',
    past_days: '1', // for the 24-hour averages
    forecast_days: '3',
    timezone: 'auto',
  })
  const timeout = AbortSignal.timeout(10_000)
  const res = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!res.ok) throw new Error(`Open-Meteo returned status ${res.status}`)
  return parseAirQuality(await res.json())
}
