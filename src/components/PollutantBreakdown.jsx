import { Layers } from 'lucide-react'
import { fill } from '../services/translations.js'
import Card from './Card.jsx'

// WHO 2021 guidelines in µg/m³: 24-hour means, except ozone (8-hour)
const METRICS = [
  { id: 'pm2_5', limit: 15 },
  { id: 'pm10', limit: 45 },
  { id: 'o3', limit: 100 },
  { id: 'no2', limit: 25 },
]

export default function PollutantBreakdown({ pollutants, t }) {
  return (
    <Card icon={Layers} title={t.pollutantsTitle} headingId="pollutants-heading" aside={<span className="text-xs text-slate-400">{t.whoNote}</span>}>
      <div className="grid sm:grid-cols-2 gap-3">
        {METRICS.map(({ id, limit }) => {
          const value = pollutants[id]
          const known = value !== null && value !== undefined
          const over = known && value > limit
          const tone = !known ? 'text-slate-400' : value > limit * 2 ? 'text-rose-300' : over ? 'text-amber-300' : 'text-emerald-300'
          const bar = value > limit * 2 ? 'bg-rose-500' : over ? 'bg-amber-400' : 'bg-emerald-500'
          const status = !known ? t.noReading : over ? fill(t.overLimit, { n: (value / limit).toFixed(1) }) : t.withinLimit
          const [name, effect] = t.pollutants[id]
          return (
            <div key={id} className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-medium text-slate-200">{name}</h3>
                <p className="shrink-0 tabular-nums"><span className="text-lg font-semibold text-slate-50">{known ? value : '—'}</span> <span className="text-[11px] text-slate-400">µg/m³</span></p>
              </div>
              <p className="text-[13px] text-slate-400 mt-1 leading-snug">{effect}</p>
              {/* The tick at one third is the guideline */}
              <div aria-hidden="true" className="relative h-1.5 rounded-full bg-slate-800 mt-3.5">
                {known && <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, (value / (limit * 3)) * 100)}%` }} />}
                <span className="absolute -top-1 -bottom-1 left-1/3 w-px bg-slate-400" />
              </div>
              <div className="flex justify-between gap-3 text-xs mt-2.5">
                <span className="text-slate-400">{t.whoLimit}: {limit}</span>
                <span className={`font-medium ${tone}`}>{status}</span>
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
