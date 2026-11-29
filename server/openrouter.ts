import { env } from './env.ts'
import { HttpError } from './errors.ts'
import type { ChatMessage, ModelInfo } from '../shared/types.ts'

const BASE_URL = 'https://openrouter.ai/api/v1'
const TIMEOUT_MS = 120_000

function headers(): Record<string, string> {
  if (!env.openrouterApiKey) throw new HttpError(500, 'OPENROUTER_API_KEY is not set on the server')
  return {
    Authorization: `Bearer ${env.openrouterApiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': env.appUrl,
    'X-Title': 'Model Arena',
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: headers(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (err) {
    if (err instanceof HttpError) throw err
    const timedOut = err instanceof Error && err.name === 'TimeoutError'
    throw new HttpError(502, timedOut ? 'OpenRouter request timed out' : 'Could not reach OpenRouter')
  }

  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
  if (!res.ok) {
    throw new HttpError(res.status === 401 ? 500 : 502, `OpenRouter: ${body?.error?.message ?? res.statusText}`)
  }
  return body as T
}

// --- Models -----------------------------------------------------------------

type RawModel = {
  id: string
  name: string
  context_length: number
  pricing: { prompt: string; completion: string } // USD per token, as strings
}

export async function listModels(): Promise<ModelInfo[]> {
  const { data } = await request<{ data: RawModel[] }>('/models')
  return data.map((m) => ({
    id: m.id,
    name: m.name,
    provider: m.id.split('/')[0],
    contextLength: m.context_length,
    pricing: {
      promptPerMTok: Number(m.pricing.prompt) * 1_000_000,
      completionPerMTok: Number(m.pricing.completion) * 1_000_000,
    },
  }))
}

// --- Chat completions (non-streaming) ---------------------------------------

export type ChatParams = {
  model: string
  messages: ChatMessage[]
  temperature?: number
  max_completion_tokens?: number // OpenRouter deprecated max_tokens in favor of this
}

export type ChatResult = {
  content: string
  promptTokens: number
  completionTokens: number
  costUsd: number | null // OpenRouter always includes usage.cost (USD); null only if a response omits it
  latencyMs: number
}

type RawCompletion = {
  choices: { message: { content: string | null } }[]
  usage?: { prompt_tokens: number; completion_tokens: number; cost?: number }
}

export async function chat(params: ChatParams): Promise<ChatResult> {
  const started = performance.now()
  const body = await request<RawCompletion>('/chat/completions', {
    method: 'POST',
    body: JSON.stringify({ ...params, stream: false }),
  })
  return {
    content: body.choices[0]?.message.content ?? '',
    promptTokens: body.usage?.prompt_tokens ?? 0,
    completionTokens: body.usage?.completion_tokens ?? 0,
    costUsd: body.usage?.cost ?? null,
    latencyMs: Math.round(performance.now() - started),
  }
}
