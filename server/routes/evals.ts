import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../errors.ts'
import { EVALS, getEval, testSets } from '../evals/registry.ts'
import { runEval } from '../evals/runner.ts'
import type { EvalSummary } from '../../shared/types.ts'

export const evalsRouter = Router()

evalsRouter.get('/', (_req, res) => {
  const list: EvalSummary[] = EVALS.map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category,
    description: e.description,
    metric: e.metric,
    sampleCount: e.samples.length,
    samples: e.samples.map((s) => ({ id: s.id, preview: e.preview(s) })),
    sets: testSets(e),
  }))
  res.json(list)
})

const RunBody = z.object({
  modelId: z.string().min(1),
  setId: z.string().min(1).default('full'),
})

evalsRouter.post('/:id/run', async (req, res) => {
  const spec = getEval(req.params.id)
  if (!spec) throw new HttpError(404, `Unknown eval: ${req.params.id}`)

  const body = RunBody.safeParse(req.body)
  if (!body.success) {
    const issue = body.error.issues[0]
    throw new HttpError(400, `${issue.path.join('.') || 'body'}: ${issue.message}`)
  }

  const set = testSets(spec).find((s) => s.id === body.data.setId)
  if (!set) throw new HttpError(400, `Unknown test set "${body.data.setId}" for ${spec.id}`)
  const samples = spec.samples.filter((s) => set.sampleIds.includes(s.id))

  const result = await runEval(spec, body.data.modelId, samples)

  // Every sample failed → treat the whole run as failed (bad model id, no credits…).
  if (result.total > 0 && result.errors === result.total) {
    throw new HttpError(502, result.results[0].error ?? 'All samples failed')
  }
  res.json(result)
})
