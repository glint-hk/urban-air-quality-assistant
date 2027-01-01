import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseAirQuality, fetchAirQualityData, fetchCurrentAqi } from '../src/services/airQualityService.js'

const hours = Array.from({ length: 48 }, (_, i) => `2026-11-${26 + Math.floor(i / 24)}T${String(i % 24).padStart(2, '0')}:00`)
const answer = (current = {}) => ({
  current: { time: '2026-11-26T17:30', us_aqi: 88, pm2_5: 30.04, ...current },
  hourly: { time: hours, us_aqi: hours.map((_, i) => i) },
})

describe('Air quality data', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts the forecast at the current hour of the place, not of UTC or the viewer', () => {
    const { forecast } = parseAirQuality(answer())
    expect(forecast[0].time).toBe('2026-11-26T17:00')
    expect(forecast).toHaveLength(24)
  })

  it('keeps missing readings missing', () => {
    const { pollutants } = parseAirQuality(answer())
    expect(pollutants.pm2_5).toBe(30)
    expect(pollutants.o3).toBeNull()
  })

  it('averages the past day for India, and only for India', () => {
    const all = (v) => hours.map(() => v)
    const hourly = { time: hours, us_aqi: all(90), pm2_5: hours.map((_, i) => (i < 30 ? 60 : 200)), pm10: all(80), nitrogen_dioxide: all(20), ozone: all(40), carbon_monoxide: all(500) }
    const data = { current: { time: '2026-11-27T06:15', us_aqi: 90, pm2_5: 200 }, hourly }
    const india = parseAirQuality({ ...data, timezone: 'Asia/Kolkata' })
    expect(india.pollutants.pm2_5_avg).toBe(60) // the 24 hours before this one
    expect(india.india).toMatchObject({ main: 'pm2_5', category: 'Moderately polluted' }) // (23 × 60 + 200) / 24 = 65.8
    expect(india.forecast[3].india.aqi).toBeGreaterThan(india.india.aqi)
    expect(parseAirQuality({ ...data, timezone: 'Europe/London' }).india).toBeNull()
  })

  it('shows no average when too much of the day is missing', () => {
    const early = { ...answer(), timezone: 'Asia/Kolkata' }
    early.hourly.pm2_5 = hours.map((_, i) => (i > 14 ? 50 : null))
    expect(parseAirQuality(early).pollutants.pm2_5_avg).toBeNull()
  })

  it('throws instead of inventing numbers', async () => {
    expect(() => parseAirQuality({ current: { time: '2026-11-26T17:30' } })).toThrow()
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 503 }))
    await expect(fetchAirQualityData(1, 2)).rejects.toThrow('503')
  })
})

describe('Readings for several places', () => {
  afterEach(() => vi.unstubAllGlobals())
  const reply = (body) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => body })))
  const places = [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }]

  it('asks once, keeps the order, and leaves a missing reading empty', async () => {
    reply([{ current: { us_aqi: 41.6 } }, { current: { us_aqi: null } }])
    expect(await fetchCurrentAqi(places)).toEqual([42, null])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('latitude')).toBe('1,3')
  })
  it('handles the single answer for one place', async () => {
    reply({ current: { us_aqi: 90 } })
    expect(await fetchCurrentAqi(places.slice(0, 1))).toEqual([90])
  })
})
