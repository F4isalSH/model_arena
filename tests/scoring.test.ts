import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { compareScored, scoreRuns, withFrontier, type Metrics } from '../src/scoring.ts'
import { ids, result } from './helpers.ts'

const m = (modelId: string, accuracy: number, costPerTask: number | null, timePerTaskMs: number | null): Metrics => ({
  modelId,
  accuracy,
  costPerTask,
  timePerTaskMs,
})

describe('frontier (◆)', () => {
  it('drops a model that another beats or ties on all three', () => {
    const rows = withFrontier([m('A', 1, 0.002, 3000), m('B', 0.9, 0.0001, 1200), m('C', 0.9, 0.0003, 2000)])
    assert.deepEqual(
      rows.map((r) => [r.modelId, r.frontier, r.dominatedBy]),
      [
        ['A', true, []],
        ['B', true, []],
        ['C', false, ['B']],
      ],
    )
  })

  it('keeps both of two identical models (neither is strictly better)', () => {
    const rows = withFrontier([m('A', 1, 0.001, 1000), m('B', 1, 0.001, 1000)])
    assert.deepEqual(rows.map((r) => r.frontier), [true, true])
  })

  it('treats missing cost or time as worst, so missing data never wins', () => {
    const rows = withFrontier([m('A', 1, null, 1000), m('B', 1, 0.001, 1000)])
    assert.deepEqual(rows.map((r) => r.frontier), [false, true])
  })
})

describe('ranking', () => {
  it('orders by accuracy, then cheaper, then faster', () => {
    const sorted = [m('slow', 0.9, 0.001, 3000), m('best', 1, 0.01, 5000), m('fast', 0.9, 0.001, 1000), m('cheap', 0.9, 0.0001, 9000)]
      .sort(compareScored)
      .map((r) => r.modelId)
    assert.deepEqual(sorted, ['best', 'cheap', 'fast', 'slow'])
  })
})

describe('scoreRuns (one Arena run)', () => {
  it('leaves API errors out of accuracy', () => {
    // 4 correct, 1 API error out of 5 → 4/4, not 4/5.
    const [s] = scoreRuns([result('A', { cases: ids('m', 5), passed: 4, errors: 1 })])
    assert.equal(s.accuracy, 1)
  })

  it('divides cost by answered cases only', () => {
    const [s] = scoreRuns([result('A', { cases: ids('m', 5), passed: 4, errors: 1, costUsd: 0.004 })])
    assert.equal(s.costPerTask, 0.001)
  })

  it('reports no cost when the provider reported none', () => {
    const [s] = scoreRuns([result('A', { cases: ids('m', 5), passed: 5, costUsd: null })])
    assert.equal(s.costPerTask, null)
  })
})
