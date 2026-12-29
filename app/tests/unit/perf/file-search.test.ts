// 조각 7,000개(2,800만 자)에서 첨부 찾기가 드문 말, 흔한 말, 낱말 세 개 모두 50ms 안인지 본다
import { beforeAll, expect, test } from 'vitest'
import { findFiles, type Look } from '../../../src/main/repos/file-find'
import { Store } from '../../../src/main/services/file-search/store'
import type { Sqlite } from '../../../src/main/db/sqlite'
import { openCore } from '../services/helpers'

const FILES = 350
const PARTS = 20
const WORDS = '견적 납기 발주 검수 단가 수량 협력사 품목 도면 설비 점검 일정 담당 회의 결정 보고 승인 요청 변경 반영 확인 자료 첨부 계획 예산 정산 재고 출하 입고 불량 원인 대책 조치 결과 평가 기준 양식 공정 작업 안전'.split(' ')

let data: Sqlite
let indexDir: string
/** 씨앗이 고정된 난수. 같은 글이 만들어진다 */
let seed = 7
const next = (n: number): number => (seed = (seed * 48271) % 2147483647) % n

beforeAll(async () => {
  const core = await openCore()
  data = core.db
  indexDir = core.paths.searchText
  const store = Store.open(indexDir)
  data.tx(() => {
    for (let i = 0; i < FILES; i++) {
      data.run('INSERT INTO entries (id, title, content, entry_date) VALUES (?,?,?,?)', [`e${i}`, `기록 ${i}`, '', `2026-${String((i % 12) + 1).padStart(2, '0')}-10`])
      data.run('INSERT INTO attachments (id, entry_id, file_name, file_path, mime_type, file_size, created_at) VALUES (?,?,?,?,?,?,?)',
        [`a${i}`, `e${i}`, `${i}.pdf`, `e${i}/${i}.pdf`, 'application/pdf', 1, '2026-12-26T00:00:00.000Z'])
    }
  })
  for (let i = 0; i < FILES; i++) {
    const file = store.add({ ref: `e${i}/${i}.pdf`, size: 1, mtime: 1, kind: 'pdf', born: '2026-12-26T00:00:00.000Z' }, 1)
    store.link(`a${i}`, file)
    const parts = Array.from({ length: PARTS }, (_, no) => {
      const words = Array.from({ length: 900 }, () => WORDS[next(WORDS.length)]!)
      if (i % 100 === 0 && no === 3) words[50] = '특수합금'
      return { place: 'page' as const, no: no + 1, text: words.join(' ').slice(0, 4000) }
    })
    store.write(file, { state: 'ok', parts, cut: false, chars: PARTS * 4000, tries: 0, ver: 1 }, Date.now())
  }
  store.close()
}, 300_000)

const look: Look = () => ({ url: null, size: 1, mtime: 1 })
const best = (f: () => unknown): number => Math.min(...Array.from({ length: 5 }, () => { const t = performance.now(); f(); return performance.now() - t }))

test('드문 말, 흔한 말, 낱말 세 개', () => {
  const run = (text: string) => findFiles(data, indexDir, { text }, look)
  expect(run('특수합금').total).toBe(4)
  expect(run('견적').hits).toHaveLength(50)
  expect(run('견적 납기 특수합금').total).toBe(4)
  const ms = { rare: best(() => run('특수합금')), common: best(() => run('견적')), three: best(() => run('견적 납기 발주')) }
  console.log(Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, `${v.toFixed(1)}ms`])))
  for (const [name, value] of Object.entries(ms)) expect(value, name).toBeLessThan(50)
})
