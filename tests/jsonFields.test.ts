import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fieldsLabel, jsonFields, parseJsonObject } from '../server/evals/scorers/jsonFields.ts'

const target = { payer: 'Sarah Chen', date: '2025-02-14', amount: 1250, currency: 'USD' }

describe('parseJsonObject', () => {
  it('reads plain JSON, fenced JSON and JSON surrounded by text', () => {
    assert.deepEqual(parseJsonObject('{"a":1}'), { a: 1 })
    assert.deepEqual(parseJsonObject('```json\n{"a":1}\n```'), { a: 1 })
    assert.deepEqual(parseJsonObject('Sure! Here it is: {"a":1} Hope that helps.'), { a: 1 })
  })

  it('rejects non-JSON, arrays and broken JSON', () => {
    assert.equal(parseJsonObject('no json here'), undefined)
    assert.equal(parseJsonObject('[1,2]'), undefined)
    assert.equal(parseJsonObject('{"a":1'), undefined)
  })
})

describe('jsonFields scorer (Payment Extraction)', () => {
  it('passes an exact answer', () => {
    assert.deepEqual(jsonFields(JSON.stringify(target), target), { passed: true, extracted: 'all fields match' })
  })

  it('forgives case, spacing, hyphens, curly quotes and number formatting', () => {
    const out = '{"payer":"  sarah   chen ","date":"2025-02-14","amount":"1,250.00","currency":"usd"}'
    assert.equal(jsonFields(out, target).passed, true)
    assert.equal(jsonFields('{"payer":"Tariq Al Rashid"}', { payer: 'Tariq Al-Rashid' }).passed, true)
    assert.equal(jsonFields('{"payer":"James O’Neill"}', { payer: "James O'Neill" }).passed, true)
  })

  it('ignores Arabic diacritics and tatweel', () => {
    assert.equal(jsonFields('{"payer":"أَحْمَد العتـيبي"}', { payer: 'أحمد العتيبي' }).passed, true)
  })

  it('treats null, a missing key and "" as "not mentioned"', () => {
    const t = { payer: 'Tom', date: null }
    assert.equal(jsonFields('{"payer":"Tom","date":null}', t).passed, true)
    assert.equal(jsonFields('{"payer":"Tom"}', t).passed, true)
    assert.equal(jsonFields('{"payer":"Tom","date":""}', t).passed, true)
  })

  it('fails an invented value where the answer is null', () => {
    const r = jsonFields('{"payer":"Tom","date":"2025-03-10"}', { payer: 'Tom', date: null })
    assert.deepEqual(r, { passed: false, extracted: 'wrong: date="2025-03-10"' })
  })

  it('needs every field right and lists the wrong ones', () => {
    const out = '{"payer":"Sarah Chen","date":"2025-02-15","amount":1200,"currency":"USD"}'
    assert.deepEqual(jsonFields(out, target), { passed: false, extracted: 'wrong: date="2025-02-15", amount=1200' })
  })

  it('does not accept a different date format', () => {
    assert.equal(jsonFields('{"date":"14/02/2025"}', { date: '2025-02-14' }).passed, false)
  })

  it('reports a reply with no JSON', () => {
    assert.deepEqual(jsonFields('The payer is Sarah.', target), { passed: false, extracted: 'no valid JSON' })
  })

  it('labels a target compactly, with ∅ for null', () => {
    assert.equal(fieldsLabel({ payer: null, date: '2025-03-02', amount: 45.99, currency: 'EUR' }), '∅ · 2025-03-02 · 45.99 · EUR')
  })
})
