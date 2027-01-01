import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Loader2, Square } from 'lucide-react'
import Card from './Card.jsx'

const MAX_QUESTION = 500

/** `context` is everything an answer depends on. When it changes, an old answer is taken away. */
export default function AIAssistantChat({ context, t, lang, announce }) {
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [answer, setAnswer] = useState(null)
  const [error, setError] = useState(null)
  const running = useRef(null)
  const key = JSON.stringify(context)

  useEffect(() => {
    setAnswer(null)
    setError(null)
    setLoading(false)
    return () => running.current?.abort()
  }, [key, lang])

  const ask = async (text) => {
    const q = text.trim()
    if (!q || loading || !context) return
    const controller = new AbortController()
    running.current = controller
    setLoading(true)
    setError(null)
    setAnswer(null)
    announce(t.askingButton)
    try {
      const res = await fetch('/api/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...context, question: q, language: lang }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40_000)]),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || typeof data?.summary !== 'string') throw new Error(res.status === 429 ? data?.error : '')
      if (controller.signal.aborted) return
      setAnswer({ ...data, question: q })
      setQuestion('')
      announce(`${t.answered}: ${data.summary}`)
    } catch (err) {
      if (controller.signal.aborted) return
      setError(err.name === 'Error' && err.message ? err.message : t.aiFailed)
    } finally {
      if (running.current === controller) setLoading(false)
    }
  }

  return (
    <Card icon={Bot} title={t.aiAdvisorTitle} headingId="advisor-heading">
      <p className="text-sm text-slate-400 -mt-2 mb-5">{t.aiAdvisorSubtitle}</p>

      <div role="group" aria-label={t.quickQuestions} className="flex flex-wrap gap-2 mb-4">
        {[t.quickQ1, t.quickQ2, t.quickQ3, t.quickQ4].map((q) => (
          <button key={q} type="button" disabled={loading || !context} onClick={() => ask(q)} className="chip rounded-full text-[13px] text-left">{q}</button>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); ask(question) }} className="flex gap-2">
        <label htmlFor="ai-question-input" className="sr-only">{t.askButton}</label>
        <input
          id="ai-question-input"
          type="text"
          value={question}
          maxLength={MAX_QUESTION}
          autoComplete="off"
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.aiPlaceholder}
          aria-describedby="ai-privacy"
          className="field flex-1 min-w-0 min-h-[52px] px-5 rounded-full text-base sm:text-sm"
        />
        {loading ? (
          <button type="button" onClick={() => { running.current?.abort(); setLoading(false) }} aria-label="Stop" className="chip shrink-0 rounded-full min-h-[52px] min-w-[52px] justify-center">
            <Square className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <button type="submit" disabled={!question.trim() || !context} aria-label={t.askButton} className="btn-gold shrink-0 min-h-[52px] min-w-[52px] sm:px-6 justify-center rounded-full text-sm font-semibold flex items-center gap-2">
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.askButton}</span>
          </button>
        )}
      </form>
      <p id="ai-privacy" className="text-xs text-slate-400 mt-3 leading-relaxed">{t.aiPrivacy}</p>

      {loading && <p className="flex items-center gap-2.5 text-sm text-slate-300 mt-6"><Loader2 className="w-4 h-4 animate-spin text-teal-500" aria-hidden="true" />{t.askingButton}</p>}
      {error && <p role="alert" className="mt-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

      {answer && (
        <article className="mt-6 pt-6 border-t border-slate-800 animate-fadeIn">
          <p className="text-sm text-slate-400 mb-2 break-words">{answer.question}</p>
          <h3 className="font-display text-2xl sm:text-3xl leading-snug text-slate-50">{answer.summary}</h3>
          {answer.detailedExplanation && <p className="text-[15px] text-slate-300 mt-4 whitespace-pre-line leading-relaxed max-w-3xl">{answer.detailedExplanation}</p>}
          <div className="grid md:grid-cols-[3fr_2fr] gap-4 mt-6">
            {answer.actionableSteps?.length > 0 && (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-5">
                <h4 className="eyebrow mb-3">{t.actionPlan}</h4>
                <ol className="space-y-3 text-sm text-slate-200">
                  {answer.actionableSteps.map((step, i) => (
                    <li key={step} className="flex gap-3 leading-relaxed"><span aria-hidden="true" className="font-mono text-teal-400">{i + 1}</span>{step}</li>
                  ))}
                </ol>
              </div>
            )}
            {answer.optimalAlternative && (
              <div className="rounded-2xl border border-teal-500/25 bg-teal-500/5 p-5">
                <h4 className="eyebrow mb-3">{t.timing}</h4>
                <p className="text-sm text-slate-200 leading-relaxed">{answer.optimalAlternative}</p>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-4">{answer.source === 'ai' ? t.aiSource : t.rulesSource}</p>
        </article>
      )}
    </Card>
  )
}
