import { chat } from '../openrouter.ts'
import type { RunResult, SampleResult } from '../../shared/types.ts'
import type { EvalSpec, Sample } from './types.ts'

const CONCURRENCY = 5

// Runs items through fn with at most `limit` in flight; keeps input order.
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

// `call` defaults to the real OpenRouter client; tests pass a fake one.
export async function runEval(
  spec: EvalSpec,
  modelId: string,
  samples: Sample[],
  call: typeof chat = chat,
): Promise<RunResult> {
  const results = await mapLimit(samples, CONCURRENCY, async (sample): Promise<SampleResult> => {
    const base = { sampleId: sample.id, preview: spec.preview(sample), target: spec.targetLabel?.(sample) ?? String(sample.target) }
    try {
      const res = await call({ model: modelId, messages: spec.prompt(sample), ...spec.params })
      const score = spec.score(sample, res.content)
      return {
        ...base,
        passed: score.passed,
        extracted: score.extracted,
        output: res.content,
        latencyMs: res.latencyMs,
        costUsd: res.costUsd,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      }
    } catch (err) {
      return { ...base, passed: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  const ok = results.filter((r) => !r.error)
  const costs = ok.map((r) => r.costUsd).filter((c): c is number => typeof c === 'number')

  return {
    evalId: spec.id,
    modelId,
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    errors: results.length - ok.length,
    // API errors (timeouts, rate limits…) aren't the model's fault: they're excluded from accuracy and reported as `errors`.
    score: ok.length ? results.filter((r) => r.passed).length / ok.length : 0,
    avgLatencyMs: ok.length ? Math.round(ok.reduce((s, r) => s + (r.latencyMs ?? 0), 0) / ok.length) : null,
    costUsd: costs.length ? costs.reduce((a, b) => a + b, 0) : null,
    promptTokens: ok.reduce((s, r) => s + (r.promptTokens ?? 0), 0),
    completionTokens: ok.reduce((s, r) => s + (r.completionTokens ?? 0), 0),
    results,
  }
}
