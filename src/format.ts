import type { ModelInfo } from '../shared/types.ts'

// Terminal-style ANSI-ish brights that stay readable on the dark green background.
const PALETTE = ['#3dff8f', '#4fd6ff', '#ffbd2e', '#ff6ac1', '#b48cff', '#ff8f5a', '#7dffd6', '#e6ff6e']

// Stable color per model id, so a model keeps its color everywhere.
export function modelColor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return PALETTE[Math.abs(h) % PALETTE.length]
}

// Short name without the "Provider: " prefix OpenRouter puts on most names.
export function shortName(m: ModelInfo | undefined, fallbackId: string): string {
  if (!m) return fallbackId
  const i = m.name.indexOf(': ')
  return i >= 0 ? m.name.slice(i + 2) : m.name
}

export function formatPrice(m: ModelInfo): string {
  const { promptPerMTok: p, completionPerMTok: c } = m.pricing
  if (p === 0 && c === 0) return 'free'
  if (p < 0 || c < 0) return 'variable price'
  const f = (n: number) => `$${n < 1 ? n.toFixed(2) : n.toFixed(n < 10 ? 2 : 0)}`
  return `${f(p)} / ${f(c)} per 1M tok`
}

export function formatContext(n: number): string {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M ctx` : `${Math.round(n / 1000)}k ctx`
}

export function formatCost(usd: number | null | undefined): string {
  if (usd == null) return '–'
  if (usd === 0) return '$0'
  if (usd >= 0.01) return `$${usd.toFixed(2)}`
  // Tiny per-call costs: keep 2 significant digits so they never round to $0.0000.
  if (usd < 1e-8) return '<$0.00000001'
  const decimals = Math.min(8, 1 - Math.floor(Math.log10(usd)))
  return `$${usd.toFixed(decimals)}`
}

export function matchesQuery(m: ModelInfo, q: string): boolean {
  const s = q.trim().toLowerCase()
  if (!s) return true
  return s.split(/\s+/).every((t) => m.id.toLowerCase().includes(t) || m.name.toLowerCase().includes(t))
}
