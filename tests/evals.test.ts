import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { EVALS, testSets } from '../server/evals/registry.ts'

// Guards the datasets themselves: a typo here silently corrupts every score.
describe('eval datasets', () => {
  for (const spec of EVALS) {
    describe(spec.id, () => {
      it('has unique case ids', () => {
        const ids = spec.samples.map((s) => s.id)
        assert.equal(new Set(ids).size, ids.length)
      })

      it('builds a prompt and a preview for every case', () => {
        for (const s of spec.samples) {
          assert.ok(spec.prompt(s).length > 0, s.id)
          assert.ok(spec.preview(s).trim(), s.id)
        }
      })

      it('scores its own target as correct (the scorer and data agree)', () => {
        for (const s of spec.samples) {
          const perfect = spec.id === 'basic-math' ? `Answer: ${s.target}` : JSON.stringify(s.target)
          assert.equal(spec.score(s, perfect).passed, true, s.id)
        }
      })

      it('has valid test sets ending in "full"', () => {
        const sets = testSets(spec)
        assert.equal(sets.at(-1)?.id, 'full')
        assert.equal(sets.at(-1)?.sampleIds.length, spec.samples.length)
        assert.equal(new Set(sets.map((s) => s.id)).size, sets.length, 'set ids are unique')
        for (const set of sets) assert.ok(set.sampleIds.length > 0, set.id)
      })
    })
  }

  it('rejects a set that names a missing case', () => {
    const [spec] = EVALS
    assert.throws(() => testSets({ ...spec, sets: [{ id: 'x', name: 'x', description: '', sampleIds: ['nope'] }] }), /unknown cases: nope/)
  })

  it('extraction targets have the 4 fields with valid values', () => {
    const extraction = EVALS.find((e) => e.id === 'extraction')!
    for (const s of extraction.samples) {
      const t = s.target as Record<string, unknown>
      assert.deepEqual(Object.keys(t), ['payer', 'date', 'amount', 'currency'], s.id)
      if (t.date !== null) assert.match(String(t.date), /^\d{4}-\d{2}-\d{2}$/, s.id)
      if (t.date !== null) assert.ok(!Number.isNaN(Date.parse(String(t.date))), `${s.id} real date`)
      if (t.currency !== null) assert.match(String(t.currency), /^[A-Z]{3}$/, s.id)
      if (t.amount !== null) assert.equal(typeof t.amount, 'number', s.id)
    }
  })
})
