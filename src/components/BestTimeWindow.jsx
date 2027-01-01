import { Clock } from 'lucide-react'
import { clock, hourOf } from '../engine/decisionEngine.js'
import { getAqiCategory } from '../engine/aqiCalculators.js'
import Card from './Card.jsx'

const short = (h) => `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? 'p' : 'a'}`

export default function BestTimeWindow({ bestTimeWindow: best, forecast, t, lang }) {
  const hi = lang === 'hi'
  if (!best.hasRecommendation) {
    return (
      <Card icon={Clock} title={t.bestTimeTitle} headingId="time-heading">
        <p className="text-sm text-slate-400">{hi ? best.hindiAdvice : best.advice}</p>
      </Card>
    )
  }
  const top = Math.max(100, ...forecast.map((f) => f.aqi))
  return (
    <Card
      icon={Clock}
      title={t.bestTimeTitle}
      headingId="time-heading"
      aside={<span className="font-mono text-xs text-teal-300 rounded-full border border-teal-500/30 bg-teal-500/5 px-3 py-1.5">{best.poor && `${t.lowest}: `}{best.start} – {best.end}</span>}
    >
      <p className="text-[15px] text-slate-300 leading-relaxed mb-5">{hi ? best.hindiAdvice : best.advice}</p>
      <p className="eyebrow mb-3">{t.nextHours} · US AQI</p>
      {/* The same data as a list for screen readers; the bars are the picture of it */}
      <ol className="flex items-end gap-[3px] sm:gap-1 h-32">
        {forecast.map((f, i) => {
          const h = hourOf(f.time)
          const cat = getAqiCategory(f.aqi)
          const isBest = f.time === best.rawTime
          const label = `${clock(h)}: AQI ${f.aqi}, ${hi ? cat.hindiCategory : cat.category}`
          return (
            <li key={f.time} title={label} className="group flex-1 h-full flex flex-col justify-end items-center min-w-0">
              <span className="sr-only">{label}</span>
              <span aria-hidden="true" className={`font-mono text-[10px] mb-1 transition-opacity ${isBest ? 'text-teal-300' : 'text-slate-400 opacity-0 group-hover:opacity-100'}`}>{f.aqi}</span>
              <span
                aria-hidden="true"
                className={`w-full rounded-t-[4px] transition-opacity ${isBest ? 'outline outline-2 outline-offset-2 outline-teal-400' : 'opacity-75 group-hover:opacity-100'}`}
                style={{ height: `${Math.max(4, (f.aqi / top) * 72)}%`, background: cat.level === 6 ? '#BE3A63' : cat.color }}
              />
              <span aria-hidden="true" className={`font-mono text-[10px] mt-1.5 h-4 ${isBest ? 'text-teal-300' : 'text-slate-500'}`}>{i % 3 === 0 ? short(h) : ''}</span>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
