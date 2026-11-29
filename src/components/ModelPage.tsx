import type { EvalSummary, ModelInfo } from '../../shared/types.ts'
import { formatContext, formatCost, formatPrice, modelColor, shortName } from '../format'
import { modelEvalStats, setLabel } from '../modelStats'
import { ApiErrors } from './ApiErrors'
import type { EvalRun } from '../types'

type Props = {
  modelId: string
  models: ModelInfo[]
  evals: EvalSummary[]
  runs: EvalRun[]
  onOpenRun: (runId: string) => void
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const secs = (ms: number | null) => (ms == null ? '–' : `${(ms / 1000).toFixed(2)}s`)
const tok = (n: number | null) => (n == null ? '–' : Math.round(n).toLocaleString())
const when = (t: number) =>
  new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function ModelPage({ modelId, models, evals, runs, onOpenRun }: Props) {
  const model = models.find((m) => m.id === modelId)
  const stats = modelEvalStats(runs, modelId)
  const evalName = (id: string) => evals.find((e) => e.id === id)?.name ?? id
  const history = runs.filter((r) => r.byModel[modelId] && r.byModel[modelId].status !== 'loading')

  return (
    <div className="arena-scroll">
      <div className="arena-inner">
        <div className="run-head">
          <div>
            <div className="run-head-meta">
              <span className="dot" style={{ background: modelColor(modelId) }} />
              <span className="muted small">{modelId}</span>
            </div>
            <h1>{shortName(model, modelId)}</h1>
            {model && (
              <p className="muted">
                {model.provider} · {formatPrice(model)} · {formatContext(model.contextLength)}
              </p>
            )}
          </div>
        </div>

        <section className="card">
          <div className="card-head">
            <h2>Per-eval averages</h2>
            <span className="muted small">pooled over runs of the same test set · per answered case</span>
          </div>
          {stats.length === 0 ? (
            <div className="card-empty muted">No runs with this model yet. Run it in the Arena to see averages here.</div>
          ) : (
            <div className="table-scroll">
              <table className="board">
                <thead>
                  <tr>
                    <th>Eval</th>
                    <th>Test set</th>
                    <th className="num">Runs</th>
                    <th className="score-col">Accuracy</th>
                    <th className="num">Tokens / task</th>
                    <th className="num">Time / task</th>
                    <th className="num">Cost / task</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((s) => (
                    <tr key={`${s.evalId}#${s.caseKey}`}>
                      <td>
                        <div className="model-name">{evalName(s.evalId)}</div>
                        <div className="muted small">last run {when(s.lastRunAt)}</div>
                      </td>
                      <td>
                        <div>{setLabel(evals.find((e) => e.id === s.evalId), s.caseKey)}</div>
                        <div className="muted small">{s.size} cases</div>
                      </td>
                      <td className="num">
                        <div>{s.runs}</div>
                        {s.failedRuns > 0 && <div className="warn small">{s.failedRuns} failed</div>}
                      </td>
                      <td className="score-col">
                        {s.answered > 0 ? (
                          <>
                            <div className="bar-cell">
                              <div className="bar">
                                <div className="bar-fill" style={{ width: pct(s.accuracy), background: modelColor(modelId) }} />
                              </div>
                              <span className="bar-label">{pct(s.accuracy)}</span>
                            </div>
                            <div className="muted small">
                              {s.passed}/{s.answered} correct
                            </div>
                            <ApiErrors n={s.errors} />
                          </>
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                      <td className="num">
                        <div>{tok(s.promptTokensPerTask != null && s.completionTokensPerTask != null ? s.promptTokensPerTask + s.completionTokensPerTask : null)}</div>
                        <div className="muted small">
                          {tok(s.promptTokensPerTask)} in · {tok(s.completionTokensPerTask)} out
                        </div>
                      </td>
                      <td className="num">{secs(s.timePerTaskMs)}</td>
                      <td className="num">{formatCost(s.costPerTask)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {history.length > 0 && (
          <section className="card">
            <div className="card-head">
              <h2>Run history</h2>
              <span className="muted small">click a run to open it</span>
            </div>
            <div className="table-scroll">
              <table className="board">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Eval</th>
                    <th className="num">Accuracy</th>
                    <th className="num">Time / task</th>
                    <th className="num">Cost</th>
                    <th className="num">Compared with</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((r) => {
                    const s = r.byModel[modelId]
                    return (
                      <tr key={r.id} className="clickable" onClick={() => onOpenRun(r.id)}>
                        <td className="muted">{when(r.startedAt)}</td>
                        <td>{evalName(r.evalId)}</td>
                        {s.status === 'done' ? (
                          <>
                            <td className="num">
                              {pct(s.result.total > s.result.errors ? s.result.passed / (s.result.total - s.result.errors) : 0)}{' '}
                              <span className="muted small">({s.result.passed}/{s.result.total - s.result.errors})</span>
                              <ApiErrors n={s.result.errors} />
                            </td>
                            <td className="num">{secs(s.result.avgLatencyMs)}</td>
                            <td className="num">{formatCost(s.result.costUsd)}</td>
                          </>
                        ) : (
                          <td colSpan={3} className="error-text">
                            {s.status === 'error' ? s.error : ''}
                          </td>
                        )}
                        <td className="num muted">
                          {r.modelIds.length > 1 ? `${r.modelIds.length - 1} other${r.modelIds.length > 2 ? 's' : ''}` : '–'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
