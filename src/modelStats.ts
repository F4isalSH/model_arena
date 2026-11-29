// Per-model, per-eval averages across all saved runs, split by test set.
//
// Runs are grouped by the exact test cases they ran (the case ids in the results), not
// by a saved label, so only runs that asked exactly the same questions are pooled.
// Each group is named after the eval's test set with those cases (Quick check, Full…).
//
// Averages are pooled over samples, not averaged per run, so a 20-sample run counts
// 4× as much as a 5-sample run:
//   accuracy       = Σ passed / Σ answered             (API errors left out, counted separately)
//   tokens / task  = Σ tokens / Σ successful calls
//   time / task    = Σ (avg latency × successful calls) / Σ successful calls
//   cost / task    = Σ cost / Σ successful calls       (runs that reported cost only)

import type { EvalSummary, TestSet } from '../shared/types.ts'
import type { EvalRun } from './types'

export type EvalStats = {
  evalId: string
  caseKey: string // the exact case ids this group ran, sorted and joined — the grouping key
  size: number // test cases per run
  runs: number // runs that completed for this model
  failedRuns: number // runs where the whole request failed
  samples: number // test cases sent, including ones that hit an API error
  answered: number // test cases the model actually answered (samples − errors)
  passed: number
  errors: number
  accuracy: number
  promptTokensPerTask: number | null
  completionTokensPerTask: number | null
  timePerTaskMs: number | null
  costPerTask: number | null
  lastRunAt: number
}

// The case ids a run used, sorted: taken from any model that finished (they all ran the same cases).
// null = no model finished, so we can't tell which cases were run.
export function runCaseIds(run: EvalRun): string[] | null {
  for (const s of Object.values(run.byModel)) if (s.status === 'done') return s.result.results.map((r) => r.sampleId).sort()
  return null
}

export const caseKeyOf = (ids: string[]) => [...ids].sort().join(',')

// The named test set with exactly these cases, if any.
export function setForCases(evalDef: EvalSummary | undefined, caseKey: string): TestSet | undefined {
  return evalDef?.sets.find((s) => caseKeyOf(s.sampleIds) === caseKey)
}

export function setLabel(evalDef: EvalSummary | undefined, caseKey: string): string {
  const set = setForCases(evalDef, caseKey)
  const n = caseKey ? caseKey.split(',').length : 0
  return set ? set.name : `Other ${n} case${n === 1 ? '' : 's'}`
}

export function modelEvalStats(runs: EvalRun[], modelId: string): EvalStats[] {
  const byEval = new Map<
    string,
    { evalId: string; caseKey: string; size: number; runs: number; failedRuns: number; samples: number; passed: number; errors: number; ok: number; prompt: number; completion: number; timeSum: number; costSum: number; costOk: number; lastRunAt: number }
  >()

  for (const run of runs) {
    const state = run.byModel[modelId]
    const ids = runCaseIds(run)
    if (!state || state.status === 'loading' || ids == null) continue
    const caseKey = ids.join(',')
    const key = `${run.evalId}#${caseKey}`
    const a = byEval.get(key) ?? { evalId: run.evalId, caseKey, size: ids.length, runs: 0, failedRuns: 0, samples: 0, passed: 0, errors: 0, ok: 0, prompt: 0, completion: 0, timeSum: 0, costSum: 0, costOk: 0, lastRunAt: 0 }
    a.lastRunAt = Math.max(a.lastRunAt, run.startedAt)
    if (state.status === 'error') {
      a.failedRuns++
    } else {
      const r = state.result
      const ok = r.total - r.errors
      a.runs++
      a.samples += r.total
      a.passed += r.passed
      a.errors += r.errors
      a.ok += ok
      a.prompt += r.promptTokens ?? 0
      a.completion += r.completionTokens ?? 0
      a.timeSum += (r.avgLatencyMs ?? 0) * ok
      if (r.costUsd != null) {
        a.costSum += r.costUsd
        a.costOk += ok
      }
    }
    byEval.set(key, a)
  }

  return [...byEval.values()]
    .map((a) => ({
      evalId: a.evalId,
      caseKey: a.caseKey,
      size: a.size,
      runs: a.runs,
      failedRuns: a.failedRuns,
      samples: a.samples,
      answered: a.ok,
      passed: a.passed,
      errors: a.errors,
      accuracy: a.ok ? a.passed / a.ok : 0,
      promptTokensPerTask: a.ok ? a.prompt / a.ok : null,
      completionTokensPerTask: a.ok ? a.completion / a.ok : null,
      timePerTaskMs: a.ok ? a.timeSum / a.ok : null,
      costPerTask: a.costOk ? a.costSum / a.costOk : null,
      lastRunAt: a.lastRunAt,
    }))
    .sort((x, y) => y.lastRunAt - x.lastRunAt)
}

export type ModelEvalStats = EvalStats & { modelId: string }

// For every eval, then every group of exact cases: each model's pooled averages.
// Models with no answered test cases in a group are left out (nothing to score).
export function evalLeaderboards(runs: EvalRun[]): Map<string, Map<string, ModelEvalStats[]>> {
  const out = new Map<string, Map<string, ModelEvalStats[]>>()
  for (const modelId of modelsWithHistory(runs)) {
    for (const s of modelEvalStats(runs, modelId)) {
      if (s.answered === 0) continue
      const byCases = out.get(s.evalId) ?? new Map<string, ModelEvalStats[]>()
      byCases.set(s.caseKey, [...(byCases.get(s.caseKey) ?? []), { ...s, modelId }])
      out.set(s.evalId, byCases)
    }
  }
  return out
}

// Model ids that appear in any saved run, most recently used first.
export function modelsWithHistory(runs: EvalRun[]): string[] {
  const seen = new Set<string>()
  for (const r of runs) for (const id of r.modelIds) seen.add(id)
  return [...seen]
}
