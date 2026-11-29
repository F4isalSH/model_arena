import { useState } from 'react'
import type { EvalSummary, ModelInfo } from '../../shared/types.ts'
import { formatCost, modelColor, shortName } from '../format'
import { caseKeyOf, evalLeaderboards, setForCases, setLabel } from '../modelStats'
import { compareScored, withFrontier } from '../scoring'
import type { EvalRun } from '../types'
import { ApiErrors } from './ApiErrors'
import { CaseList } from './CaseList'
import { ChooseGuide } from './ChooseGuide'

type Props = {
  models: ModelInfo[]
  evals: EvalSummary[]
  runs: EvalRun[]
  onOpenModel: (modelId: string) => void
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const secs = (ms: number | null) => (ms == null ? '–' : `${(ms / 1000).toFixed(2)}s`)
const tok = (n: number | null) => (n == null ? '–' : Math.round(n).toLocaleString())

// Pick an eval, then a test set: every model's pooled averages over runs of exactly those cases,
// so everyone in the table answered the same questions.
export function ModelsLeaderboard({ models, evals, runs, onOpenModel }: Props) {
  const boards = evalLeaderboards(runs)
  const nameOf = (id: string) =>
    shortName(
      models.find((m) => m.id === id),
      id,
    )
  // Every known eval (server order), then any eval ids only present in history.
  const evalIds = [...evals.map((e) => e.id), ...[...boards.keys()].filter((id) => !evals.some((e) => e.id === id))]
  const [picked, setPicked] = useState<string | null>(null)
  // Default to the first eval that has results.
  const evalId = picked && evalIds.includes(picked) ? picked : (evalIds.find((id) => boards.has(id)) ?? evalIds[0])
  const def = evals.find((e) => e.id === evalId)

  // Groups of exact cases that have runs: named sets in the eval's order, then any others.
  // Default: the group the most models were run on (ties → more cases).
  const [pickedGroup, setPickedGroup] = useState<Record<string, string>>({})
  const byCases = (evalId && boards.get(evalId)) || new Map<string, never[]>()
  const setOrder = (key: string) => {
    const i = def?.sets.findIndex((s) => caseKeyOf(s.sampleIds) === key) ?? -1
    return i === -1 ? Infinity : i
  }
  const groups = [...byCases.keys()].sort((a, b) => setOrder(a) - setOrder(b))
  const sizeOf = (key: string) => key.split(',').length
  const defaultGroup = [...groups].sort(
    (a, b) => byCases.get(b)!.length - byCases.get(a)!.length || sizeOf(b) - sizeOf(a),
  )[0]
  const group = evalId && groups.includes(pickedGroup[evalId]) ? pickedGroup[evalId] : defaultGroup
  const set = group != null ? setForCases(def, group) : undefined
  const rows = group != null ? withFrontier(byCases.get(group) ?? []).sort(compareScored) : []
  const modelCount = (id: string) => new Set([...(boards.get(id)?.values() ?? [])].flat().map((s) => s.modelId)).size

  return (
    <div className="arena-scroll">
      <div className="arena-inner">
        <div className="arena-intro">
          <h1>Leaderboard</h1>
          <p>
            Pick an eval and a test set. Only runs of that exact set are compared, so every model answered the same
            questions. Most accurate at the top. ◆ means no other model here is better, cheaper and faster all at once.
          </p>
        </div>

        {boards.size === 0 ? (
          <div className="card">
            <div className="card-empty muted">
              No completed runs yet. Run an eval in the Arena and results will show up here.
            </div>
          </div>
        ) : (
          <>
            <div className="board-filters">
              <label>
                <span>Eval</span>
                <select value={evalId} onChange={(e) => setPicked(e.target.value)}>
                  {evalIds.map((id) => {
                    const n = modelCount(id)
                    return (
                      <option key={id} value={id}>
                        {evals.find((e) => e.id === id)?.name ?? id} — {n ? `${n} model${n === 1 ? '' : 's'}` : 'no runs'}
                      </option>
                    )
                  })}
                </select>
              </label>
              {groups.length > 0 && group != null && (
                <label>
                  <span>Test set</span>
                  <select value={group} onChange={(e) => setPickedGroup((p) => ({ ...p, [evalId]: e.target.value }))}>
                    {groups.map((key) => {
                      const m = byCases.get(key)!.length
                      return (
                        <option key={key} value={key}>
                          {setLabel(def, key)} ({sizeOf(key)} cases) — {m} model{m === 1 ? '' : 's'}
                        </option>
                      )
                    })}
                  </select>
                </label>
              )}
            </div>

            {rows.length === 0 ? (
              <div className="card">
                <div className="card-empty muted">
                  No runs for {def?.name ?? evalId} yet. Run it in the Arena and results will show up here.
                </div>
              </div>
            ) : (
              <section className="card">
                <div className="card-head">
                  <h2>
                    {def?.name ?? evalId}
                    {def && <span className="tag">{def.category}</span>}
                  </h2>
                  <span className="muted small">
                    {group != null ? setLabel(def, group) : ''} · same {group != null ? sizeOf(group) : 0} cases for every
                    model · {def?.metric.toLowerCase() ?? 'accuracy'}
                  </span>
                </div>
                {group != null && (
                  <div className="set-info">
                    <p className="muted small">
                      {set?.description ??
                        'These cases no longer match a named test set (an older run, or the set was changed since).'}
                    </p>
                    <CaseList evalDef={def} sampleIds={group.split(',')} />
                  </div>
                )}
                <div className="table-scroll">
                  <table className="board">
                    <thead>
                      <tr>
                        <th className="num">#</th>
                        <th>Model</th>
                        <th className="score-col">{def?.metric ?? 'Accuracy'}</th>
                        <th className="num">Runs</th>
                        <th className="num">Tokens / task</th>
                        <th className="num">Time / task</th>
                        <th className="num">Cost / task</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((s, i) => (
                        <tr key={s.modelId}>
                          <td className="num muted">{i + 1}</td>
                          <td>
                            <div className="model-cell">
                              <span className="dot" style={{ background: modelColor(s.modelId) }} />
                              <span>
                                <span className="model-name">
                                  <button
                                    className="model-link"
                                    onClick={() => onOpenModel(s.modelId)}
                                    title="Open model stats"
                                  >
                                    {nameOf(s.modelId)}
                                  </button>
                                  {s.frontier && (
                                    <span
                                      className="frontier"
                                      title="Worth considering: no other model here is better, cheaper and faster all at once"
                                    >
                                      ◆
                                    </span>
                                  )}
                                </span>
                                <span className="muted small">{s.modelId}</span>
                              </span>
                            </div>
                          </td>
                          <td className="score-col">
                            <div className="bar-cell">
                              <div className="bar">
                                <div
                                  className="bar-fill"
                                  style={{
                                    width: pct(s.accuracy),
                                    background: modelColor(s.modelId),
                                  }}
                                />
                              </div>
                              <span className="bar-label">{pct(s.accuracy)}</span>
                            </div>
                            <div className="muted small">
                              {s.passed}/{s.answered} correct
                            </div>
                            <ApiErrors n={s.errors} />
                          </td>
                          <td className="num">
                            <div>{s.runs}</div>
                            <div className="muted small">{s.answered} answers</div>
                            {s.failedRuns > 0 && (
                              <div className="warn small" title="Runs where the whole request failed (e.g. provider down) — nothing from them is counted">
                                +{s.failedRuns} failed
                              </div>
                            )}
                          </td>
                          <td className="num">
                            <div>
                              {tok(
                                s.promptTokensPerTask != null && s.completionTokensPerTask != null
                                  ? s.promptTokensPerTask + s.completionTokensPerTask
                                  : null,
                              )}
                            </div>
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
                <ChooseGuide rows={rows} nameOf={nameOf} />
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
