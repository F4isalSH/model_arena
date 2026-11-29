import type { EvalSummary } from '../../shared/types.ts'

// Collapsible list of the exact test cases in a set, so you know what was (or will be) asked.
export function CaseList({ evalDef, sampleIds }: { evalDef: EvalSummary | undefined; sampleIds: string[] }) {
  const preview = (id: string) => evalDef?.samples.find((s) => s.id === id)?.preview ?? ''
  return (
    <details className="case-list">
      <summary>
        Show the {sampleIds.length} test case{sampleIds.length === 1 ? '' : 's'}
      </summary>
      <ol>
        {sampleIds.map((id) => (
          <li key={id}>
            <span className="case-id">{id}</span>
            <span className="case-text" dir="auto">
              {preview(id)}
            </span>
          </li>
        ))}
      </ol>
    </details>
  )
}
