import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { EvalSummary } from '../shared/types.ts'
import { caseKeyOf, evalLeaderboards, modelEvalStats, setLabel } from '../src/modelStats.ts'
import { ids, result, run } from './helpers.ts'

const math: EvalSummary = {
  id: 'e',
  name: 'Math',
  category: 'Reasoning',
  description: '',
  metric: 'Accuracy',
  sampleCount: 20,
  samples: ids('m', 20).map((id) => ({ id, preview: id })),
  sets: [
    { id: 'quick', name: 'Quick check', description: '', sampleIds: ids('m', 5) },
    { id: 'full', name: 'Full', description: '', sampleIds: ids('m', 20) },
  ],
}

describe('pooled averages for one model', () => {
  it('pools answered cases across runs, and keeps API errors out', () => {
    const runs = [
      run('1', [result('A', { cases: ids('m', 5), passed: 5 })]),
      run('2', [result('A', { cases: ids('m', 5), passed: 3, errors: 1 })]),
    ]
    const [s] = modelEvalStats(runs, 'A')
    assert.equal(s.runs, 2)
    assert.equal(s.samples, 10)
    assert.equal(s.answered, 9)
    assert.equal(s.errors, 1)
    assert.equal(s.passed, 8)
    assert.equal(s.accuracy, 8 / 9)
  })

  it('counts a run that failed outright, without scoring it', () => {
    const runs = [run('1', [result('B', { cases: ids('m', 5), passed: 5 })], { failed: ['A'] })]
    const [s] = modelEvalStats(runs, 'A')
    assert.equal(s.failedRuns, 1)
    assert.equal(s.answered, 0)
  })

  it('skips runs that are still loading', () => {
    const r = run('1', [result('A', { cases: ids('m', 5), passed: 5 })])
    r.byModel.A = { status: 'loading' }
    assert.deepEqual(modelEvalStats([r], 'A'), [])
  })
})

describe('leaderboards group by the exact cases run', () => {
  const runs = [
    run('old5', [result('A', { cases: ids('m', 5), passed: 5 })], { sampleLimit: 5 }), // older "first 5" run
    run('new5', [result('B', { cases: ids('m', 5), passed: 4 })], { setId: 'quick' }),
    run('full', [result('A', { cases: ids('m', 20), passed: 19 })]),
    run('old7', [result('C', { cases: ids('m', 7), passed: 6 })], { sampleLimit: 7 }), // matches no set
  ]
  const groups = evalLeaderboards(runs).get('e')!

  it('never mixes runs of different cases', () => {
    const summary = [...groups].map(([key, rows]) => [setLabel(math, key), rows.map((r) => `${r.modelId} ${r.passed}/${r.answered}`)])
    assert.deepEqual(summary, [
      ['Quick check', ['A 5/5', 'B 4/5']],
      ['Full', ['A 19/20']],
      ['Other 7 cases', ['C 6/7']],
    ])
  })

  it('matches cases to a set regardless of order', () => {
    assert.equal(setLabel(math, caseKeyOf([...ids('m', 5)].reverse())), 'Quick check')
  })

  it('leaves out models with nothing answered', () => {
    const only = evalLeaderboards([run('1', [result('B', { cases: ids('m', 5), passed: 5 })], { failed: ['A'] })])
    assert.deepEqual([...only.get('e')!.values()][0].map((r) => r.modelId), ['B'])
  })
})
