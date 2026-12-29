import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { holds, type Pack } from '../../../build/texts/packs'
import { scanAll } from '../../../build/texts/scan'

const SRC = resolve('src')
const IMPORT = /(?:import|export)\s+(?!type\b)(?:[^'"();]*?\sfrom\s+)?['"](\.{1,2}\/[^'"?]+)[^'"]*['"]|import\(\s*['"](\.{1,2}\/[^'"?]+)[^'"]*['"]\s*\)|new URL\(\s*['"](\.{1,2}\/[^'"?]+\.ts)['"]/g
const find = (from: string, to: string): string | undefined => {
  const at = resolve(dirname(from), to)
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((x) => at + x).find((x) => /\.tsx?$/.test(x) && existsSync(x))
}
/** 처음 파일에서 불러오는 코드를 따라간 것. stop에 걸리는 파일로는 들어가지 않는다 */
function reach(entry: string, stop: (file: string) => boolean = () => false): string[] {
  const seen = new Set<string>()
  const todo = [resolve(entry)]
  while (todo.length) {
    const f = todo.pop()!
    const name = relative(SRC, f).replaceAll('\\', '/')
    if (seen.has(name) || stop(name)) continue
    seen.add(name)
    for (const m of readFileSync(f, 'utf8').matchAll(IMPORT)) {
      const next = find(f, (m[1] ?? m[2] ?? m[3])!)
      if (next) todo.push(next)
    }
  }
  return [...seen]
}
const scans = new Map(scanAll('src').map((s) => [s.file, s]))
/** 도구 창은 명령의 이름을 보이지 않고, 누른 글쇠가 앱의 명령인지만 본다 */
const NAMELESS = ['shared/commands.ts']
/** 창이 쓰는데 그 창의 묶음에 들지 않은 글 */
const missing = (pack: Pack, files: string[], more: Pack[] = []): string[] =>
  files.filter((f) => scans.get(f)?.used.length && !holds(pack, f) && !more.some((p) => holds(p, f)))

const TOOLS = 'renderer/src/features/tools'
const isTool = (f: string): boolean => new RegExp(`^${TOOLS}/(capture|record|paint|video)/|^${TOOLS}/steps/windows/`).test(f)

describe('창마다 읽는 글 묶음', () => {
  it('앱 창이 그리는 화면의 글이 모두 있다', () => {
    const files = reach('src/renderer/src/main.tsx', isTool)
    expect(files.length).toBeGreaterThan(200)
    expect(missing('app', files, ['help'])).toEqual([])
  })
  it('앱 창에서 도구의 코드를 읽는 곳은 그 도구의 글도 읽는다', () => {
    const text = (f: string): string => readFileSync(join(SRC, f), 'utf8')
    const from = reach('src/renderer/src/main.tsx', isTool).filter((f) => [...text(f).matchAll(IMPORT)].some((m) => { const x = find(join(SRC, f), (m[1] ?? m[2] ?? m[3])!); return x && isTool(relative(SRC, x).replaceAll('\\', '/')) }))
    expect(from.length).toBeGreaterThan(0)
    expect(from.filter((f) => !text(f).includes('loadTexts('))).toEqual([])
  })
  it.each(['capture', 'record', 'steps', 'paint', 'video'] as const)('%s 창의 글이 모두 있다', (id) => {
    const dir = join(SRC, TOOLS, id, 'windows')
    const windows = readdirSync(dir).filter((f) => /\.tsx?$/.test(f))
    expect(windows.length).toBeGreaterThan(0)
    for (const w of windows) expect(missing(id, reach(join(dir, w))).filter((f) => !NAMELESS.includes(f))).toEqual([])
  })
  it('Chromium이 그리는 날짜와 시각 칸에는 언어를 적는다', () => {
    const files = readdirSync('src/renderer/src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))
    const fields = files.flatMap((f) => readFileSync(join('src/renderer/src', f), 'utf8').match(/<\w+[^>]*type="(?:date|time|month|week|datetime-local)"[^>]*/g) ?? [])
    expect(fields.length).toBeGreaterThan(1)
    expect(fields.filter((x) => !x.includes('lang={lang()}'))).toEqual([])
  })
  it('작업자를 만드는 곳은 글을 건네고, 작업자는 맨 앞에서 받는다', () => {
    const files = readdirSync('src/renderer/src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join('src/renderer/src', f))
    const starts = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/new Worker\(new URL\('([^']+)'|from '([^']+)\?worker'/g)].map((m) => ({ f, to: find(resolve(f), (m[1] ?? m[2])!)! })))
    expect(starts.length).toBeGreaterThan(3)
    for (const { f, to } of starts) {
      expect(readFileSync(f, 'utf8'), f).toContain('shareTexts(')
      expect(/^import .*$/m.exec(readFileSync(to, 'utf8'))![0], to).toContain('worker-texts')
    }
  })
  it('주 프로세스와 일꾼의 글이 모두 있다', () => {
    expect(missing('main', [...reach('src/main/index.ts'), ...reach('src/main/services/worker.ts')])).toEqual([])
  })
})
