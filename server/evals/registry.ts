import { basicMath } from './suites/basicMath.ts'
import { extraction } from './suites/extraction.ts'
import type { TestSet } from '../../shared/types.ts'
import type { EvalSpec } from './types.ts'

// Add new evals here.
export const EVALS: EvalSpec[] = [basicMath, extraction]

export function getEval(id: string): EvalSpec | undefined {
  return EVALS.find((e) => e.id === id)
}

// The eval's own sets plus "full". Throws at startup if a set names a case that doesn't exist.
export function testSets(spec: EvalSpec): TestSet[] {
  const ids = new Set(spec.samples.map((s) => s.id))
  for (const set of spec.sets ?? []) {
    const missing = set.sampleIds.filter((id) => !ids.has(id))
    if (missing.length) throw new Error(`${spec.id}: set "${set.id}" has unknown cases: ${missing.join(', ')}`)
  }
  const full: TestSet = { id: 'full', name: 'Full', description: 'Every test case in this eval.', sampleIds: [...ids] }
  return [...(spec.sets ?? []), full]
}

for (const spec of EVALS) testSets(spec) // validate on boot
