import { useRef } from 'react'

/**
 * One choice out of several. Tab reaches the chosen option; arrow keys, Home and End move the choice,
 * as in a native radio group.
 */
export default function RadioGroup({ labelledBy, options, value, onChange, className, optionClass, render }) {
  const refs = useRef([])
  const move = (e, i) => {
    const last = options.length - 1
    const to = { ArrowRight: i === last ? 0 : i + 1, ArrowDown: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, ArrowUp: i === 0 ? last : i - 1, Home: 0, End: last }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onChange(options[to].id)
    refs.current[to]?.focus()
  }
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={className}>
      {options.map((o, i) => {
        const selected = o.id === value
        return (
          <button
            key={o.id}
            ref={(el) => { refs.current[i] = el }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => move(e, i)}
            className={optionClass(selected)}
          >
            {render ? render(o, selected) : o.label}
          </button>
        )
      })}
    </div>
  )
}
