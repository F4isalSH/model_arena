// Small builders for fake run data, so tests read as "what happened" rather than object soup.
import type { RunResult } from '../shared/types.ts'
import type { EvalRun, ModelRun } from '../src/types.ts'

type ResultOpts = { evalId?: string; cases: string[]; passed: number; errors?: number; latencyMs?: number; costUsd?: number | null }

export function result(modelId: string, o: ResultOpts): RunResult {
  const errors = o.errors ?? 0
  return {
    evalId: o.evalId ?? 'e',
    modelId,
    total: o.cases.length,
    passed: o.passed,
    errors,
    score: 0, // deliberately wrong: the client must recompute accuracy itself
    avgLatencyMs: o.latencyMs ?? 1000,
    costUsd: o.costUsd === undefined ? 0.001 : o.costUsd,
    promptTokens: 100,
    completionTokens: 200,
    results: o.cases.map((sampleId, i) => ({
      sampleId,
      preview: '',
      target: '',
      passed: i < o.passed,
      ...(i >= o.cases.length - errors ? { error: 'timeout' } : {}),
    })),
  }
}

export function run(id: string, results: RunResult[], extra: Partial<EvalRun> & { failed?: string[] } = {}): EvalRun {
  const byModel: Record<string, ModelRun> = Object.fromEntries(results.map((r) => [r.modelId, { status: 'done', result: r }]))
  for (const m of extra.failed ?? []) byModel[m] = { status: 'error', error: 'provider down' }
  return {
    id,
    evalId: results[0]?.evalId ?? 'e',
    modelIds: Object.keys(byModel),
    startedAt: 1,
    ...extra,
    byModel,
  }
}

export const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${String(i + 1).padStart(2, '0')}`)
