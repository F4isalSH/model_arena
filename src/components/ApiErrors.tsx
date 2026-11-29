// Flags test cases that never got an answer (timeout, rate limit, provider down…).
// They are left out of accuracy, so this label is the only place they show up.
export function ApiErrors({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <div className="api-errors" title="These test cases got no answer from the API (timeout, rate limit, provider error), so they are not counted in accuracy.">
      ⚠ {n} API error{n === 1 ? '' : 's'} · not counted
    </div>
  )
}
