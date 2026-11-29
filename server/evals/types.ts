import type { ChatMessage, TestSet } from '../../shared/types.ts'

export type Sample = {
  id: string
  input: unknown
  target: unknown
}

export type Score = {
  passed: boolean
  extracted?: string // what the scorer pulled out of the output, for display
}

// One eval = a dataset + how to prompt + how to score.
// Method syntax on purpose: lets specs with narrower sample types live in one registry.
export type EvalSpec<S extends Sample = Sample> = {
  id: string
  name: string
  category: string
  description: string
  metric: string
  samples: S[]
  preview(sample: S): string // short label for the UI
  targetLabel?(sample: S): string // how to show the expected answer (default: String(target))
  prompt(sample: S): ChatMessage[]
  score(sample: S, output: string): Score
  params?: { temperature?: number; max_completion_tokens?: number }
  sets?: TestSet[] // named groups of cases; "full" (every case) is added automatically
}
