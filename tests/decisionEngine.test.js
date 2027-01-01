import { describe, it, expect } from 'vitest'
import { evaluateAirQuality, calculateBestTimeWindow, conditionsFor } from '../src/engine/decisionEngine.js'

describe('Decision Engine - Rule-based Logical Advisory', () => {
  it('returns GO for general adult with low AQI', () => {
    const result = evaluateAirQuality({
      aqi: 25,
      pollutants: { pm2_5: 6, pm10: 15, o3: 20, no2: 10 },
      sensitivity: 'general',
      activity: 'running',
    })

    expect(result.verdict).toBe('GO')
    expect(result.riskLevel).toBe('low')
    expect(result.maskRecommendation.required).toBe(false)
    expect(result.ventilationAdvisory.openWindows).toBe(true)
  })

  it('advises LIMIT or AVOID for asthma patients at moderate AQI during vigorous running', () => {
    const result = evaluateAirQuality({
      aqi: 75,
      pollutants: { pm2_5: 24, pm10: 45, o3: 50 },
      sensitivity: 'asthma',
      activity: 'running',
    })

    expect(result.verdict).toBe('LIMIT')
    expect(result.riskLevel).toBe('moderate')
    expect(result.reasons.some((r) => r.includes('moderate AQI'))).toBe(true)
  })

  it('recommends N95 mask when AQI exceeds unhealthy threshold (150+)', () => {
    const result = evaluateAirQuality({
      aqi: 165,
      pollutants: { pm2_5: 85, pm10: 120 },
      sensitivity: 'general',
      activity: 'commute',
    })

    expect(result.maskRecommendation.required).toBe(true)
    expect(result.maskRecommendation.type).toContain('N95')
  })

  it('recommends AVOID and keeping windows closed during severe pollution', () => {
    const result = evaluateAirQuality({
      aqi: 280,
      pollutants: { pm2_5: 230, pm10: 310 },
      sensitivity: 'child',
      activity: 'child_play',
    })

    expect(result.verdict).toBe('AVOID')
    expect(result.riskLevel).toBe('high')
    expect(result.ventilationAdvisory.openWindows).toBe(false)
    expect(result.ventilationAdvisory.action).toContain('Keep Windows Closed')
  })

  it('correctly handles window ventilation activity', () => {
    // When air is dirty, ventilate verdict should be AVOID
    const dirtyAir = evaluateAirQuality({
      aqi: 140,
      pollutants: { pm2_5: 55 },
      activity: 'ventilation',
    })
    expect(dirtyAir.verdict).toBe('AVOID')
    expect(dirtyAir.verdictTitle).toBe('Keep Windows Closed')

    // When air is clean, ventilate verdict should be GO
    const cleanAir = evaluateAirQuality({
      aqi: 30,
      pollutants: { pm2_5: 8 },
      activity: 'ventilation',
    })
    expect(cleanAir.verdict).toBe('GO')
    expect(cleanAir.verdictTitle).toBe('Safe to Ventilate')
  })

  it('computes the best time window from the 24-hour forecast', () => {
    const mockForecast = [
      { time: '2026-11-26T08:00:00Z', aqi: 180, pm2_5: 110 },
      { time: '2026-11-26T09:00:00Z', aqi: 150, pm2_5: 90 },
      { time: '2026-11-26T14:00:00Z', aqi: 45, pm2_5: 12 }, // cleanest window
      { time: '2026-11-26T18:00:00Z', aqi: 160, pm2_5: 95 },
    ]

    const window = calculateBestTimeWindow(mockForecast, 'general', 'running')
    expect(window.hasRecommendation).toBe(true)
    expect(window.bestAqi).toBe(45)
    expect(window.advice).toContain('lowest expected AQI')
  })

  it('gives no verdict when the AQI is unknown, rather than calling the air clean', () => {
    for (const aqi of [null, undefined, NaN, '', -1]) expect(evaluateAirQuality({ aqi })).toBeNull()
  })

  it('treats playground time as a child even for a general profile', () => {
    expect(evaluateAirQuality({ aqi: 120, activity: 'child_play' }).verdict).toBe('LIMIT')
  })

  it('never says to open windows while the flag says to keep them closed', () => {
    const { ventilationAdvisory: v } = evaluateAirQuality({ aqi: 55, pollutants: { pm2_5: 28 } })
    expect(v.openWindows).toBe(false)
    expect(v.action).not.toContain('Open Windows')
  })

  it('agrees with the AQI category at its edges', () => {
    expect(evaluateAirQuality({ aqi: 200, activity: 'commute' }).verdict).toBe('LIMIT')
    expect(evaluateAirQuality({ aqi: 201, activity: 'commute' }).verdict).toBe('AVOID')
  })

  it('gives the same window advice in the verdict and on the card', () => {
    const card = { GO: 'Open Windows for Fresh Air', LIMIT: 'Brief Airing Only', AVOID: 'Keep Windows Closed' }
    for (const aqi of [20, 50, 55, 75, 90, 91, 160])
      for (const pm2_5 of [5, 18, 28, 40]) {
        const d = evaluateAirQuality({ aqi, activity: 'ventilation', pollutants: { pm2_5 } })
        expect(d.ventilationAdvisory.action).toBe(card[d.verdict])
      }
  })

  it('has a Hindi version of every reason', () => {
    for (const aqi of [20, 80, 130, 180, 250, 350])
      for (const activity of ['running', 'commute', 'ventilation', 'child_play']) {
        const d = evaluateAirQuality({ aqi, activity, sensitivity: 'asthma', pollutants: { pm2_5: 90, o3: 200 } })
        expect(d.hindiReasons).toHaveLength(d.reasons.length)
        d.hindiReasons.forEach((r) => expect(r).toMatch(/[\u0900-\u097F]/))
      }
  })

  it('uses the worst hour of the next planned window', () => {
    const forecast = Array.from({ length: 24 }, (_, i) => {
      const h = (20 + i) % 24
      return { time: `2026-11-${h >= 20 ? 26 : 27}T${String(h).padStart(2, '0')}:00`, aqi: 100 + h }
    })
    expect(conditionsFor('morning', forecast)).toMatchObject({ aqi: 109, time: '2026-11-27T09:00' })
    expect(conditionsFor('night', forecast).aqi).toBe(123)
    expect(conditionsFor('now', forecast)).toBeNull()
  })

  it('is more careful while PM2.5 is spiking, even if the AQI still looks fine', () => {
    const at = (pm2_5, more) => evaluateAirQuality({ aqi: 60, pollutants: { pm2_5, pm2_5_avg: 15 }, ...more })
    expect(at(15).verdict).toBe('GO')
    expect(at(45)).toMatchObject({ verdict: 'LIMIT', maskRecommendation: { required: false } })
    expect(at(90).verdict).toBe('LIMIT')
    expect(at(90, { activity: 'running' }).verdict).toBe('AVOID')
    expect(at(90, { sensitivity: 'asthma' }).verdict).toBe('AVOID')
    expect(at(90).maskRecommendation.required).toBe(true)
    expect(at(150).verdict).toBe('AVOID')
    expect(at(90).reasons.join()).toContain('jumped to 90')
    expect(at(90).reasons.join()).not.toContain('acceptable')
    expect(at(90).hindiReasons).toHaveLength(at(90).reasons.length)
  })

  it('says so when even the cleanest hour is unhealthy', () => {
    const w = calculateBestTimeWindow([{ time: '2026-11-26T14:00', aqi: 240 }, { time: '2026-11-26T15:00', aqi: 230 }])
    expect(w).toMatchObject({ poor: true, bestAqi: 235, start: '2:00 PM', end: '4:00 PM' })
  })
})
