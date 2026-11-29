import { useEffect, useState } from 'react'
import type { EvalSummary, ModelInfo, SampleResult } from '../../../shared/types.ts'
import { formatCost, modelColor, shortName } from '../../format'
import { compareScored, scoreRuns, type Scored } from '../../scoring'
import { ApiErrors } from '../ApiErrors'
import { ChooseGuide } from '../ChooseGuide'
import { runCaseIds, setLabel } from '../../modelStats'
import type { EvalRun, ModelRun } from '../../types'

type Props = {
  run: EvalRun
  evalDef: EvalSummary | undefined
  models: ModelInfo[]
  onRerun: () => void
  onEdit: () => void
  onOpenModel: (modelId: string) => void
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const secs = (ms: number | null) => (ms == null ? '–' : `${(ms / 1000).toFixed(2)}s`)

export function ArenaRun({ run, evalDef, models, onRerun, onEdit, onOpenModel }: Props) {
  const [selected, setSelected] = useState<{ modelId: string; sampleId: string } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const rows = run.modelIds.map((id) => ({ id, name: shortName(models.find((m) => m.id === id), id), state: run.byModel[id] }))
  const nameOf = (id: string) => rows.find((r) => r.id === id)?.name ?? id
  const doneCount = rows.filter((r) => r.state.status !== 'loading').length
  const allDone = doneCount === rows.length

  // Elapsed-time ticker while anything is still running.
  useEffect(() => {
    if (allDone) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [allDone])

  // Accuracy / cost per task / time per task + Pareto frontier, across models that finished.
  const doneResults = rows.flatMap((r) => (r.state.status === 'done' ? [(r.state as Extract<ModelRun, { status: 'done' }>).result] : []))
  const scored = scoreRuns(doneResults)
  const scoreById = new Map<string, Scored>(scored.map((s) => [s.modelId, s]))

  const ranked = [...rows].sort((a, b) => {
    const order = (r: (typeof rows)[number]) => (r.state.status === 'done' ? 0 : r.state.status === 'loading' ? 1 : 2)
    const sa = scoreById.get(a.id)
    const sb = scoreById.get(b.id)
    return order(a) - order(b) || (sa && sb ? compareScored(sa, sb) : 0)
  })

  // Sample rows come from whichever model finished first (all models run the same samples).
  const firstDone = rows.find((r) => r.state.status === 'done')
  const sampleRows = firstDone?.state.status === 'done' ? firstDone.state.result.results : []
  const lookup = (modelId: string, sampleId: string): SampleResult | undefined => {
    const s = run.byModel[modelId]
    return s?.status === 'done' ? s.result.results.find((x) => x.sampleId === sampleId) : undefined
  }

  const detail = selected ? lookup(selected.modelId, selected.sampleId) : undefined
  const elapsed = Math.round((now - run.startedAt) / 1000)
  const metric = evalDef?.metric ?? 'Score'
  // Name the set from the cases actually run (works for older runs too); before any model finishes, use the saved id.
  const caseIds = runCaseIds(run)
  const savedSet = evalDef?.sets.find((s) => s.id === run.setId)
  const testSetName = caseIds
    ? `${setLabel(evalDef, caseIds.join(','))} (${caseIds.length} cases)`
    : savedSet
      ? `${savedSet.name} (${savedSet.sampleIds.length} cases)`
      : '…'

  return (
    <div className="arena-scroll">
      <div className="arena-inner">
        <div className="run-head">
          <div>
            <div className="run-head-meta">
              {evalDef && <span className="tag">{evalDef.category}</span>}
              <span className={allDone ? 'status done' : 'status running'}>
                {allDone ? 'Completed' : `Running · ${doneCount}/${rows.length} models done · ${elapsed}s`}
              </span>
            </div>
            <h1>{evalDef?.name ?? run.evalId}</h1>
            <p className="muted">
              {evalDef?.description} Test set: {testSetName} · scored by {metric.toLowerCase()}.
            </p>
          </div>
          <div className="run-actions">
            <button className="ghost-btn" onClick={onEdit}>
              Edit setup
            </button>
            <button className="primary-btn" onClick={onRerun} disabled={!allDone}>
              Re-run
            </button>
          </div>
        </div>

        <section className="card">
          <div className="card-head">
            <h2>Leaderboard</h2>
            <span className="muted small">most accurate at the top · ◆ = worth considering</span>
          </div>
          <div className="table-scroll">
            <table className="board">
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Model</th>
                  <th className="score-col">{metric}</th>
                  <th className="num">Cost / task</th>
                  <th className="num">Time / task</th>
                  <th className="num">Total cost</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((r, i) => {
                  const s = scoreById.get(r.id)
                  return (
                    <tr key={r.id}>
                      <td className="num muted">{r.state.status === 'done' ? i + 1 : '–'}</td>
                      <td>
                        <div className="model-cell">
                          <span className="dot" style={{ background: modelColor(r.id) }} />
                          <span>
                            <span className="model-name">
                              <button className="model-link" onClick={() => onOpenModel(r.id)} title="Open model stats">
                                {r.name}
                              </button>
                              {s?.frontier && (
                                <span className="frontier" title="Worth considering: no other model here is better, cheaper and faster all at once">
                                  ◆
                                </span>
                              )}
                            </span>
                            <span className="muted small">{r.id}</span>
                          </span>
                        </div>
                      </td>
                      {r.state.status === 'done' && s ? (
                        <>
                          <td className="score-col">
                            <div className="bar-cell">
                              <div className="bar">
                                <div className="bar-fill" style={{ width: pct(s.accuracy), background: modelColor(r.id) }} />
                              </div>
                              <span className="bar-label">{pct(s.accuracy)}</span>
                            </div>
                            <div className="muted small">
                              {r.state.result.passed}/{r.state.result.total - r.state.result.errors} correct
                            </div>
                            <ApiErrors n={r.state.result.errors} />
                          </td>
                          <td className="num">{formatCost(s.costPerTask)}</td>
                          <td className="num">{secs(s.timePerTaskMs)}</td>
                          <td className="num muted">{formatCost(r.state.result.costUsd)}</td>
                        </>
                      ) : r.state.status === 'loading' ? (
                        <td colSpan={4}>
                          <div className="bar-cell">
                            <div className="bar">
                              <div className="bar-fill progress indeterminate" />
                            </div>
                            <span className="bar-label muted">running…</span>
                          </div>
                        </td>
                      ) : (
                        <td colSpan={4} className="error-text">
                          {r.state.status === 'error' ? r.state.error : ''}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {allDone && <ChooseGuide rows={[...scored].sort(compareScored)} nameOf={nameOf} />}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Sample results</h2>
            <span className="muted small">Click a cell to see the model's answer</span>
          </div>
          {sampleRows.length === 0 ? (
            <div className="card-empty muted">
              {allDone ? 'No model finished successfully.' : 'Waiting for the first model to finish…'}
            </div>
          ) : (
            <div className="table-scroll">
              <table className="samples">
                <thead>
                  <tr>
                    <th>Prompt</th>
                    <th className="center">Target</th>
                    {rows.map((r) => (
                      <th key={r.id} className="center">
                        <span className="model-cell compact">
                          <span className="dot" style={{ background: modelColor(r.id) }} />
                          {r.name}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sampleRows.map((s) => (
                    <tr key={s.sampleId}>
                      <td className="prompt">{s.preview}</td>
                      <td className="center mono">{s.target}</td>
                      {rows.map((r) => {
                        if (r.state.status === 'loading')
                          return (
                            <td key={r.id} className="center">
                              <span className="cell pending spin" aria-label="Pending" />
                            </td>
                          )
                        if (r.state.status === 'error')
                          return (
                            <td key={r.id} className="center muted">
                              –
                            </td>
                          )
                        const res = lookup(r.id, s.sampleId)
                        const kind = !res ? 'pending' : res.error ? 'error' : res.passed ? 'pass' : 'fail'
                        const isSel = selected?.modelId === r.id && selected.sampleId === s.sampleId
                        return (
                          <td key={r.id} className="center">
                            <button
                              className={`cell ${kind}${isSel ? ' sel' : ''}`}
                              onClick={() => setSelected(isSel ? null : { modelId: r.id, sampleId: s.sampleId })}
                              aria-label={kind}
                              title={res?.extracted ? `Extracted: ${res.extracted}` : res?.error}
                            >
                              {kind === 'pass' ? '✓' : kind === 'fail' ? '✕' : '⚠'}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selected && detail && (
          <section className="card detail">
            <div className="card-head">
              <h2>
                <span className="dot" style={{ background: modelColor(selected.modelId) }} />
                {shortName(
                  models.find((m) => m.id === selected.modelId),
                  selected.modelId,
                )}{' '}
                · {detail.sampleId}
              </h2>
              <button className="link-btn" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
            <div className="detail-body">
              <div className="detail-grid">
                <div>
                  <div className="detail-label">Result</div>
                  <div className={detail.error ? 'warn' : detail.passed ? 'pass-text' : 'error-text'}>
                    {detail.error ? 'Error' : detail.passed ? 'Passed' : 'Failed'}
                  </div>
                </div>
                <div>
                  <div className="detail-label">Target</div>
                  <div className="mono">{detail.target}</div>
                </div>
                <div>
                  <div className="detail-label">Extracted</div>
                  <div className="mono">{detail.extracted ?? '–'}</div>
                </div>
                <div>
                  <div className="detail-label">Latency</div>
                  <div>{detail.latencyMs != null ? `${detail.latencyMs.toLocaleString()} ms` : '–'}</div>
                </div>
                <div>
                  <div className="detail-label">Cost</div>
                  <div>{formatCost(detail.costUsd)}</div>
                </div>
                <div>
                  <div className="detail-label">Tokens in / out</div>
                  <div>
                    {detail.promptTokens != null ? `${detail.promptTokens} / ${detail.completionTokens ?? 0}` : '–'}
                  </div>
                </div>
              </div>
              <div className="detail-label">Prompt</div>
              <div className="detail-text">{detail.preview}</div>
              <div className="detail-label">{detail.error ? 'Error' : 'Model output'}</div>
              <pre className="detail-text output">{detail.error ?? detail.output}</pre>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
