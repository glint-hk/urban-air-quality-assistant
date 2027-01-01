import { Wind, Globe, Eye } from 'lucide-react'

export default function Header({ lang, setLang, highContrast, setHighContrast, t }) {
  const other = lang === 'en' ? 'hi' : 'en'
  return (
    <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-40">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-3 focus:bg-teal-500 focus:text-slate-950 focus:rounded-full focus:font-semibold"
      >
        {t.skip}
      </a>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 shrink-0 rounded-full border border-teal-500/40 bg-gradient-to-b from-slate-800 to-slate-950 text-teal-400 flex items-center justify-center shadow-[0_0_22px_-6px_rgba(214,182,112,0.55)]">
            <Wind className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-[28px] leading-tight text-slate-50 truncate">{t.appTitle}</h1>
            <p className="hidden sm:block text-xs text-slate-400 mt-0.5">{t.tagline}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setHighContrast(!highContrast)}
            aria-pressed={highContrast}
            aria-label={t.highContrast}
            title={t.highContrast}
            className={`min-h-[44px] min-w-[44px] justify-center px-3.5 rounded-full text-xs font-medium flex items-center gap-2 transition-colors border ${
              highContrast ? 'bg-black text-yellow-300 border-yellow-400' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-teal-500/50 hover:text-teal-300'
            }`}
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span className="hidden md:inline">{t.highContrast}</span>
          </button>
          <button
            type="button"
            lang={other}
            onClick={() => setLang(other)}
            className="btn-gold min-h-[44px] px-4 rounded-full text-sm font-semibold flex items-center gap-2"
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            {t.languageToggle}
          </button>
        </div>
      </div>
    </header>
  )
}
