// How models are compared — follows the common practice of public LLM leaderboards
// (Artificial Analysis, HELM): quality, speed and cost are reported side by side,
// ranked by quality, and the trade-off is shown with a Pareto frontier rather than
// blended into one weighted score.
//
// - Accuracy:       passed / answered. API errors are left out (and flagged in the UI). Primary ranking key.
// - Cost per task:  USD spent / successful calls (Artificial Analysis "Cost per Task").
// - Time per task:  mean end-to-end latency of successful calls (≈ AA "Time per Task").
// - Frontier:       a model is on the Pareto frontier if no other model in the set is at
//                   least as good on all three and strictly better on one. Anything off
//                   the frontier has a strictly better alternative in the set.

import type { RunResult } from '../shared/types.ts'

export type Metrics = {
  modelId: string
  accuracy: number // 0..1
  costPerTask: number | null // USD per successful call; null = not reported
  timePerTaskMs: number | null // null = no successful calls
}

export type Scored = Metrics & {
  frontier: boolean
  dominatedBy: string[] // model ids that beat this one on every criterion
}

// Missing cost/time counts as worst, so a model can't win on data it didn't report.
const orWorst = (v: number | null) => v ?? Number.POSITIVE_INFINITY

function dominates(a: Metrics, b: Metrics): boolean {
  const ge =
    a.accuracy >= b.accuracy &&
    orWorst(a.costPerTask) <= orWorst(b.costPerTask) &&
    orWorst(a.timePerTaskMs) <= orWorst(b.timePerTaskMs)
  const gt =
    a.accuracy > b.accuracy ||
    orWorst(a.costPerTask) < orWorst(b.costPerTask) ||
    orWorst(a.timePerTaskMs) < orWorst(b.timePerTaskMs)
  return ge && gt
}

// Adds frontier / dominatedBy to any set of models measured on the same eval.
export function withFrontier<T extends Metrics>(items: T[]): (T & Scored)[] {
  return items.map((s) => {
    const dominatedBy = items.filter((o) => o !== s && dominates(o, s)).map((o) => o.modelId)
    return { ...s, frontier: dominatedBy.length === 0, dominatedBy }
  })
}

// Metrics for the models in a single run.
export function scoreRuns(results: RunResult[]): Scored[] {
  return withFrontier(
    results.map((r) => {
      const ok = r.total - r.errors
      return {
        modelId: r.modelId,
        accuracy: ok > 0 ? r.passed / ok : 0, // computed here so older saved runs use the same rule
        costPerTask: r.costUsd != null && ok > 0 ? r.costUsd / ok : null,
        timePerTaskMs: r.avgLatencyMs,
      }
    }),
  )
}

// Leaderboard order: accuracy, then cheaper, then faster.
export function compareScored(a: Metrics, b: Metrics): number {
  return (
    b.accuracy - a.accuracy ||
    orWorst(a.costPerTask) - orWorst(b.costPerTask) ||
    orWorst(a.timePerTaskMs) - orWorst(b.timePerTaskMs)
  )
}
