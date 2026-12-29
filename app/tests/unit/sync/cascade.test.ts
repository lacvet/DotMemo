/**
 * 상위를 지우면 데이터베이스가 하위의 연결을 스스로 끊는다.
 * 하위를 이미 고쳐 둔 때에도 맞추기가 끝까지 가는지 본다
 */
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { SyncService } from '../../../src/main/services/sync'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { openCore, tempDir } from '../services/helpers'
import { type Pc, settle, team, waiting } from './team'

const add = (p: Pc, id: string, text: string): void => { p.core.entries.update(id, { content: `${p.core.entries.get(id)!.content}\n${text}` }) }
const parentOf = (p: Pc, id: string): unknown => p.core.db.get('SELECT parent_id FROM entries WHERE id = ?', [id])?.['parent_id']
const live = (p: Pc): string[] => p.core.db.all<{ id: string }>('SELECT id FROM entries ORDER BY id').map((r) => r.id)
/** 편집기에 쓰던 글을, 처음 저장시킬 때가 아니라 when이 참인 뒤에 저장한다 */
async function syncTyping(p: Pc, when: () => boolean, type: () => void): Promise<void> {
  let typed = false
  const flush = async (): Promise<void> => {
    if (typed || !when()) return
    typed = true
    type()
  }
  await new SyncEngine(p.core, p.store, p.folder, { name: p.name, platform: 'test', flush }).run(p.mark)
  expect(typed).toBe(true)
}
/** 지우는 차례가 왔을 때. 받은 것을 반영할 때도 저장시키므로 두 번째부터다 */
const second = (): (() => boolean) => { let n = 0; return () => ++n > 1 }
const calm = async (...pcs: Pc[]): Promise<void> => {
  await settle(...pcs)
  for (const p of pcs) {
    expect((await p.sync()).sent).toBe(0)
    expect(waiting(p)).toBe(0)
  }
}

describe('상위를 지울 때', () => {
  it('상위와 하위 기록을 함께 버리고 휴지통을 비우면 어디에서나 사라진다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    // 데이터베이스가 주는 차례와 상관없이 하위부터 지우는지 여러 번 본다
    for (let i = 0; i < 6; i++) {
      const top = a.core.entries.create({ title: '맨 위' }).id
      const mid = a.core.entries.create({ title: '가운데', parentId: top }).id
      const ids = [top, mid, a.core.entries.create({ title: '맨 아래', parentId: mid }).id]
      await settle(a, b)
      if (i % 2) ids.reverse()
      a.core.entries.remove(ids)
      a.core.purge(ids)
      expect(live(a)).toEqual([])
      await calm(a, b)
      for (const p of [a, b]) expect(live(p)).toEqual([])
    }
  })
  it('상위와 하위 프로젝트를 함께 지우면 어디에서나 사라진다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    for (let i = 0; i < 6; i++) {
      const top = a.core.projects.create({ name: '맨 위' }).id
      const ids = [top, a.core.projects.create({ name: '하위', parentId: top }).id]
      await settle(a, b)
      for (const id of i % 2 ? ids.reverse() : ids) a.core.projects.remove(id)
      await calm(a, b)
      for (const p of [a, b]) expect(p.core.projects.list()).toEqual([])
    }
  })
  it('서로의 하위인 기록을 지워도 끝난다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const ids = ['가', '나'].map((title) => a.core.entries.create({ title }).id) as [string, string]
    await settle(a, b)
    a.core.entries.remove(ids)
    a.core.purge(ids)
    b.core.db.run('UPDATE entries SET parent_id = CASE id WHEN ? THEN ? ELSE ? END', [ids[0], ids[1], ids[0]])
    await calm(a, b)
    expect(live(a)).toEqual(live(b))
  })
  it('다른 컴퓨터에서 지운 하위 기록에 글을 쓰고 있으면, 쓰던 기록만 남는다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const parent = a.core.entries.create({ title: '상위' }).id
    const child = a.core.entries.create({ title: '하위', content: '처음', parentId: parent }).id
    await settle(a, b)
    a.core.entries.remove([parent, child])
    a.core.purge([parent, child])
    await a.sync()
    await syncTyping(b, second(), () => add(b, child, '쓰던 글'))
    await calm(b, a)
    for (const p of [a, b]) {
      expect(live(p)).toEqual([child])
      expect(p.core.entries.get(child)!.content).toBe('처음\n쓰던 글')
      expect(parentOf(p, child)).toBeNull()
    }
  })
  it('다른 컴퓨터에서 지운 프로젝트의 기록에 글을 쓰고 있어도 맞춘다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const project = a.core.projects.create({ name: '과제' }).id
    const entry = a.core.entries.create({ title: '회의', content: '처음', projectId: project }).id
    await settle(a, b)
    a.core.projects.remove(project)
    await a.sync()
    await syncTyping(b, () => true, () => {
      add(b, entry, '쓰던 글')
      b.core.entries.create({ title: '새 기록', content: '새 글', projectId: project })
    })
    await calm(b, a)
    for (const p of [a, b]) {
      expect(p.core.projects.list()).toEqual([])
      expect(p.core.entries.list({}).map((e) => [e.title, p.core.entries.get(e.id)!.content, e.projectId]).sort())
        .toEqual([['새 기록', '새 글', null], ['회의', '처음\n쓰던 글', null]])
    }
  })
  const template = (p: Pc): string => p.core.db.get<{ id: string }>('SELECT id FROM templates ORDER BY id')!.id
  const child = (p: Pc, project: string): void => { p.core.projects.create({ name: '하위', parentId: project }) }
  const daily = (p: Pc, project: string): void => { p.core.recurring.create({ templateId: template(p), projectId: project, recurType: 'daily' }) }
  it.each([
    ['하위 프로젝트를', child, (p: Pc) => p.core.projects.list().map((x) => x.parentId)],
    ['반복 틀을', daily, (p: Pc) => p.core.recurring.list().map((x) => x.projectId)]
  ] as const)('다른 컴퓨터에서 지운 프로젝트에 %s 언제 만들어도 맞춘다', async (_n, make, see) => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    let made = 0
    for (let k = 1; made === k - 1; k++) {
      const project = a.core.projects.create({ name: '과제' }).id
      await settle(a, b)
      a.core.projects.remove(project)
      await a.sync()
      // 받는 동안 k번째로 차례가 넘어왔을 때 만든다. 이미 지워졌으면 만들 수 없다
      let n = 0
      b.stop = () => {
        if (++n === k && b.core.projects.get(project)) { make(b, project); made++ }
        return false
      }
      await b.sync()
      b.stop = () => false
      await calm(b, a)
      for (const p of [a, b]) expect(see(p)).toEqual(Array.from({ length: made }, () => null))
    }
    expect(made).toBeGreaterThan(1)
  })
  it('방금 만든 반복 틀이 가리키는 프로젝트를 지운다', async () => {
    const [a, b] = await team(['a', 'b']) as [Pc, Pc]
    const project = a.core.projects.create({ name: '과제' }).id
    daily(a, project)
    a.core.projects.remove(project)
    await calm(a, b)
    expect(b.core.recurring.list().map((x) => x.projectId)).toEqual([null])
  })
})

describe('예전 버전이 만든 트리거', () => {
  /** 5.13까지는 이렇게 만들었다 */
  const older = (core: Core): void => {
    const { sql } = core.db.get<{ sql: string }>("SELECT sql FROM sqlite_master WHERE name = 'sync_entries_update'")!
    const head = sql.slice(0, sql.indexOf(' BEGIN '))
    core.db.exec(`DROP TRIGGER sync_entries_update; ${head} BEGIN INSERT OR IGNORE INTO sync_dirty(kind, id) VALUES ('entry', new.id); END`)
  }
  const purge = (core: Core): void => {
    const parent = core.entries.create({ title: '상위' }).id
    const child = core.entries.create({ title: '하위', parentId: parent }).id
    core.entries.remove([parent, child])
    // 데이터베이스가 하위의 연결을 끊게 한다
    core.db.run('DELETE FROM entries WHERE id = ?', [parent])
    expect(core.db.get('SELECT parent_id FROM entries WHERE id = ?', [child])).toEqual({ parent_id: null })
  }
  const service = (core: Core, configFile: string): SyncService => new SyncService(core, {
    configFile, name: 'a', platform: 'test', flush: async () => {}, changed: () => {}, conflict: () => {}, joined: () => {}, onError: (e) => { throw e }
  })

  it.each([['켜 둔', true], ['꺼 둔', false]])('맞추기를 %s 데이터도 앱을 올리면 고쳐진다', async (_n, on) => {
    const core = await openCore()
    const file = join(tempDir(), 'sync.json')
    const first = service(core, file)
    await first.enable(tempDir())
    if (!on) await first.disable()
    await first.shutdown()
    older(core)
    expect(() => purge(core)).toThrow('UNIQUE')
    const next = service(core, file)
    purge(core)
    await next.shutdown()
  })
  it('이 컴퓨터의 설정이 없는 데이터는 남은 트리거를 지운다', async () => {
    const core = await openCore()
    const first = service(core, join(tempDir(), 'sync.json'))
    await first.enable(tempDir())
    await first.shutdown()
    older(core)
    service(core, join(tempDir(), 'sync.json'))
    expect(core.db.all("SELECT name FROM sqlite_master WHERE name GLOB 'sync_*'")).toEqual([])
    purge(core)
  })
})
