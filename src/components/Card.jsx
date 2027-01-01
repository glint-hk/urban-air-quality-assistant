/** The raised card every section sits in, with a serif heading and room for a note beside it. */
export default function Card({ icon: Icon, title, headingId, aside, children, className = '' }) {
  return (
    <section aria-labelledby={headingId} className={`surface rounded-[24px] border border-slate-800 p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
        <h2 id={headingId} className="font-display text-2xl leading-tight text-slate-50 flex items-center gap-2.5">
          {Icon && <Icon className="w-4 h-4 text-teal-500 shrink-0" aria-hidden="true" />}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
