import type { Score } from '../types.ts'

const NUMBER = /-?\$?\d[\d,]*(?:\.\d+)?|-?\$?\.\d+/g

function toNumber(raw: string): number {
  return Number(raw.replace(/[$,]/g, ''))
}

// Prefers the last "Answer: <number>" line; falls back to the last number in the output.
export function extractFinalNumber(output: string): string | undefined {
  const answerLines = [...output.matchAll(/answer\s*[:=]?\s*\**\s*(-?\$?[\d,]*\.?\d+)/gi)]
  if (answerLines.length) return answerLines.at(-1)![1]
  return output.match(NUMBER)?.at(-1)
}

export function numericFinal(output: string, target: number): Score {
  const extracted = extractFinalNumber(output)
  if (extracted === undefined) return { passed: false }
  const value = toNumber(extracted)
  return { passed: Number.isFinite(value) && Math.abs(value - target) < 1e-6, extracted: String(value) }
}
