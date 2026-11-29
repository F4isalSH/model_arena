import { useState } from 'react'
import type { EvalSummary, ModelInfo } from '../../../shared/types.ts'
import { formatContext, formatPrice, matchesQuery, modelColor, shortName } from '../../format'
import { CaseList } from '../CaseList'

type Props = {
  evals: EvalSummary[]
  models: ModelInfo[]
  initialEvalId?: string
  initialModelIds?: string[]
  initialSetId?: string
  onRun: (evalId: string, modelIds: string[], setId: string) => void
}

const ALL = 'All'
const MAX_SHOWN = 30

export function ArenaSetup({ evals, models, initialEvalId, initialModelIds, initialSetId, onRun }: Props) {
  const [evalId, setEvalId] = useState<string | null>(initialEvalId ?? evals[0]?.id ?? null)
  const [modelIds, setModelIds] = useState<string[]>(initialModelIds ?? [])
  const [category, setCategory] = useState(ALL)
  const [query, setQuery] = useState('')
  const [setId, setSetId] = useState(initialSetId ?? 'quick')

  const categories = [ALL, ...new Set(evals.map((e) => e.category))]
  const visible = category === ALL ? evals : evals.filter((e) => e.category === category)
  const selectedEval = evals.find((e) => e.id === evalId)

  // Fall back to the eval's first set if the chosen one doesn't exist for this eval.
  const testSet = selectedEval?.sets.find((s) => s.id === setId) ?? selectedEval?.sets[0]
  const canRun = !!selectedEval && !!testSet && modelIds.length > 0

  const toggleModel = (id: string) =>
    setModelIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const matches = models.filter((m) => matchesQuery(m, query))

  return (
    <div className="arena-scroll">
      <div className="arena-inner">
        <div className="arena-intro">
          <h1>Arena</h1>
          <p>Pick an eval and the models to compare. Each model runs against real OpenRouter calls.</p>
        </div>

        <section className="arena-section">
          <div className="section-head">
            <h2>
              <span className="step">1</span> Choose an eval
            </h2>
          </div>
          {categories.length > 2 && (
            <div className="chips" role="tablist">
              {categories.map((c) => (
                <button
                  key={c}
                  role="tab"
                  aria-selected={c === category}
                  className={c === category ? 'chip active' : 'chip'}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          <div className="card-grid" role="radiogroup" aria-label="Eval">
            {visible.map((e) => {
              const selected = e.id === evalId
              return (
                <button
                  key={e.id}
                  role="radio"
                  aria-checked={selected}
                  className={selected ? 'pick-card selected' : 'pick-card'}
                  onClick={() => setEvalId(e.id)}
                >
                  <div className="pick-card-top">
                    <span className="tag">{e.category}</span>
                    <span className={selected ? 'radio on' : 'radio'} />
                  </div>
                  <div className="pick-card-title">{e.name}</div>
                  <div className="pick-card-desc">{e.description}</div>
                  <div className="pick-card-meta">
                    <span>{e.sampleCount.toLocaleString()} samples</span>
                    <span>·</span>
                    <span>{e.metric}</span>
                  </div>
                </button>
              )
            })}
          </div>
          {selectedEval && testSet && (
            <div className="set-picker">
              <label className="set-picker-row">
                <span>Test set</span>
                <select className="select" value={testSet.id} onChange={(e) => setSetId(e.target.value)}>
                  {selectedEval.sets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.sampleIds.length} cases
                    </option>
                  ))}
                </select>
              </label>
              <p className="muted small">{testSet.description}</p>
              <CaseList evalDef={selectedEval} sampleIds={testSet.sampleIds} />
            </div>
          )}
        </section>

        <section className="arena-section">
          <div className="section-head">
            <h2>
              <span className="step">2</span> Choose models
            </h2>
            {modelIds.length > 0 && (
              <button className="link-btn" onClick={() => setModelIds([])}>
                Clear ({modelIds.length})
              </button>
            )}
          </div>

          {modelIds.length > 0 && (
            <div className="chips">
              {modelIds.map((id) => (
                <button key={id} className="chip selected-chip" onClick={() => toggleModel(id)} title="Remove">
                  <span className="dot" style={{ background: modelColor(id) }} />
                  {shortName(
                    models.find((m) => m.id === id),
                    id,
                  )}
                  <span className="muted">✕</span>
                </button>
              ))}
            </div>
          )}

          <input
            className="search-input"
            placeholder={`Search ${models.length} OpenRouter models (e.g. "gpt mini", "claude", "llama")…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <div className="card-grid models" role="group" aria-label="Models">
            {matches.slice(0, MAX_SHOWN).map((m) => {
              const selected = modelIds.includes(m.id)
              return (
                <button
                  key={m.id}
                  role="checkbox"
                  aria-checked={selected}
                  className={selected ? 'pick-card model selected' : 'pick-card model'}
                  onClick={() => toggleModel(m.id)}
                  title={m.id}
                >
                  <span className="dot" style={{ background: modelColor(m.id) }} />
                  <span className="picker-item-text">
                    <span className="picker-item-name">{shortName(m, m.id)}</span>
                    <span className="picker-item-desc">
                      {m.provider} · {formatPrice(m)} · {formatContext(m.contextLength)}
                    </span>
                  </span>
                  <span className={selected ? 'checkbox on' : 'checkbox'}>{selected && '✓'}</span>
                </button>
              )
            })}
          </div>
          {matches.length === 0 && <div className="muted">No models match “{query}”.</div>}
          {matches.length > MAX_SHOWN && (
            <div className="muted small">
              Showing {MAX_SHOWN} of {matches.length} — search to narrow down.
            </div>
          )}
        </section>
      </div>

      <div className="run-bar">
        <div className="run-bar-inner">
          <div className="run-summary">
            {selectedEval ? <strong>{selectedEval.name}</strong> : <span className="muted">No eval selected</span>}
            <span className="muted">
              {' · '}
              {modelIds.length} model{modelIds.length === 1 ? '' : 's'}
              {testSet && ` · ${testSet.name} (${testSet.sampleIds.length} cases)`}
              {testSet && ` · ${testSet.sampleIds.length * modelIds.length} model calls`}
            </span>
          </div>
          <button className="primary-btn" disabled={!canRun} onClick={() => evalId && testSet && onRun(evalId, modelIds, testSet.id)}>
            Run eval
          </button>
        </div>
      </div>
    </div>
  )
}
