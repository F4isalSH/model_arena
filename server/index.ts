import express from 'express'
import { env } from './env.ts'
import { errorHandler } from './errors.ts'
import { modelsRouter } from './routes/models.ts'
import { evalsRouter } from './routes/evals.ts'
import { chatRouter } from './routes/chat.ts'

const app = express()
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, openrouterKey: env.openrouterApiKey ? 'set' : 'missing' })
})
app.use('/api/models', modelsRouter)
app.use('/api/evals', evalsRouter)
app.use('/api/chat', chatRouter)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})
app.use(errorHandler)

// Bind to loopback only: the server spends your OpenRouter credit, so it must not be reachable from the network.
app.listen(env.port, '127.0.0.1', () => {
  console.log(`BFF listening on http://127.0.0.1:${env.port}`)
  if (!env.openrouterApiKey) console.warn('⚠ OPENROUTER_API_KEY is not set — OpenRouter calls will fail. See .env.example.')
})
