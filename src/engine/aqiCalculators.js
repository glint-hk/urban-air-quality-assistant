/**
 * US EPA AQI & WHO standard pollutant calculation utilities.
 */

// US EPA breakpoints, 24-hour averages in µg/m³. PM2.5 follows the May 2024 revision.
// `step` is the precision EPA truncates to first, so no reading can fall between two bands.
const PM25 = {
  step: 10,
  bands: [
    { cLow: 0.0, cHigh: 9.0, iLow: 0, iHigh: 50 },
    { cLow: 9.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
    { cLow: 55.5, cHigh: 125.4, iLow: 151, iHigh: 200 },
    { cLow: 125.5, cHigh: 225.4, iLow: 201, iHigh: 300 },
    { cLow: 225.5, cHigh: 325.4, iLow: 301, iHigh: 500 },
  ],
}

const PM10 = {
  step: 1,
  bands: [
    { cLow: 0, cHigh: 54, iLow: 0, iHigh: 50 },
    { cLow: 55, cHigh: 154, iLow: 51, iHigh: 100 },
    { cLow: 155, cHigh: 254, iLow: 101, iHigh: 150 },
    { cLow: 255, cHigh: 354, iLow: 151, iHigh: 200 },
    { cLow: 355, cHigh: 424, iLow: 201, iHigh: 300 },
    { cLow: 425, cHigh: 604, iLow: 301, iHigh: 500 },
  ],
}

/** A reading as a number, or null when it is missing or impossible. Never turns "unknown" into 0. */
export function reading(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

function calculateSubIndex(concentration, { step, bands }) {
  const raw = reading(concentration)
  if (raw === null) return 0
  const c = Math.floor(raw * step + 1e-9) / step
  const band = bands.find((b) => c <= b.cHigh)
  if (!band) return 500
  return Math.round(((band.iHigh - band.iLow) / (band.cHigh - band.cLow)) * (c - band.cLow) + band.iLow)
}

export function calculateAqiFromPollutants(pollutants = {}) {
  const safe = pollutants || {}
  const pm25Sub = calculateSubIndex(safe.pm2_5, PM25)
  const pm10Sub = calculateSubIndex(safe.pm10, PM10)

  // If provided directly via API, use max of calculated or provided
  const directAqi = Number(safe.aqi) || 0
  return Math.max(pm25Sub, pm10Sub, directAqi)
}

export function getAqiCategory(aqi) {
  const val = Math.round(Number(aqi) || 0)
  if (val <= 50) {
    return {
      category: 'Good',
      hindiCategory: 'अच्छी',
      level: 1,
      color: '#10B981', // Emerald
      textColor: 'text-emerald-700 dark:text-emerald-300',
      bgColor: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderColor: 'border-emerald-300 dark:border-emerald-700',
      description: 'Air quality is satisfactory and poses little or no health risk.',
      hindiDesc: 'हवा की गुणवत्ता संतोषजनक है और स्वास्थ्य के लिए कोई खतरा नहीं है।',
    }
  }
  if (val <= 100) {
    return {
      category: 'Moderate',
      hindiCategory: 'मध्यम',
      level: 2,
      color: '#F59E0B', // Amber
      textColor: 'text-amber-700 dark:text-amber-300',
      bgColor: 'bg-amber-50 dark:bg-amber-950/40',
      borderColor: 'border-amber-300 dark:border-amber-700',
      description: 'Air quality is acceptable; however, some pollutants may affect unusually sensitive individuals.',
      hindiDesc: 'हवा मध्यम है; बहुत संवेदनशील लोगों को हल्की परेशानी हो सकती है।',
    }
  }
  if (val <= 150) {
    return {
      category: 'Unhealthy for Sensitive Groups',
      hindiCategory: 'संवेदनशील समूहों के लिए अस्वास्थ्यकर',
      level: 3,
      color: '#F97316', // Orange
      textColor: 'text-orange-700 dark:text-orange-300',
      bgColor: 'bg-orange-50 dark:bg-orange-950/40',
      borderColor: 'border-orange-300 dark:border-orange-700',
      description: 'Members of sensitive groups may experience health effects. General public is less likely to be affected.',
      hindiDesc: 'संवेदनशील समूहों (अस्थमा, बच्चे, बुजुर्ग) के स्वास्थ्य पर असर पड़ सकता है।',
    }
  }
  if (val <= 200) {
    return {
      category: 'Unhealthy',
      hindiCategory: 'अस्वास्थ्यकर',
      level: 4,
      color: '#EF4444', // Red
      textColor: 'text-red-700 dark:text-red-300',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      borderColor: 'border-red-300 dark:border-red-700',
      description: 'Everyone may begin to experience health effects; sensitive groups may experience more serious effects.',
      hindiDesc: 'हवा अस्वास्थ्यकर है। हर किसी को स्वास्थ्य समस्या महसूस हो सकती है।',
    }
  }
  if (val <= 300) {
    return {
      category: 'Very Unhealthy',
      hindiCategory: 'बहुत अस्वास्थ्यकर',
      level: 5,
      color: '#8B5CF6', // Purple
      textColor: 'text-purple-700 dark:text-purple-300',
      bgColor: 'bg-purple-50 dark:bg-purple-950/40',
      borderColor: 'border-purple-300 dark:border-purple-700',
      description: 'Health alert: The risk of health effects is increased for everyone.',
      hindiDesc: 'स्वास्थ्य चेतावनी: सभी के लिए गंभीर स्वास्थ्य जोखिम।',
    }
  }
  return {
    category: 'Hazardous',
      hindiCategory: 'खतरनाक',
    level: 6,
    color: '#881337', // Deep Maroon/Rose 900
    textColor: 'text-rose-900 dark:text-rose-200',
    bgColor: 'bg-rose-100 dark:bg-rose-950/60',
    borderColor: 'border-rose-400 dark:border-rose-800',
    description: 'Health warning of emergency conditions: everyone is more likely to be affected.',
    hindiDesc: 'आपातकालीन स्तर: सभी को तुरंत बाहर जाने से बचना चाहिए।',
  }
}

// India's National AQI (CPCB, 2014): upper edge of each band. Particles, NO₂ and SO₂ are 24-hour
// averages and ozone and CO 8-hour ones, in µg/m³ except CO in mg/m³. CPCB leaves the top of
// "Severe" open; the last edge only sets how fast the number climbs from 400 to 500.
const INDIA_INDEX = [0, 50, 100, 200, 300, 400, 500]
const INDIA_BANDS = {
  pm2_5: [0, 30, 60, 90, 120, 250, 380],
  pm10: [0, 50, 100, 250, 350, 430, 510],
  no2: [0, 40, 80, 180, 280, 400, 520],
  so2: [0, 40, 80, 380, 800, 1600, 2400],
  o3: [0, 50, 100, 168, 208, 748, 1000],
  co: [0, 1, 2, 10, 17, 34, 50],
}

const INDIA_CATEGORIES = [
  ['Good', 'अच्छा'],
  ['Satisfactory', 'संतोषजनक'],
  ['Moderately polluted', 'मध्यम प्रदूषित'],
  ['Poor', 'खराब'],
  ['Very poor', 'बहुत खराब'],
  ['Severe', 'गंभीर'],
]

/**
 * India's AQI from averaged readings: the worst pollutant sets it. Null when there are fewer than
 * three pollutants or no particles, as CPCB requires.
 */
export function calculateIndiaAqi(averages) {
  const known = Object.keys(INDIA_BANDS).filter((k) => reading(averages?.[k]) !== null)
  if (known.length < 3 || !(known.includes('pm2_5') || known.includes('pm10'))) return null
  const scores = known.map((id) => {
    const edges = INDIA_BANDS[id]
    const c = reading(averages[id])
    const i = edges.findIndex((edge, n) => n > 0 && c <= edge)
    if (i < 0) return { id, aqi: 500 }
    const share = (c - edges[i - 1]) / (edges[i] - edges[i - 1])
    return { id, aqi: Math.round(INDIA_INDEX[i - 1] + share * (INDIA_INDEX[i] - INDIA_INDEX[i - 1])) }
  })
  const { id, aqi } = scores.reduce((a, b) => (b.aqi > a.aqi ? b : a))
  const level = Math.max(1, INDIA_INDEX.findIndex((edge) => aqi <= edge))
  const [category, hindiCategory] = INDIA_CATEGORIES[level - 1]
  return { aqi, main: id, level, category, hindiCategory }
}

/**
 * The US AQI averages particles over many hours, so it lags when smoke or dust suddenly arrives.
 * Returns what this hour's PM2.5 would score if it lasted, or null when there is no spike: it has
 * to be high in itself, and at least half as much again as the past day's average.
 */
export function pm25Spike(pollutants) {
  const now = reading(pollutants?.pm2_5)
  const average = reading(pollutants?.pm2_5_avg)
  if (now === null || average === null || now < 35.5 || now < average * 1.5) return null
  return { aqi: calculateSubIndex(now, PM25), now, average }
}
