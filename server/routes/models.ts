import { Router } from 'express'
import { listModels } from '../openrouter.ts'

export const modelsRouter = Router()

modelsRouter.get('/', async (_req, res) => {
  res.json(await listModels())
})
