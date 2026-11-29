import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../errors.ts'
import { chat } from '../openrouter.ts'
import type { ChatResponse } from '../../shared/types.ts'

export const chatRouter = Router()

const ChatBody = z.object({
  model: z.string().min(1),
  messages: z
    .array(z.object({ role: z.enum(['system', 'user', 'assistant']), content: z.string() }))
    .min(1),
})

chatRouter.post('/', async (req, res) => {
  const body = ChatBody.safeParse(req.body)
  if (!body.success) {
    const issue = body.error.issues[0]
    throw new HttpError(400, `${issue.path.join('.') || 'body'}: ${issue.message}`)
  }
  const result = await chat(body.data)
  const response: ChatResponse = {
    content: result.content,
    latencyMs: result.latencyMs,
    costUsd: result.costUsd,
    promptTokens: result.promptTokens,
    completionTokens: result.completionTokens,
  }
  res.json(response)
})
