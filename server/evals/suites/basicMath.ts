import { loadJsonl } from '../loadJsonl.ts'
import { numericFinal } from '../scorers/numericFinal.ts'
import type { EvalSpec } from '../types.ts'

type MathSample = { id: string; input: { question: string }; target: number }

export const basicMath: EvalSpec<MathSample> = {
  id: 'basic-math',
  name: 'Basic Math',
  category: 'Reasoning',
  description: 'Short multi-step word problems with a single numeric answer.',
  metric: 'Accuracy',
  samples: loadJsonl<MathSample>('basic-math.jsonl'),
  preview: (s) => s.input.question,
  prompt: (s) => [
    {
      role: 'user',
      content: `${s.input.question}\n\nSolve it step by step, then finish with a final line of the form "Answer: <number>".`,
    },
  ],
  score: (s, output) => numericFinal(output, s.target),
  params: { temperature: 0, max_completion_tokens: 1024 },
  sets: [
    {
      id: 'quick',
      name: 'Quick check',
      description: 'The first 5 problems — a cheap smoke test.',
      sampleIds: ['m01', 'm02', 'm03', 'm04', 'm05'],
    },
  ],
}
