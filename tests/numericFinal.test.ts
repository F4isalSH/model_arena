import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { extractFinalNumber, numericFinal } from '../server/evals/scorers/numericFinal.ts'

describe('numericFinal scorer (Basic Math)', () => {
  it('uses the last "Answer:" line', () => {
    assert.equal(extractFinalNumber('7 × 8 = 56, minus 13 is 43.\nAnswer: 43'), '43')
    assert.equal(extractFinalNumber('Answer: 10\n…wait, recheck.\nAnswer: 12'), '12')
  })

  it('does not guess from stray numbers when there is no "Answer:" line', () => {
    assert.equal(extractFinalNumber('First 5, then 9, so the result is 215'), undefined)
    assert.deepEqual(numericFinal('The trip takes 215 minutes.', 215), { passed: false, extracted: 'no "Answer:" line' })
  })

  it('only reads "Answer:" at the start of a line', () => {
    assert.equal(extractFinalNumber('The answer: maybe 12 or 15.\nAnswer: 15'), '15')
    assert.equal(extractFinalNumber('My answer: 12 is wrong'), undefined)
  })

  it('tolerates markdown bold and "Final answer:"', () => {
    assert.equal(extractFinalNumber('**Answer:** 43'), '43')
    assert.equal(extractFinalNumber('**Answer: 43**'), '43')
    assert.equal(extractFinalNumber('Final answer: 43'), '43')
  })

  it('accepts money and thousands separators', () => {
    assert.deepEqual(numericFinal('Answer: $1,250', 1250), { passed: true, extracted: '1250' })
  })

  it('accepts decimals and negatives', () => {
    assert.equal(numericFinal('Answer: 2.5', 2.5).passed, true)
    assert.equal(numericFinal('Answer: -4', -4).passed, true)
  })

  it('fails a wrong number and shows what it read', () => {
    assert.deepEqual(numericFinal('Answer: 42', 43), { passed: false, extracted: '42' })
  })

  it('fails a reply with no number at all', () => {
    assert.deepEqual(numericFinal('I cannot solve this.', 43), { passed: false, extracted: 'no "Answer:" line' })
  })
})
