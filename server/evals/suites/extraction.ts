import { loadJsonl } from '../loadJsonl.ts'
import { fieldsLabel, jsonFields, type Fields } from '../scorers/jsonFields.ts'
import type { EvalSpec } from '../types.ts'

type ExtractionSample = { id: string; input: { text: string }; target: Fields }

// Fixed "today" so relative dates ("yesterday", "this coming Friday") have one right answer.
const TODAY = 'Monday, 2025-03-10'

const INSTRUCTIONS = `Extract the payment details from the message below. Today is ${TODAY}.

Reply with only a JSON object with exactly these keys:
- "payer": the full name of the person who pays, paid, or is billed, written as in the message (null if not mentioned)
- "date": the payment or due date as YYYY-MM-DD in the Gregorian calendar (null if not mentioned)
- "amount": the final amount actually paid or owed, as a plain number (null if not mentioned)
- "currency": the ISO 4217 code, e.g. USD, EUR, SAR (null if not mentioned)

Message:
`

export const extraction: EvalSpec<ExtractionSample> = {
  id: 'extraction',
  name: 'Payment Extraction',
  category: 'Extraction',
  description: 'Pull payer, date, amount and currency out of short English and Arabic messages as JSON.',
  metric: 'Exact match',
  samples: loadJsonl<ExtractionSample>('extraction.jsonl'),
  preview: (s) => s.input.text,
  targetLabel: (s) => fieldsLabel(s.target),
  prompt: (s) => [{ role: 'user', content: INSTRUCTIONS + s.input.text }],
  score: (s, output) => jsonFields(output, s.target),
  params: { temperature: 0, max_completion_tokens: 1024 },
  sets: [
    {
      id: 'quick',
      name: 'Quick check',
      description: 'The first 5 messages: 3 English, 2 Arabic, one with no date.',
      sampleIds: ['x01', 'x02', 'x03', 'x04', 'x05'],
    },
    {
      id: 'arabic',
      name: 'Arabic only',
      description: 'The 6 Arabic messages: Arabic-Indic digits, an amount in words, "12.5 thousand".',
      sampleIds: ['x02', 'x04', 'x07', 'x10', 'x13', 'x16'],
    },
    {
      id: 'hard',
      name: 'Hard cases',
      description:
        'The 10 tricky ones: missing fields, a refund, relative dates, a UK date, amounts in words, two names.',
      sampleIds: ['x05', 'x09', 'x12', 'x13', 'x15', 'x16', 'x17', 'x18', 'x19', 'x20'],
    },
  ],
}
