import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dir = resolve(import.meta.dirname, '../../../../Docs/rewrite/fixtures')
export const FIXTURES: [string, string][] = readdirSync(dir)
  .filter((f) => f.endsWith('.md'))
  .sort()
  .map((f) => [f.replace('.md', ''), readFileSync(join(dir, f), 'utf8')])
export const fixture = (id: string): string => FIXTURES.find(([n]) => n.startsWith(id))![1]
