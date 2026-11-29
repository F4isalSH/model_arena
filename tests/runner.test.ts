import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { chat } from '../server/openrouter.ts'
import { runEval } from '../server/evals/runner.ts'
import { basicMath } from '../server/evals/suites/basicMath.ts'

type Call = typeof chat

// Fake model: answers from a script keyed by question, so no network and no cost.
const fakeModel =
  (answer: (question: string) => string | Error, opts: { costUsd?: number | null } = {}): Call =>
  async ({ messages }) => {
    const reply = answer(messages[0].content)
    if (reply instanceof Error) throw reply
    return { content: reply, promptTokens: 10, completionTokens: 20, costUsd: opts.costUsd === undefined ? 0.001 : opts.costUsd, latencyMs: 500 }
  }

const samples = basicMath.samples.slice(0, 4)
const right = (q: string) => `Answer: ${samples.find((s) => q.startsWith(s.input.question))!.target}`

describe('runEval', () => {
  it('scores every case and sums cost and tokens', async () => {
    const r = await runEval(basicMath, 'fake/model', samples, fakeModel(right))
    assert.equal(r.total, 4)
    assert.equal(r.passed, 4)
    assert.equal(r.errors, 0)
    assert.equal(r.score, 1)
    assert.equal(r.costUsd, 0.004)
    assert.equal(r.promptTokens, 40)
    assert.equal(r.completionTokens, 80)
    assert.deepEqual(r.results.map((x) => x.sampleId), samples.map((s) => s.id)) // input order kept
  })

  it('keeps API errors out of the score and records the message', async () => {
    const first = samples[0].input.question
    const r = await runEval(basicMath, 'fake/model', samples, fakeModel((q) => (q.startsWith(first) ? new Error('rate limited') : right(q))))
    assert.equal(r.errors, 1)
    assert.equal(r.passed, 3)
    assert.equal(r.score, 1) // 3/3 answered, not 3/4
    assert.equal(r.results[0].error, 'rate limited')
    assert.equal(r.costUsd, 0.003) // only answered calls cost money
  })

  it('counts a wrong answer as failed, not as an error', async () => {
    const r = await runEval(basicMath, 'fake/model', samples.slice(0, 1), fakeModel(() => 'Answer: -1'))
    assert.deepEqual([r.passed, r.errors, r.score], [0, 0, 0])
    assert.equal(r.results[0].extracted, '-1')
  })

  it('reports no cost when the provider reports none', async () => {
    const r = await runEval(basicMath, 'fake/model', samples, fakeModel(right, { costUsd: null }))
    assert.equal(r.costUsd, null)
  })
})
