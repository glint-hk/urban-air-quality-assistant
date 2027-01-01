import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseAirQuality, fetchAirQualityData } from '../src/services/airQualityService.js'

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

  it('throws instead of inventing numbers', async () => {
    expect(() => parseAirQuality({ current: { time: '2026-11-26T17:30' } })).toThrow()
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 503 }))
    await expect(fetchAirQualityData(1, 2)).rejects.toThrow('503')
  })
})
