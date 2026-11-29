import type { Score } from '../types.ts'

export type Fields = Record<string, string | number | null>

// Pulls the JSON object out of a reply (tolerates ```json fences and text around it).
export function parseJsonObject(output: string): Record<string, unknown> | undefined {
  const start = output.indexOf('{')
  const end = output.lastIndexOf('}')
  if (start === -1 || end <= start) return undefined
  try {
    const value = JSON.parse(output.slice(start, end + 1))
    return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined
  } catch {
    return undefined
  }
}

// Forgiving text compare: case, extra spaces, hyphens vs spaces, curly quotes, Arabic diacritics/tatweel.
const normText = (s: string) =>
  s
    .normalize('NFC')
    .replace(/[\u064B-\u0652\u0640]/g, '') // Arabic diacritics + tatweel
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

function sameValue(expected: string | number | null, actual: unknown): boolean {
  if (expected === null) return actual === null || actual === undefined || actual === ''
  if (typeof expected === 'number') {
    const n = typeof actual === 'number' ? actual : typeof actual === 'string' ? Number(actual.replace(/,/g, '')) : NaN
    return Number.isFinite(n) && Math.abs(n - expected) < 1e-6
  }
  return typeof actual === 'string' && normText(actual) === normText(expected)
}

// Passes only if every expected field matches. `extracted` lists the fields the model got wrong.
export function jsonFields(output: string, target: Fields): Score {
  const obj = parseJsonObject(output)
  if (!obj) return { passed: false, extracted: 'no valid JSON' }
  const wrong = Object.entries(target)
    .filter(([key, expected]) => !sameValue(expected, obj[key]))
    .map(([key]) => `${key}=${JSON.stringify(obj[key] ?? null)}`)
  return { passed: wrong.length === 0, extracted: wrong.length ? `wrong: ${wrong.join(', ')}` : 'all fields match' }
}

export const fieldsLabel = (f: Fields) => Object.values(f).map((v) => (v === null ? '∅' : String(v))).join(' · ')
