import { formatCost, modelColor } from '../format'
import type { Scored } from '../scoring'

type Props = {
  rows: Scored[] // already sorted best-first
  nameOf: (modelId: string) => string
}

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const secs = (ms: number | null) => (ms == null ? '–' : `${(ms / 1000).toFixed(2)}s`)

// Plain-language "which one should I pick?" built from the table's own numbers.
export function ChooseGuide({ rows, nameOf }: Props) {
  if (rows.length < 2) return null
  const worth = rows.filter((s) => s.frontier)
  const lowest = (key: 'costPerTask' | 'timePerTaskMs') =>
    worth.filter((s) => s[key] != null).sort((a, b) => a[key]! - b[key]!)[0]

  const best = worth[0]
  const cheapest = lowest('costPerTask')
  const fastest = lowest('timePerTaskMs')
  const skip = rows.filter((s) => !s.frontier)

  return (
    <div className="choose">
      <div className="choose-title">How to choose</div>
      <ul>
        {best && (
          <li>
            <span className="choose-q">Need the most correct answers?</span> <ModelName id={best.modelId} name={nameOf(best.modelId)} />
            <span className="muted"> — {pct(best.accuracy)} correct</span>
          </li>
        )}
        {cheapest && (
          <li>
            <span className="choose-q">Need it cheap?</span> <ModelName id={cheapest.modelId} name={nameOf(cheapest.modelId)} />
            <span className="muted">
              {' '}
              — {formatCost(cheapest.costPerTask)} per task, {pct(cheapest.accuracy)} correct
            </span>
          </li>
        )}
        {fastest && (
          <li>
            <span className="choose-q">Need it fast?</span> <ModelName id={fastest.modelId} name={nameOf(fastest.modelId)} />
            <span className="muted">
              {' '}
              — {secs(fastest.timePerTaskMs)} per task, {pct(fastest.accuracy)} correct
            </span>
          </li>
        )}
        {skip.map((s) => (
          <li key={s.modelId}>
            <span className="choose-q">Skip</span> <ModelName id={s.modelId} name={nameOf(s.modelId)} />
            <span className="muted"> — {nameOf(s.dominatedBy[0])} is at least as accurate, fast and cheap</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ModelName({ id, name }: { id: string; name: string }) {
  return (
    <strong className="choose-name">
      <span className="dot" style={{ background: modelColor(id) }} />
      {name}
    </strong>
  )
}
