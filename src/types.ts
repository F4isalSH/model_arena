import type { RunResult } from '../shared/types.ts'

export type Role = 'user' | 'assistant'

export type Message = {
  id: string
  role: Role
  content: string
  modelId?: string
  status?: 'pending' | 'error' // assistant only; undefined = done
  latencyMs?: number
  costUsd?: number | null
}

export type Conversation = {
  id: string
  title: string
  messages: Message[]
}

export type View = 'chat' | 'arena' | 'models'

export type ModelRun =
  | { status: 'loading' }
  | { status: 'done'; result: RunResult }
  | { status: 'error'; error: string }

export type EvalRun = {
  id: string
  evalId: string
  modelIds: string[]
  setId?: string // the test set that was run
  sampleLimit?: number // older runs only: "first N cases" before named sets existed
  startedAt: number
  byModel: Record<string, ModelRun>
}
