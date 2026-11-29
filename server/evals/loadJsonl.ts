import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Reads server/evals/data/<file> — one JSON object per line.
export function loadJsonl<T>(file: string): T[] {
  const path = fileURLToPath(new URL(`./data/${file}`, import.meta.url))
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line, i) => {
      try {
        return JSON.parse(line) as T
      } catch {
        throw new Error(`${file}: invalid JSON on line ${i + 1}`)
      }
    })
}
