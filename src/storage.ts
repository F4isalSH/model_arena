// Run history in localStorage (this browser only). Survives reloads; never sent anywhere.
import type { EvalRun } from './types'

const KEY = 'arena.runs.v1'
const MAX_RUNS = 100

export function loadRuns(): EvalRun[] {
  try {
    const runs = JSON.parse(localStorage.getItem(KEY) ?? '[]') as EvalRun[]
    if (!Array.isArray(runs)) return []
    // A run that was still in flight when the page closed will never finish.
    return runs.map((r) => ({
      ...r,
      byModel: Object.fromEntries(
        Object.entries(r.byModel).map(([id, s]) => [
          id,
          s.status === 'loading' ? { status: 'error', error: 'Interrupted: the page was closed or reloaded mid-run' } : s,
        ]),
      ),
    }))
  } catch {
    return []
  }
}

export function saveRuns(runs: EvalRun[]): void {
  let keep = runs.slice(0, MAX_RUNS) // newest first
  // If storage is full, drop the oldest runs until it fits.
  while (keep.length) {
    try {
      localStorage.setItem(KEY, JSON.stringify(keep))
      return
    } catch {
      keep = keep.slice(0, -1)
    }
  }
  try {
    localStorage.removeItem(KEY)
  } catch {
    // storage unavailable — history just won't persist
  }
}
