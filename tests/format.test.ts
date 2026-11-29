import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { formatCost } from '../src/format.ts'

describe('formatCost', () => {
  it('shows tiny costs with 2 significant digits instead of $0.0000', () => {
    assert.equal(formatCost(0.000044), '$0.000044')
    assert.equal(formatCost(0.00034), '$0.00034')
  })

  it('shows cents normally', () => {
    assert.equal(formatCost(0.5), '$0.50')
    assert.equal(formatCost(12.345), '$12.35')
  })

  it('handles zero, missing and sub-nano values', () => {
    assert.equal(formatCost(0), '$0')
    assert.equal(formatCost(null), '–')
    assert.equal(formatCost(undefined), '–')
    assert.equal(formatCost(1e-10), '<$0.00000001')
  })
})
