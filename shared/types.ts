// Types shared between the BFF (server/) and the frontend (src/).

export type ApiError = { error: string }

export type ModelInfo = {
  id: string // OpenRouter id, e.g. "openai/gpt-4o-mini"
  name: string
  provider: string // derived from the id prefix, e.g. "openai"
  contextLength: number
  pricing: {
    promptPerMTok: number // USD per 1M input tokens
    completionPerMTok: number // USD per 1M output tokens
  }
}

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type ChatResponse = {
  content: string
  latencyMs: number
  costUsd: number | null
  promptTokens: number
  completionTokens: number
}

// --- Evals --------------------------------------------------------------------

// A fixed, named group of test cases. Runs are only compared within the same set,
// so a leaderboard always means "these exact cases".
export type TestSet = {
  id: string
  name: string
  description: string
  sampleIds: string[]
}

export type EvalSummary = {
  id: string
  name: string
  category: string
  description: string
  metric: string
  sampleCount: number
  samples: { id: string; preview: string }[] // every test case, in order
  sets: TestSet[] // always ends with "full" (every case)
}

export type SampleResult = {
  sampleId: string
  preview: string
  target: string
  passed: boolean
  extracted?: string
  output?: string
  latencyMs?: number
  costUsd?: number | null
  promptTokens?: number
  completionTokens?: number
  error?: string // the API call failed; excluded from accuracy
}

export type RunResult = {
  evalId: string
  modelId: string
  total: number
  passed: number
  errors: number
  score: number // passed / (total − errors): API errors aren't counted
  avgLatencyMs: number | null
  costUsd: number | null // null if OpenRouter reported no cost
  promptTokens: number // summed over successful calls
  completionTokens: number // summed over successful calls (includes reasoning tokens)
  results: SampleResult[]
}
