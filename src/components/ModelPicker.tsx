import { useEffect, useRef, useState } from 'react'
import type { ModelInfo } from '../../shared/types.ts'
import { formatContext, formatPrice, matchesQuery, modelColor, shortName } from '../format'

type Props = {
  models: ModelInfo[]
  value: string
  onChange: (id: string) => void
}

const MAX_SHOWN = 80

export function ModelPicker({ models, value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const selected = models.find((m) => m.id === value)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const matches = models.filter((m) => matchesQuery(m, query))
  const shown = matches.slice(0, MAX_SHOWN)
  const groups = shown.reduce<Record<string, ModelInfo[]>>((acc, m) => {
    ;(acc[m.provider] ??= []).push(m)
    return acc
  }, {})

  return (
    <div className="picker" ref={ref}>
      <button className="picker-trigger" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="dot" style={{ background: modelColor(value) }} />
        <span className="picker-name">{value ? shortName(selected, value) : 'Choose a model'}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" className={open ? 'chev up' : 'chev'}>
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div className="picker-menu" role="listbox">
          <div className="picker-search">
            <input
              autoFocus
              className="search-input"
              placeholder={`Search ${models.length} models…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {matches.length === 0 && <div className="conv-empty">No models match “{query}”</div>}
          {Object.entries(groups).map(([provider, ms]) => (
            <div key={provider} className="picker-group">
              <div className="picker-group-label">{provider}</div>
              {ms.map((m) => (
                <button
                  key={m.id}
                  role="option"
                  aria-selected={m.id === value}
                  className={m.id === value ? 'picker-item active' : 'picker-item'}
                  onClick={() => {
                    onChange(m.id)
                    setOpen(false)
                  }}
                >
                  <span className="dot" style={{ background: modelColor(m.id) }} />
                  <span className="picker-item-text">
                    <span className="picker-item-name">{shortName(m, m.id)}</span>
                    <span className="picker-item-desc">
                      {formatPrice(m)} · {formatContext(m.contextLength)}
                    </span>
                  </span>
                  {m.id === value && <span className="check">✓</span>}
                </button>
              ))}
            </div>
          ))}
          {matches.length > MAX_SHOWN && (
            <div className="conv-empty">
              {matches.length - MAX_SHOWN} more — keep typing to narrow down
            </div>
          )}
        </div>
      )}
    </div>
  )
}
