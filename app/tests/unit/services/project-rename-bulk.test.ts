/** 많은 기록에서 프로젝트의 이름을 바꾸고 되돌려, 표시 말고는 바뀐 것이 없는지 데이터베이스 전체를 견준다 */
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { openCore } from './helpers'

const N = 2000
const LINES = ['- [ ] 전화 #점검 @김 14:00 >2026-12-28', '- 메모 #4라인/점검, 확인', '`#점검` 코드', '- [x] 끝 #점검 ✅ 2026-12-20', '글 #점검표 #태그', '| 표 | #점검 |', '- [ ] 매주 #점검 (매주 월) >2026-12-28', '#점검\r']
/** 고친 시각과, 이름 바꾸기가 더하는 버전 기록, 본문에서 다시 만드는 색인(blocks)은 견주지 않는다 */
const SKIP = new Set(['updated_at', 'rev', 'hlc'])
const dump = (c: Core): Map<string, string> => new Map(c.db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '%fts%' AND name NOT LIKE 'sqlite_%'")
  .filter(({ name }) => !/snapshot|sync|log/.test(name) && name !== 'blocks')
  .map(({ name }) => [name, c.db.all<Record<string, unknown>>(`SELECT * FROM "${name}"`)
    .map((r) => JSON.stringify(Object.entries(r).filter(([k]) => !SKIP.has(k)))).sort().join('\n')]))

describe('많은 기록의 이름 바꾸기', () => {
  it('바꾸면 표시의 글자만 다르고, 되돌리면 모든 표가 처음과 같다', async () => {
    const c = await openCore()
    const line = c.projects.create({ name: '4라인' }).id
    const top = c.projects.create({ name: '점검' }).id
    c.projects.create({ name: '점검', parentId: line })
    // 씨앗을 고정해 늘 같은 자료를 만든다
    let seed = 7
    const next = (n: number): number => (seed = (seed * 48271) % 2147483647) % n
    c.db.tx(() => {
      for (let i = 0; i < N; i++) {
        const content = Array.from({ length: 3 + next(6) }, () => LINES[next(LINES.length)]!).join('\n')
        c.entries.create({ title: `기록 ${i}`, content, entryDate: '2026-12-21', projectId: next(2) ? top : null })
      }
    })
    const open = c.tasks.undated()
    c.tasks.reorder([...open].reverse().slice(0, 50))
    const before = dump(c)
    const undo = c.renaming.update(top, { name: '일일 점검' }).marks!.undo!
    const renamed = dump(c)
    expect(renamed.get('entries')).not.toBe(before.get('entries'))
    for (const [name, rows] of renamed)
      expect(rows.replaceAll('#일일_점검', '#점검').replaceAll('일일 점검', '점검').split('\n').sort(), name).toEqual(before.get(name)!.split('\n').sort())
    expect(c.renaming.undo(undo)).toEqual({ left: 0 })
    for (const [name, rows] of dump(c)) expect(rows === before.get(name), name).toBe(true)
  }, 60_000)
})
