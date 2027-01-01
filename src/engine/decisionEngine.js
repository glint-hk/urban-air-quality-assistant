/**
 * Deterministic Rule-Based Decision Engine for Urban Air Quality Advisory.
 *
 * Combines:
 * 1. Current AQI and pollutant concentrations (PM2.5, PM10, O3, NO2, etc.)
 * 2. User health sensitivity profile (asthma, heart, elderly, pregnancy, child, general)
 * 3. Planned activity (running/cardio, commute/walking, outdoor work, window ventilation, child play)
 * 4. 24-hour forecast timeline
 *
 * Produces:
 * - Clear verdict: GO | LIMIT | AVOID
 * - Mask recommendation (type and rationale)
 * - Ventilation / purifier guidance
 * - Best time window today
 * - Transparent explanation of reasons
 */

import { getAqiCategory, pm25Spike, reading } from './aqiCalculators.js'

// Activity risk factors
export const ACTIVITY_PROFILES = {
  running: {
    name: 'Running / High Cardio',
    hindiName: 'दौड़ना / भारी व्यायाम',
    ventilationConcern: false,
    childFocused: false,
  },
  commute: {
    name: 'Commuting / Walking',
    hindiName: 'सड़क पर चलना / आवागमन',
    ventilationConcern: false,
    childFocused: false,
  },
  outdoor_work: {
    name: 'Outdoor Work (Prolonged)',
    hindiName: 'लंबे समय तक बाहर काम',
    ventilationConcern: false,
    childFocused: false,
  },
  ventilation: {
    name: 'Window Ventilation',
    hindiName: 'घर की खिड़कियां खोलना',
    ventilationConcern: true,
    childFocused: false,
  },
  child_play: {
    name: 'Child Park / Playground Play',
    hindiName: 'बच्चों का पार्क / खेल',
    ventilationConcern: false,
    childFocused: true,
  },
  general_outdoor: {
    name: 'General Outdoor Leisure',
    hindiName: 'सामान्य बाहर घूमना',
    ventilationConcern: false,
    childFocused: false,
  },
}

// Health sensitivities and their specific triggers
export const SENSITIVITY_PROFILES = {
  general: {
    name: 'General Adult (No known sensitivity)',
    hindiName: 'सामान्य वयस्क (कोई ज्ञात संवेदनशीलता नहीं)',
    o3Sensitive: false,
  },
  asthma: {
    name: 'Asthma / Respiratory Condition',
    hindiName: 'अस्थमा / सांस की बीमारी',
    o3Sensitive: true, // Ground-level ozone triggers severe bronchospasm
  },
  heart: {
    name: 'Heart Disease / Cardiovascular',
    hindiName: 'हृदय रोग / कार्डियोवैस्कुलर',
    o3Sensitive: false,
  },
  pregnancy: {
    name: 'Pregnancy',
    hindiName: 'गर्भावस्था',
    o3Sensitive: false,
  },
  elderly: {
    name: 'Elderly (65+)',
    hindiName: 'वरिष्ठ नागरिक (65+ वर्ष)',
    o3Sensitive: true,
  },
  child: {
    name: 'Child / Infant (<14)',
    hindiName: 'बच्चा / शिशु (<14 वर्ष)',
    o3Sensitive: true,
  },
}

/** Hours of each time window, in the local time of the chosen place. */
export const TIME_WINDOWS = {
  morning: [6, 7, 8, 9],
  midday: [11, 12, 13, 14],
  evening: [16, 17, 18, 19],
  night: [21, 22, 23, 0, 1, 2, 3, 4],
}

// Forecast times are already local to the place ("2026-11-26T14:00"). Reading the digits avoids
// Date shifting them into the viewer's own time zone.
export const hourOf = (time) => Number(String(time).slice(11, 13))

export const clock = (h) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h >= 12 ? 'PM' : 'AM'}`

/**
 * What the air is expected to be like in a planned window: the worst hour of its next occurrence,
 * because that is the hour a sensitive person has to be ready for. Null if the forecast can't say.
 */
export function conditionsFor(timeWindow, forecast = []) {
  const hours = TIME_WINDOWS[timeWindow]
  if (!hours || !Array.isArray(forecast)) return null
  const first = forecast.findIndex((f) => hours.includes(hourOf(f.time)))
  if (first < 0) return null
  const run = []
  for (let i = first; i < forecast.length && hours.includes(hourOf(forecast[i].time)); i++) run.push(forecast[i])
  const known = run.filter((f) => reading(f.aqi) !== null)
  if (known.length === 0) return null
  const worst = known.reduce((a, b) => (b.aqi > a.aqi ? b : a))
  return {
    aqi: worst.aqi,
    india: worst.india ?? null,
    pollutants: { pm2_5: worst.pm2_5, pm2_5_avg: worst.pm2_5_avg, pm10: worst.pm10, o3: worst.o3, no2: worst.no2 },
    time: worst.time,
  }
}

/**
 * Evaluates the air quality situation deterministically.
 * Returns null when the AQI is unknown: no reading must never look like clean air.
 */
export function evaluateAirQuality({
  aqi,
  pollutants = {},
  sensitivity: chosenSensitivity = 'general',
  activity = 'general_outdoor',
  forecast = [],
} = {}) {
  const knownAqi = reading(aqi)
  if (knownAqi === null) return null
  const numAqi = Math.round(knownAqi)
  const act = ACTIVITY_PROFILES[activity] || ACTIVITY_PROFILES.general_outdoor
  // Playground time is about a child, whoever is asking
  const sensitivity =
    act.childFocused && chosenSensitivity === 'general'
      ? 'child'
      : SENSITIVITY_PROFILES[chosenSensitivity]
      ? chosenSensitivity
      : 'general'
  const sens = SENSITIVITY_PROFILES[sensitivity]

  const pm25 = reading(pollutants?.pm2_5)
  const o3 = reading(pollutants?.o3)
  const spike = pm25Spike(pollutants)
  const strenuous = activity === 'running' || activity === 'outdoor_work' || activity === 'child_play'

  // One test for the ventilation verdict, the window advice and its words, so they can't disagree
  const windows = numAqi <= 50 && (pm25 ?? 0) <= 15 ? 'open' : numAqi <= 90 && (pm25 ?? 0) <= 30 ? 'brief' : 'closed'

  const reasons = []
  const hindiReasons = []
  const because = (en, hi) => {
    reasons.push(en)
    hindiReasons.push(hi)
  }
  const aqiInfo = getAqiCategory(numAqi)

  let verdict = 'GO'
  let riskLevel = 'low'
  let verdictTitle = ''
  let verdictHindi = ''
  const decide = (v, risk, title, hindi) => {
    verdict = v
    riskLevel = risk
    verdictTitle = title
    verdictHindi = hindi
  }

  // A warning that overturns a GO also drops the reason that said the air was fine
  const overturn = (...args) => {
    if (verdict === 'GO') {
      reasons.shift()
      hindiReasons.shift()
    }
    decide(...args)
  }

  if (act.ventilationConcern) {
    const pmText = pm25 === null ? '' : ` with ${pm25} µg/m³ of PM2.5`
    const pmHindi = pm25 === null ? '' : ` और PM2.5 ${pm25} µg/m³`
    if (windows === 'open') {
      decide('GO', 'low', 'Safe to Ventilate', 'खिड़कियां खोलना सुरक्षित है')
      because('Outdoor air is clean and will freshen the air indoors.', 'बाहर की हवा साफ है और घर की हवा को ताज़ा करेगी।')
    } else if (windows === 'brief') {
      decide('LIMIT', 'moderate', 'Brief Airing Only', 'केवल 10-15 मिनट के लिए खिड़की खोलें')
      because('Air quality is borderline. Keep windows open for 10–15 minutes at most.', 'हवा की गुणवत्ता सीमा पर है। खिड़कियां अधिकतम 10-15 मिनट खोलें।')
    } else {
      decide('AVOID', numAqi > 200 ? 'severe' : 'high', 'Keep Windows Closed', 'खिड़कियां पूरी तरह बंद रखें')
      because(`Outdoor AQI is ${numAqi}${pmText}. Opening windows will make indoor air worse.`, `बाहर का AQI ${numAqi}${pmHindi} है। खिड़कियां खोलने से घर की हवा खराब होगी।`)
      because('Use a HEPA air purifier inside if you have one.', 'यदि उपलब्ध हो तो HEPA एयर प्यूरीफायर चलाएं।')
    }
  } else if (numAqi > 300) {
    decide('AVOID', 'severe', 'Hazardous Exposure — Stay Indoors', 'अत्यधिक खतरनाक स्तर — घर के अंदर रहें')
    because(`AQI ${numAqi} is hazardous for everyone.`, `AQI ${numAqi} सभी के लिए खतरनाक है।`)
  } else if (numAqi > 200) {
    decide('AVOID', 'high', 'Avoid Outdoor Exposure', 'बाहर जाने से बचें')
    because(`AQI ${numAqi} is a serious health risk, including for healthy adults.`, `AQI ${numAqi} स्वस्थ वयस्कों सहित सभी के लिए गंभीर जोखिम है।`)
  } else if (numAqi > 150) {
    if (sensitivity !== 'general' || strenuous) {
      decide('AVOID', 'high', 'Avoid Strenuous Outdoor Activity', 'भारी शारीरिक गतिविधि से बचें')
      because(
        sensitivity === 'general'
          ? `Air quality is unhealthy (AQI ${numAqi}), and hard effort means breathing in far more of it.`
          : `Air quality is unhealthy (AQI ${numAqi}), and this health profile is at higher risk: ${sens.name}.`,
        sensitivity === 'general'
          ? `हवा अस्वास्थ्यकर है (AQI ${numAqi}) और मेहनत करने पर आप कहीं अधिक प्रदूषित हवा अंदर लेते हैं।`
          : `हवा अस्वास्थ्यकर है (AQI ${numAqi}) और इस स्वास्थ्य प्रोफ़ाइल को अधिक जोखिम है: ${sens.hindiName}।`,
      )
    } else {
      decide('LIMIT', 'moderate', 'Limit Outdoor Exposure', 'बाहरी समय को सीमित करें')
      because('Short errands are manageable for healthy adults. Avoid staying out for long.', 'स्वस्थ वयस्कों के लिए थोड़ी देर बाहर जाना ठीक है। लंबे समय तक बाहर न रहें।')
    }
  } else if (numAqi > 100) {
    if (sensitivity !== 'general') {
      if (activity === 'running') decide('AVOID', 'high', 'Avoid Strenuous Outdoor Exercise', 'दौड़ने या भारी व्यायाम से बचें')
      else decide('LIMIT', 'moderate', 'Limit Outdoor Duration', 'बाहर का समय सीमित रखें')
      because(`AQI ${numAqi} is above the safe level for this health profile: ${sens.name}.`, `AQI ${numAqi} इस स्वास्थ्य प्रोफ़ाइल के सुरक्षित स्तर से ऊपर है: ${sens.hindiName}।`)
    } else if (strenuous) {
      decide('LIMIT', 'moderate', 'Reduce Exertion & Pace', 'व्यायाम की तीव्रता और समय कम करें')
      because('Hard effort draws fine particles deeper into the lungs.', 'अधिक मेहनत से महीन कण फेफड़ों में गहराई तक जाते हैं।')
    } else {
      decide('GO', 'low', 'Generally Acceptable', 'सामान्य तौर पर सुरक्षित')
      because('Acceptable for healthy adults. Sensitive people should take precautions.', 'स्वस्थ वयस्कों के लिए ठीक है। संवेदनशील लोग सावधानी बरतें।')
    }
  } else if (numAqi > 50) {
    if ((sensitivity === 'asthma' || sensitivity === 'child') && activity === 'running') {
      decide('LIMIT', 'moderate', 'Limit High-Intensity Cardio', 'तीव्र दौड़ या खेल सीमित करें')
      because(`Even moderate AQI (${numAqi}) can bring on symptoms during hard exercise.`, `मध्यम AQI (${numAqi}) पर भी कठिन व्यायाम से लक्षण उभर सकते हैं।`)
    } else {
      decide('GO', 'low', 'Good to Proceed', 'बाहर जाना सुरक्षित है')
      because('Air quality is acceptable for most outdoor activities.', 'अधिकांश बाहरी गतिविधियों के लिए हवा ठीक है।')
    }
  } else {
    decide('GO', 'low', 'Clean Air — Enjoy the Outdoors', 'साफ हवा — बाहर का आनंद लें')
    because('The US AQI rates this air as good.', 'अमेरिकी AQI के अनुसार हवा अच्छी है।')
  }

  if (!act.ventilationConcern) {
    const o3Limit = sens.o3Sensitive ? 120 : 180
    if (o3 !== null && o3 >= o3Limit) {
      because(`Ground-level ozone is high (${Math.round(o3)} µg/m³) and irritates the airways.`, `ज़मीनी ओज़ोन अधिक है (${Math.round(o3)} µg/m³), जो सांस की नली में जलन करता है।`)
      if (verdict === 'GO') overturn('LIMIT', 'moderate', 'Caution: Elevated Ozone Levels', 'सावधानी: ओज़ोन स्तर बढ़ा हुआ है')
    }
    if (spike) {
      because(
        `PM2.5 has jumped to ${Math.round(spike.now)} µg/m³, from an average of ${Math.round(spike.average)} over the past day. The AQI is slow to show this.`,
        `PM2.5 अचानक बढ़कर ${Math.round(spike.now)} µg/m³ हो गया है, जबकि पिछले 24 घंटों का औसत ${Math.round(spike.average)} था। AQI में यह देर से दिखता है।`,
      )
      // Judged by this hour's air, with the same limits as the AQI itself
      if (verdict !== 'AVOID' && (spike.aqi > 200 || (spike.aqi > 150 && (sensitivity !== 'general' || strenuous)))) {
        overturn('AVOID', 'high', 'Sudden PM2.5 Spike — Wait It Out', 'PM2.5 में अचानक उछाल — अभी रुकें')
      } else if (verdict === 'GO' && spike.aqi > 100) {
        overturn('LIMIT', 'moderate', 'Caution: Sudden PM2.5 Spike', 'सावधानी: PM2.5 में अचानक उछाल')
      }
    }
    if (pm25 !== null && pm25 >= 75) {
      because(
        `PM2.5 is ${Math.round(pm25)} µg/m³, about ${Math.round(pm25 / 15)} times the WHO 24-hour guideline.`,
        `PM2.5 ${Math.round(pm25)} µg/m³ है, जो WHO की 24 घंटे की सीमा का लगभग ${Math.round(pm25 / 15)} गुना है।`,
      )
    }
  }

  // A mask is about the air being breathed now, so a spike counts here too
  const maskAqi = Math.max(numAqi, spike?.aqi ?? 0)
  let maskRecommendation = {
    required: false,
    type: 'No mask needed',
    hindiType: 'मास्क की आवश्यकता नहीं',
    note: 'The air does not call for a respirator right now.',
    hindiNote: 'इस समय की हवा में मास्क ज़रूरी नहीं है।',
  }
  if (maskAqi > 250) {
    maskRecommendation = {
      required: true,
      type: 'N95, FFP2 or P100 respirator',
      hindiType: 'N95, FFP2 या बेहतर मास्क आवश्यक',
      note: 'If you must go out, wear a well-fitted respirator with a tight seal.',
      hindiNote: 'यदि बाहर निकलना अनिवार्य हो तो अच्छी तरह फिट होने वाला N95 या FFP2 मास्क लगाएं।',
    }
  } else if (maskAqi > 150 || (maskAqi > 100 && sensitivity !== 'general')) {
    maskRecommendation = {
      required: true,
      type: 'N95 or FFP2',
      hindiType: 'N95 या FFP2 मास्क',
      note: 'Cloth and surgical masks do not stop fine PM2.5. Use a certified N95 or FFP2.',
      hindiNote: 'कपड़े और सर्जिकल मास्क PM2.5 नहीं रोकते। प्रमाणित N95 या FFP2 मास्क पहनें।',
    }
  } else if (maskAqi > 100 && activity === 'commute') {
    maskRecommendation = {
      required: false,
      type: 'N95 optional',
      hindiType: 'वैकल्पिक N95 मास्क',
      note: 'Traffic fumes add particles and NO₂. A mask helps on busy roads.',
      hindiNote: 'ट्रैफिक का धुआं कण और NO₂ बढ़ाता है। व्यस्त सड़कों पर मास्क लाभकारी है।',
    }
  }

  const openWindows = windows === 'open'
  const ventilationAdvisory = windows === 'open'
    ? {
        openWindows,
        action: 'Open Windows for Fresh Air',
        hindiAction: 'ताज़ी हवा के लिए खिड़कियां खोलें',
        details: 'Outdoor air is clean enough to air your rooms for about 30 minutes.',
        hindiDetails: 'बाहर की हवा साफ है। लगभग 30 मिनट खिड़कियां खोल सकते हैं।',
      }
    : windows === 'brief'
    ? {
        openWindows,
        action: 'Brief Airing Only',
        hindiAction: 'थोड़ी देर ही खिड़कियां खोलें',
        details: 'Open windows for 10–15 minutes at most, then close them.',
        hindiDetails: 'खिड़कियां अधिकतम 10-15 मिनट खोलें, फिर बंद कर दें।',
      }
    : {
        openWindows,
        action: 'Keep Windows Closed',
        hindiAction: 'खिड़कियां बंद रखें',
        details: 'Outdoor pollution would come inside. Run a HEPA purifier if you have one.',
        hindiDetails: 'बाहर का प्रदूषण अंदर आएगा। उपलब्ध हो तो HEPA प्यूरीफायर चलाएं।',
      }

  return {
    verdict, // 'GO' | 'LIMIT' | 'AVOID'
    verdictTitle,
    verdictHindi,
    riskLevel, // 'low' | 'moderate' | 'high' | 'severe'
    aqi: numAqi,
    category: aqiInfo.category,
    hindiCategory: aqiInfo.hindiCategory,
    color: aqiInfo.color,
    reasons,
    hindiReasons,
    maskRecommendation,
    ventilationAdvisory,
    bestTimeWindow: calculateBestTimeWindow(forecast, sensitivity, activity),
  }
}

const isNextHour = (a, b) => Date.parse(b.time) - Date.parse(a.time) === 3_600_000

/**
 * The cleanest stretch of the next 24 hours: two hours in a row when both are forecast, else one.
 */
export function calculateBestTimeWindow(forecast = [], sensitivity = 'general', activity = 'running') {
  const upcoming = (Array.isArray(forecast) ? forecast : [])
    .slice(0, 24)
    .filter((f) => f?.time && reading(f.aqi) !== null)
  if (upcoming.length === 0) {
    return {
      hasRecommendation: false,
      start: null,
      end: null,
      bestAqi: null,
      advice: 'The forecast is unavailable, so the best time can’t be worked out.',
      hindiAdvice: 'पूर्वानुमान उपलब्ध नहीं है, इसलिए सही समय नहीं बताया जा सकता।',
    }
  }

  const options = upcoming.flatMap((item, i) => {
    const next = upcoming[i + 1]
    if (next && isNextHour(item, next)) return [{ time: item.time, hours: 2, aqi: (item.aqi + next.aqi) / 2 }]
    // The end of a run is already half of the window before it
    if (i > 0 && isNextHour(upcoming[i - 1], item)) return []
    return [{ time: item.time, hours: 1, aqi: item.aqi }]
  })
  const best = options.reduce((a, b) => (b.aqi < a.aqi ? b : a))

  const bestAqi = Math.round(best.aqi)
  const startHour = hourOf(best.time)
  const start = clock(startHour)
  const end = clock((startHour + best.hours) % 24)
  const act = ACTIVITY_PROFILES[activity]
  const limit = sensitivity === 'general' ? 150 : 100
  const poor = bestAqi > limit

  return {
    hasRecommendation: true,
    start,
    end,
    bestAqi,
    rawTime: best.time,
    poor,
    advice: poor
      ? `The lowest expected AQI in the next 24 hours is still about ${bestAqi}, at ${start} – ${end}. No hour is a good time to be active outdoors.`
      : `The lowest expected AQI in the next 24 hours is about ${bestAqi}, at ${start} – ${end}. That is the best time for ${(act?.name || 'outdoor activity').toLowerCase()}.`,
    hindiAdvice: poor
      ? `अगले 24 घंटों में सबसे कम अनुमानित AQI भी लगभग ${bestAqi} है (${start} – ${end})। बाहर सक्रिय रहने के लिए कोई समय अच्छा नहीं है।`
      : `अगले 24 घंटों में सबसे साफ हवा ${start} – ${end} के बीच रहेगी (अनुमानित AQI लगभग ${bestAqi})।`,
  }
}
