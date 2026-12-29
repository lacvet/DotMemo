/** 긴 목록은 태그와 첨부를 한 번에 읽는다. 짧은 목록과 결과가 같아야 한다 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Core } from '../../src/main/core'
import { DataPaths } from '../../src/main/db/paths'
import { MANY } from '../../src/main/repos/tags'
import type { EntrySummary } from '../../src/shared/types'

const N = MANY + 250
let dir: string
let c: Core
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-long-'))
  c = await Core.open(new DataPaths('', dir), { userName: 'tester' })
  const p = c.projects.create({ name: '업무' }).id
  // 이름 차례와 만든 차례가 다르다
  const tags = ['하', '가/나', '가', 'Z', 'a', '10', '9'].map((t) => c.tags.getOrCreate(t))
  c.db.tx(() => {
    for (let i = 0; i < N; i++) {
      const id = `n${String(i).padStart(5, '0')}`
      c.db.run(`INSERT INTO entries (id, title, content, entry_date, project_id, icon, status, priority, is_pinned, is_favorite, is_archived, word_goal, sort_order, start_time, end_time, deleted_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [id, `기록 ${i % 7}`, `- [ ] 할 일 ${i}\n- [x] 끝난 일\n![](a.png)`, `2026-0${1 + (i % 9)}-1${i % 10}`, i % 3 ? p : null, i % 5 ? null : '📋', i % 4 ? 'Active' : 'done', i % 6 ? 'Normal' : 'HIGH',
          +(i % 50 === 0), +(i % 11 === 0), 0, i % 13 ? null : 300, i, i % 8 ? null : '09:00', i % 16 ? null : '10:00', i % 200 === 199 ? '2026-03-01T00:00:00.000Z' : null])
      for (let k = 0; k < i % 5; k++) c.db.run('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?,?)', [id, tags[(i + k * 3) % tags.length]!])
      if (i % 9 === 0) c.db.run('INSERT INTO attachments (id, entry_id, file_name, file_path, mime_type, file_size) VALUES (?,?,?,?,?,?)', [`a${i}`, id, 'a.png', `a${i}.png`, 'image/png', 1])
    }
  })
})
afterAll(() => { c.close(); rmSync(dir, { recursive: true, force: true }) })

/** 조금씩 나누어 읽어 이은 것 */
function pieces(filter: Parameters<Core['entries']['list']>[0] = {}): EntrySummary[] {
  const out: EntrySummary[] = []
  for (let offset = 0; ; offset += 300) {
    const part = c.entries.list({ ...filter, limit: 300, offset })
    out.push(...part)
    if (part.length < 300) return out
  }
}

describe('긴 목록', () => {
  it.each([[{}], [{ sort: 'title', ascending: true }], [{ sort: 'manual' }], [{ archived: 'include', text: '할 일' }]] as const)('나누어 읽은 것과 같다 %j', (filter) => {
    const whole = c.entries.list(filter)
    expect(whole.length).toBeGreaterThan(MANY)
    expect(whole).toEqual(pieces(filter))
  })
  it('기록 하나를 읽은 것과 같고, 태그는 이름 차례다', () => {
    const whole = c.entries.list()
    for (const e of whole.filter((_, i) => i % 40 === 0)) {
      const { content: _, ...one } = c.entries.require(e.id)
      expect(e).toEqual(one)
    }
    const names = whole.find((e) => e.tags.length === 4)!.tags.map((t) => t.name)
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : 1)))
    expect(whole.some((e) => e.hasAttachment)).toBe(true)
    expect(whole.some((e) => !e.hasAttachment)).toBe(true)
  })
  it('태그 이름과 첨부가 바뀌면 다음 목록에 바로 나온다', () => {
    const [e] = c.entries.list()
    c.tags.setForEntry(e!.id, ['새 태그'])
    c.db.run('DELETE FROM attachments WHERE entry_id = ?', [e!.id])
    const now = c.entries.list().find((x) => x.id === e!.id)!
    expect(now.tags.map((t) => t.name)).toEqual(['새 태그'])
    expect(now.hasAttachment).toBe(false)
  })
})

it('미리 요약해 둔 목록은 바로 읽은 목록과 같고, 요약한 뒤에 고친 기록은 새 값으로 나온다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-warm-'))
  const paths = new DataPaths(dir, dir)
  const a = await Core.open(paths)
  for (let i = 0; i < 60; i++) a.entries.create({ title: `기록 ${i}`, content: `본문 ${i}\n\n- [ ] 할 일\n- [x] 끝` })
  const plain = a.entries.list()
  a.close()
  const b = await Core.open(paths)
  try {
    let rounds = 1
    while (b.entries.warm(25)) rounds++
    expect(rounds).toBe(3)
    expect(b.entries.list()).toEqual(plain)
    const [first] = plain
    b.entries.update(first!.id, { content: '새 본문' })
    expect(b.entries.list().find((e) => e.id === first!.id)).toMatchObject({ preview: '새 본문', taskTotal: 0 })
  } finally {
    b.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
