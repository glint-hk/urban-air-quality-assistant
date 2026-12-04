import React from 'react'
import { Wind, Globe, Eye, ShieldCheck } from 'lucide-react'

export default function Header({ lang, setLang, highContrast, setHighContrast, t }) {
  return (
    <header className="border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/70 backdrop-blur-xl sticky top-0 z-40 transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:p-3 focus:bg-teal-500 focus:text-slate-950 focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-teal-400"
      >
        Skip to main content
      </a>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full border border-teal-500/40 bg-gradient-to-b from-slate-800 to-slate-950 text-teal-400 flex items-center justify-center shadow-[0_0_22px_-6px_rgba(214,182,112,0.55)]">
            <Wind className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="font-display text-[28px] leading-none tracking-[-0.01em] text-slate-900 dark:text-white">
                {t.appTitle}
              </h1>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                <ShieldCheck className="w-3 h-3 text-teal-400" aria-hidden="true" />
                Live EPA/WHO Engine
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
              {t.tagline}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* High Contrast Mode Toggle */}
          <button
            onClick={() => setHighContrast(!highContrast)}
            className={`px-3 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors border ${
              highContrast
                ? 'bg-slate-900 text-yellow-300 border-yellow-400 ring-2 ring-yellow-400'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700 dark:hover:border-teal-500/50 dark:hover:text-teal-300'
            }`}
            aria-label={t.switchTheme}
            aria-pressed={highContrast}
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">
              {highContrast ? 'High Contrast: On' : 'High Contrast'}
            </span>
          </button>

          {/* Hindi / English Bilingual Language Toggle */}
          <button
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="btn-gold px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all focus:outline-none focus:ring-2 focus:ring-teal-400 focus:ring-offset-2 focus:ring-offset-slate-950"
            aria-label={`Switch language to ${lang === 'en' ? 'Hindi' : 'English'}`}
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            <span>{t.languageToggle}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
