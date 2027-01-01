import { CheckCircle2, AlertTriangle, XOctagon, Shield, Wind, CloudOff, RefreshCw } from 'lucide-react'
import { fill } from '../services/translations.js'

// Shape, word and colour all say the same thing, so the verdict never rests on colour alone
const LOOK = {
  GO: { Icon: CheckCircle2, ring: 'border-emerald-500/40', glow: 'bg-emerald-500/10', badge: 'bg-emerald-500 text-emerald-950', text: 'text-emerald-300', hc: 'hc-go' },
  LIMIT: { Icon: AlertTriangle, ring: 'border-amber-500/40', glow: 'bg-amber-500/10', badge: 'bg-amber-400 text-amber-950', text: 'text-amber-300', hc: 'hc-limit' },
  AVOID: { Icon: XOctagon, ring: 'border-rose-500/45', glow: 'bg-rose-500/10', badge: 'bg-rose-600 text-white', text: 'text-rose-300', hc: 'hc-avoid' },
}

export function VerdictSkeleton({ text }) {
  return (
    <div role="status" className="surface rounded-[28px] border border-slate-800 p-7 sm:p-9 min-h-[420px]">
      <span className="sr-only">{text}</span>
      <div aria-hidden="true" className="space-y-5">
        <div className="skeleton h-3 w-40" />
        <div className="flex justify-between gap-6"><div className="skeleton h-14 w-3/5" /><div className="skeleton h-20 w-28" /></div>
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-4/5" />
        <div className="grid sm:grid-cols-2 gap-4 pt-6"><div className="skeleton h-28" /><div className="skeleton h-28" /></div>
      </div>
    </div>
  )
}

export function VerdictUnavailable({ t, place, onRetry }) {
  return (
    <div role="alert" className="surface rounded-[28px] border border-slate-700 p-8 sm:p-12 min-h-[420px] flex flex-col items-center justify-center text-center">
      <div className="w-16 h-16 rounded-full border border-slate-700 bg-slate-950 flex items-center justify-center mb-6">
        <CloudOff className="w-7 h-7 text-teal-500" aria-hidden="true" />
      </div>
      <h2 className="font-display text-3xl sm:text-4xl text-slate-50">{t.failedTitle}</h2>
      <p className="text-slate-400 mt-3 max-w-md leading-relaxed">{fill(t.failedBody, { place })}</p>
      <button type="button" onClick={onRetry} className="btn-gold mt-7 min-h-[48px] px-6 rounded-full text-sm font-semibold inline-flex items-center gap-2">
        <RefreshCw className="w-4 h-4" aria-hidden="true" />
        {t.retry}
      </button>
    </div>
  )
}

function Advice({ icon: Icon, label, title, note }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-5">
      <p className="eyebrow flex items-center gap-2 mb-3"><Icon className="w-3.5 h-3.5 text-teal-500" aria-hidden="true" />{label}</p>
      <p className="font-semibold text-slate-50">{title}</p>
      <p className="text-[13px] text-slate-400 mt-1.5 leading-relaxed">{note}</p>
    </div>
  )
}

export default function VerdictCard({ decision, t, lang, place, india, when, note }) {
  const hi = lang === 'hi'
  const { verdict, riskLevel, aqi, maskRecommendation: mask, ventilationAdvisory: air } = decision
  const look = LOOK[verdict]
  return (
    <section aria-labelledby="verdict-heading" className={`verdict ${look.hc} surface relative overflow-hidden rounded-[28px] border p-6 sm:p-9 ${look.ring}`}>
      <div aria-hidden="true" className={`absolute -top-32 -right-20 w-80 h-80 rounded-full blur-3xl pointer-events-none ${look.glow}`} />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-6">
          <span className={`inline-flex items-center gap-2 rounded-full pl-2.5 pr-3.5 py-1.5 text-sm font-bold ${look.badge}`}>
            <look.Icon className="w-4 h-4" aria-hidden="true" />
            {t.verdicts[verdict]}
          </span>
          <span className={`text-sm font-medium ${look.text}`}>{t.risk}: {t.risks[riskLevel]}</span>
          <span className="text-sm text-slate-400 sm:ml-auto">{place}</span>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-end justify-between gap-6">
          <div className="min-w-0">
            <h2 id="verdict-heading" className="font-display text-4xl sm:text-5xl leading-[1.04] text-slate-50 text-balance">
              {hi ? decision.verdictHindi : decision.verdictTitle}
            </h2>
            {note && <p className="text-sm text-slate-400 mt-3">{note}</p>}
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="eyebrow">{when === 'now' ? t.currentAqi : t.expectedAqi}</p>
            <p className="font-display text-7xl sm:text-8xl leading-[0.9] text-slate-50 tabular-nums mt-2">{aqi}</p>
            <p className={`text-sm mt-2 ${look.text}`}>{hi ? decision.hindiCategory : decision.category}</p>
          </div>
        </div>

        {india && (
          <div className="mt-7 flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/50 px-5 py-4">
            <p className="font-display text-4xl leading-none text-slate-50 tabular-nums">{india.aqi}</p>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-100">{t.indiaAqi}: {hi ? india.hindiCategory : india.category}</p>
              <p className="text-[13px] text-slate-400 mt-0.5 leading-relaxed">{t.indiaNote}</p>
            </div>
          </div>
        )}

        <div className="mt-7 pt-6 border-t border-slate-800">
          <h3 className="eyebrow mb-3">{t.reasonsTitle}</h3>
          <ul className="space-y-2 text-[15px] text-slate-300 leading-relaxed">
            {(hi ? decision.hindiReasons : decision.reasons).map((r) => (
              <li key={r} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />{r}</li>
            ))}
          </ul>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mt-6">
          <Advice icon={Shield} label={t.maskAdvisoryTitle} title={hi ? mask.hindiType : mask.type} note={hi ? mask.hindiNote : mask.note} />
          <Advice icon={Wind} label={t.ventilationAdvisoryTitle} title={hi ? air.hindiAction : air.action} note={hi ? air.hindiDetails : air.details} />
        </div>
      </div>
    </section>
  )
}
