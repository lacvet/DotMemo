// 큰 문서를 섞은 첨부 1천 개의 첫 색인: 걸린 시간, CPU, 메모리, 색인 크기를 적는다. SNOTION_PERF=1일 때만
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { counts } from '../../../src/main/repos/file-index'
import { fileText } from '../../../src/main/services/file-search/batch'
import { openCore, tempDir } from '../services/helpers'
import { docx, pdf, pptx, row, textCell, xlsx } from '../services/office-docs'

const WORDS = '견적 납기 발주 검수 단가 수량 협력사 품목 도면 설비 점검 일정 담당 회의 결정 보고 승인 요청 변경 반영 확인 자료 첨부 계획 예산 정산 재고 출하'.split(' ')
let seed = 7
const next = (n: number): number => (seed = (seed * 48271) % 2147483647) % n
const words = (n: number): string => Array.from({ length: n }, () => `${WORDS[next(WORDS.length)]!}${next(500)}`).join(' ')
const sheet = (rows: number): string => Array.from({ length: rows }, (_, i) => row(i + 1, textCell(`A${i + 1}`, words(3)), textCell(`B${i + 1}`, String(next(100_000))), textCell(`C${i + 1}`, words(5)))).join('')

test.skipIf(!process.env['SNOTION_PERF'])('첨부 1천 개의 첫 색인', async () => {
  const dir = tempDir()
  const lines = (pages: number): string[][] => Array.from({ length: pages }, (_, p) => Array.from({ length: 30 }, (_, l) => `page ${p} line ${l} budget plan review ${next(10_000)}`))
  const kinds: [count: number, name: string, make: () => string | Promise<string>][] = [
    [340, 'xlsx', () => xlsx(dir, [{ name: '단가표', rows: sheet(200) }, { name: '원가', rows: sheet(50) }])],
    [10, 'xlsx', () => xlsx(dir, [{ name: '전체', rows: sheet(20_000) }], {}, 'big.xlsx')],
    [245, 'pdf', () => pdf(dir, { pages: lines(10) })],
    [5, 'pdf', () => pdf(dir, { pages: lines(300) }, 'big.pdf')],
    [200, 'docx', () => docx(dir, Array.from({ length: 120 }, () => `<w:p><w:r><w:t>${words(12)}</w:t></w:r></w:p>`).join(''))],
    [100, 'pptx', () => pptx(dir, Array.from({ length: 15 }, () => ({ text: [words(10), words(20)], memo: words(30) })), Array.from({ length: 15 }, (_, i) => i + 1))],
    [100, 'txt', () => { const path = join(dir, 'memo.txt'); writeFileSync(path, words(2000)); return path }]
  ]
  const core = await openCore()
  let bytes = 0
  let n = 0
  for (const [count, kind, make] of kinds) {
    const data = readFileSync(await make())
    for (let i = 0; i < count; i++, n++) {
      const entry = core.entries.create({ title: `기록 ${n}`, content: '', entryDate: '2026-12-20' }).id
      core.attachments.addBytes(entry, data, `${n}.${kind}`, 'application/octet-stream')
      bytes += data.length
    }
  }
  expect(n).toBe(1000)
  const cpu = process.cpuUsage()
  const from = performance.now()
  await fileText({ dataDir: core.paths.dataDir, indexDir: core.paths.searchText, stray: null, mode: 'docs', limitMs: 60_000, rest: 0 }, () => {})
  const wall = performance.now() - from
  const used = process.cpuUsage(cpu)
  const index = readdirSync(core.paths.searchText).reduce((sum, f) => sum + statSync(join(core.paths.searchText, f)).size, 0)
  // 다 읽었는지도 본다. 읽지 못한 것이 있으면 시간이 짧게 나와도 뜻이 없다
  const done = counts(core.db, core.paths.searchText)
  expect(done.docs).toEqual({ total: 1000, left: 0 })
  const why = done.skipped.reduce<Record<string, number>>((m, f) => ({ ...m, [f.why]: (m[f.why] ?? 0) + 1 }), {})
  const mb = (v: number): string => `${(v / 1024 / 1024).toFixed(1)}MB`
  console.log({ wall: `${(wall / 1000).toFixed(1)}s`, cpu: `${((used.user + used.system) / 1e6).toFixed(1)}s`, peakRss: mb(process.resourceUsage().maxRSS * 1024), files: mb(bytes), index: mb(index), why })
}, 1_800_000)
