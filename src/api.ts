// Typed fetch wrapper for the BFF. Non-2xx responses throw with the server's { error } message.
import type { ChatMessage, ChatResponse, EvalSummary, ModelInfo, RunResult } from '../shared/types.ts'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new Error('Could not reach the server. Is the BFF running (npm run dev)?')
  }
  const body = (await res.json().catch(() => null)) as ({ error?: string } & T) | null
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status} ${res.statusText})`)
  return body as T
}

export const api = {
  health: () => request<{ ok: boolean; openrouterKey: 'set' | 'missing' }>('/health'),
  models: () => request<ModelInfo[]>('/models'),
  evals: () => request<EvalSummary[]>('/evals'),
  runEval: (evalId: string, modelId: string, setId: string) =>
    request<RunResult>(`/evals/${encodeURIComponent(evalId)}/run`, {
      method: 'POST',
      body: JSON.stringify({ modelId, setId }),
    }),
  chat: (model: string, messages: ChatMessage[]) =>
    request<ChatResponse>('/chat', { method: 'POST', body: JSON.stringify({ model, messages }) }),
}
