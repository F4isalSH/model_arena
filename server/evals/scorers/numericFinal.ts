import type { Score } from '../types.ts'

// A line that starts with "Answer: <number>", as the prompt asks. Tolerates markdown bold
// ("**Answer:** 43") and "Final answer:", but nothing looser: no guessing from stray numbers.
const ANSWER_LINE = /^[ \t>*_]*(?:final\s+)?answer[*_]*\s*[:=][ \t*_]*(-?\$?(?:\d[\d,]*(?:\.\d+)?|\.\d+))/gim

// The number on the last "Answer:" line (so a model that corrects itself is read correctly).
export function extractFinalNumber(output: string): string | undefined {
  return [...output.matchAll(ANSWER_LINE)].at(-1)?.[1]
}

// Strict: a reply without an "Answer:" line fails, even if the right number appears somewhere in it.
export function numericFinal(output: string, target: number): Score {
  const extracted = extractFinalNumber(output)
  if (extracted === undefined) return { passed: false, extracted: 'no "Answer:" line' }
  const value = Number(extracted.replace(/[$,]/g, ''))
  return { passed: Number.isFinite(value) && Math.abs(value - target) < 1e-6, extracted: String(value) }
}
