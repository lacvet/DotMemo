/** 지운 것 말고 다른 것이 함께 사라지지 않는지, 되돌리면 그대로인지 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../src/main/core'
import { Scheduler } from '../../src/main/platform/scheduler'
import { dump, openCore, PNG } from './services/helpers'

const trash = (c: Core): string => join(c.paths.dataDir, 'AttachmentTrash')
/** 그림을 붙이고 본문에도 넣은 기록 */
function withImage(c: Core, title = '원본', name = '그림 1.png'): { id: string; file: string; ref: string; att: string } {
  const e = c.entries.create({ title, entryDate: '2026-04-08' })
  const a = c.attachments.addBytes(e.id, PNG, name, 'image/png')
  const ref = `${e.id}/${encodeURIComponent(name)}`
  c.entries.update(e.id, { content: `![](${ref})` })
  return { id: e.id, file: join(c.paths.attachments, e.id, name), ref, att: a.id }
}
const purge = (c: Core, id: string): void => {
  c.entries.remove([id])
  c.purge([id])
}

describe('기록을 영구 삭제할 때', () => {
  it('템플릿 본문이 쓰는 그림은 남긴다', async () => {
    const c = await openCore()
    const a = withImage(c)
    c.templates.save({ name: '회의록', content: `![](${a.ref})` })
    purge(c, a.id)
    expect(existsSync(a.file)).toBe(true)
  })
  it('살아 있는 기록의 초안에만 있는 그림은 남기고, 지운 기록의 초안은 보지 않는다', async () => {
    const c = await openCore()
    const [a, b] = [withImage(c), withImage(c, '둘째')]
    const other = c.entries.create({ title: '쓰던 글' })
    c.drafts.save(other.id, '', `![](${a.ref})`)
    c.drafts.save(b.id, '', `![](${b.ref})`)
    purge(c, a.id)
    purge(c, b.id)
    expect([existsSync(a.file), existsSync(b.file)]).toEqual([true, false])
  })
  it('아무 데서도 쓰지 않는 폴더와, 따로 지워 둔 그 기록의 파일은 바로 지운다', async () => {
    const c = await openCore()
    const a = withImage(c)
    const extra = c.attachments.addBytes(a.id, Buffer.from('비밀'), '메모.txt', 'text/plain')
    c.attachments.remove(extra.id)
    expect(existsSync(join(trash(c), a.id))).toBe(true)
    purge(c, a.id)
    expect(existsSync(join(c.paths.attachments, a.id))).toBe(false)
    expect(existsSync(join(trash(c), a.id))).toBe(false)
  })
})

describe('첨부를 하나 지울 때', () => {
  it('복제한 기록의 본문, 커버, 버전 기록, 템플릿이 쓰면 파일을 남긴다', async () => {
    const c = await openCore()
    const uses: Record<string, (ref: string, id: string) => void> = {
      본문: (_r, id) => void c.entries.duplicate(id),
      커버: (r) => { c.entries.update(c.entries.create({ title: '커버' }).id, { cover: r }) },
      '버전 기록': (r) => {
        const e = c.entries.create({ title: '버전', content: `![](${r})` })
        c.snapshots.create(e.id)
        c.entries.update(e.id, { content: '' })
      },
      템플릿: (r) => { c.templates.save({ name: '서식', content: `![](${r})` }) }
    }
    for (const [where, use] of Object.entries(uses)) {
      const a = withImage(c, where)
      expect(c.attachments.shared(a.att), where).toBe(false)
      use(a.ref, a.id)
      expect(c.attachments.shared(a.att), where).toBe(true)
      c.attachments.remove(a.att)
      expect(existsSync(a.file), where).toBe(true)
      expect(c.attachments.list(a.id), where).toEqual([])
    }
  })
  it('이 기록만 쓰면 파일을 옮겨 두고, 되돌리면 파일과 목록이 그대로다', async () => {
    const c = await openCore()
    const a = withImage(c)
    const before = dump(c)
    const undo = c.attachments.remove(a.att)!
    expect(existsSync(a.file)).toBe(false)
    expect(c.attachments.list(a.id)).toEqual([])
    c.attachments.undoRemove(undo)
    expect(dump(c)).toEqual(before)
    expect(readFileSync(a.file)).toEqual(PNG)
    expect(existsSync(trash(c)) ? readdirSync(trash(c)) : []).toEqual([])
  })
  it('다른 기록이 쓰는 파일도 되돌리면 목록이 그대로다', async () => {
    const c = await openCore()
    const a = withImage(c)
    c.entries.duplicate(a.id)
    const before = dump(c)
    c.attachments.undoRemove(c.attachments.remove(a.att)!)
    expect(dump(c)).toEqual(before)
    expect(existsSync(a.file)).toBe(true)
  })
  it('그사이 이름이 같은 새 파일이 생겼으면 번호를 붙여 되돌린다', async () => {
    const c = await openCore()
    const a = withImage(c)
    const undo = c.attachments.remove(a.att)!
    c.attachments.addBytes(a.id, Buffer.from('새 파일'), '그림 1.png', 'image/png')
    c.attachments.undoRemove(undo)
    expect(c.attachments.list(a.id).map((x) => x.fileName).sort()).toEqual(['그림 1.png', '그림 1_1.png'])
    expect(readFileSync(a.file, 'utf8')).toBe('새 파일')
    expect(readFileSync(join(c.paths.attachments, a.id, '그림 1_1.png'))).toEqual(PNG)
  })
  it('이름이 같은 파일을 두 번 지워도 각각 되돌린다', async () => {
    const c = await openCore()
    const a = withImage(c)
    const first = c.attachments.remove(a.att)!
    const second = c.attachments.remove(c.attachments.addBytes(a.id, Buffer.from('둘째'), '그림 1.png', 'image/png').id)!
    c.attachments.undoRemove(second)
    c.attachments.undoRemove(first)
    expect(readFileSync(a.file, 'utf8')).toBe('둘째')
    expect(readFileSync(join(c.paths.attachments, a.id, '그림 1_1.png'))).toEqual(PNG)
  })
  it('되돌리기는 옮겨 둔 폴더 밖의 파일을 가져오거나 첨부 폴더 밖에 쓰지 않는다', async () => {
    const c = await openCore()
    const a = withImage(c)
    const undo = c.attachments.remove(a.att)!
    writeFileSync(join(c.paths.dataDir, '밖.txt'), '밖')
    expect(() => c.attachments.undoRemove({ ...undo, stored: '../밖.txt' })).toThrow()
    expect(() => c.attachments.undoRemove({ ...undo, file: '../나감.png' })).toThrow()
    expect(existsSync(join(c.paths.dataDir, '밖.txt'))).toBe(true)
    expect(existsSync(join(c.paths.dataDir, '나감.png'))).toBe(false)
    c.attachments.undoRemove(undo)
    expect(existsSync(a.file)).toBe(true)
  })
  it('기록이 영구 삭제된 뒤에는 되돌리지 않고 알린다', async () => {
    const c = await openCore()
    const a = withImage(c)
    const undo = c.attachments.remove(a.att)!
    purge(c, a.id)
    expect(() => c.attachments.undoRemove(undo)).toThrow(/기록/)
    expect(existsSync(join(c.paths.attachments, a.id))).toBe(false)
  })
  it('휴지통에서 복원하면 첨부 목록과 본문의 그림이 돌아온다', async () => {
    const c = await openCore()
    const [a, b] = [withImage(c), withImage(c, '둘째')]
    const body = c.entries.require(a.id).content
    const ref = c.attachments.list(a.id)[0]!.ref
    expect(c.attachments.trash()).toEqual([])
    c.attachments.remove(a.att, new Date('2026-04-01T00:00:00.000Z'))
    c.attachments.remove(b.att, new Date('2026-04-20T00:00:00.000Z'))
    const list = c.attachments.trash(new Date('2026-04-21T12:00:00.000Z'))
    expect(list.map((f) => [f.entryTitle, f.fileName, f.fileSize, f.deletedAt, f.daysLeft])).toEqual([
      ['둘째', '그림 1.png', PNG.length, '2026-04-20T00:00:00.000Z', 29], [c.entries.require(a.id).title, '그림 1.png', PNG.length, '2026-04-01T00:00:00.000Z', 10]
    ])
    const back = c.attachments.restoreTrash(list[1]!.stored)
    expect(back).toMatchObject({ entryId: a.id, fileName: '그림 1.png', ref, isImage: true })
    expect(readFileSync(a.file)).toEqual(PNG)
    expect(c.attachments.resolveMany([ref], a.id)[ref]).toBe(back.url)
    expect(c.entries.require(a.id).content).toBe(body)
    expect(c.attachments.trash().map((f) => f.entryId)).toEqual([b.id])
    expect(readdirSync(trash(c))).toEqual([b.id])
  })
  it('휴지통에서 복원할 때 같은 이름의 새 파일을 덮어쓰지 않는다', async () => {
    const c = await openCore()
    const a = withImage(c)
    c.attachments.remove(a.att)
    c.attachments.addBytes(a.id, Buffer.from('새 파일'), '그림 1.png', 'image/png')
    expect(c.attachments.restoreTrash(c.attachments.trash()[0]!.stored).fileName).toBe('그림 1_1.png')
    expect(readFileSync(a.file, 'utf8')).toBe('새 파일')
  })
  it('잠긴 기록, 휴지통 밖의 경로, 없어진 파일은 복원하지도 지우지도 않는다', async () => {
    const c = await openCore()
    const a = withImage(c)
    c.attachments.remove(a.att)
    const { stored } = c.attachments.trash()[0]!
    c.entries.update(a.id, { isLocked: true })
    expect(() => c.attachments.restoreTrash(stored)).toThrow(/잠겨/)
    expect(c.attachments.trash()).toHaveLength(1)
    c.entries.update(a.id, { isLocked: false })
    writeFileSync(join(c.paths.dataDir, '밖.txt'), '밖')
    for (const bad of ['../밖.txt', `${a.id}/../../밖.txt`, `${a.id}/..\\..\\밖.txt/x`, a.id, `${stored}x`, '']) {
      expect(() => c.attachments.restoreTrash(bad), bad).toThrow()
      expect(() => c.attachments.removeTrash([stored, bad]), bad).toThrow()
    }
    expect(existsSync(join(c.paths.dataDir, '밖.txt'))).toBe(true)
    expect(c.attachments.trash()).toHaveLength(1)
    expect(c.attachments.removeTrash([stored])).toBe(1)
    expect(c.attachments.trash()).toEqual([])
    expect(readdirSync(trash(c))).toEqual([])
  })
  it('휴지통에는 기록이 남아 있는 파일만 보인다', async () => {
    const c = await openCore()
    const [a, b] = [withImage(c), withImage(c, '둘째')]
    c.attachments.remove(a.att)
    c.attachments.remove(b.att)
    mkdirSync(join(trash(c), '사용자가 만든 폴더', '아무거나'), { recursive: true })
    c.entries.remove([a.id])
    expect(c.attachments.trash()).toHaveLength(2)
    purge(c, a.id)
    expect(c.attachments.trash().map((f) => f.entryId)).toEqual([b.id])
  })
  it('지운 지 30일이 지난 파일만 지운다. 휴지통 자동 비우기를 꺼도 지운다', async () => {
    const c = await openCore()
    const [a, b] = [withImage(c), withImage(c, '둘째')]
    c.attachments.remove(a.att, new Date('2026-04-01T00:00:00.000Z'))
    c.attachments.remove(b.att, new Date('2026-04-20T00:00:00.000Z'))
    mkdirSync(join(trash(c), '사용자가 만든 폴더'))
    let now = new Date('2026-05-02T09:00:00')
    const s = new Scheduler(c, { now: () => now, trashDays: () => 0, planMinutes: () => null, onError: (_t: string, e: unknown) => { throw e } } as never)
    ;(s as unknown as { startedAt: number }).startedAt = now.getTime()
    const run = (): void => (s as unknown as { runTrash(): void }).runTrash()
    run()
    expect(existsSync(join(trash(c), a.id))).toBe(true) // 켠 직후에는 하지 않는다
    now = new Date('2026-05-02T18:00:00')
    run()
    expect(readdirSync(trash(c)).sort()).toEqual([b.id, '사용자가 만든 폴더'].sort())
  })
})

describe('프로젝트와 속성을 지울 때', () => {
  function project(c: Core): { id: string; child: string; a: string; def: string } {
    const parent = c.projects.create({ name: '상위' })
    const p = c.projects.create({ name: '분기 과제', color: '#EF4444', parentId: parent.id })
    const child = c.projects.create({ name: '하위', parentId: p.id })
    const a = c.entries.create({ title: '회의', projectId: p.id })
    const gone = c.entries.create({ title: '휴지통', projectId: p.id })
    c.entries.remove([gone.id])
    const def = c.properties.saveDef({ name: '담당', type: 'text', projectId: p.id })
    const both = c.properties.saveDef({ name: '공통', type: 'text' })
    for (const id of [a.id, gone.id]) { c.properties.setValue(id, def.id, '홍길동'); c.properties.setValue(id, both.id, '값') }
    const t = c.templates.save({ name: '주간', content: '# 주간' })
    c.recurring.create({ templateId: t.id, projectId: p.id, recurType: 'weekly', recurDays: '1' })
    c.smartFolders.save({ name: '모음', filterProject: p.id })
    c.views.save({ scope: `project:${p.id}`, name: '표', type: 'table', config: {} })
    return { id: p.id, child: child.id, a: a.id, def: def.id }
  }

  /** 프로젝트의 수정한 때는 고칠 때마다 DB가 새로 적는다. 화면에는 쓰지 않는다 */
  const state = (c: Core): unknown => ({ ...dump(c, ['projects']), projects: c.projects.list().map(({ updatedAt: _, ...p }) => p) })

  it('프로젝트를 되돌리면 기록, 하위 프로젝트, 속성 값, 반복 기록이 지우기 전과 같다', async () => {
    const c = await openCore()
    const p = project(c)
    const before = state(c)
    const undo = c.projects.remove(p.id)
    expect(c.entries.require(p.a).projectId).toBeNull()
    expect(c.properties.values([p.a])[p.a]).not.toHaveProperty(p.def)
    c.projects.undoRemove(undo!)
    expect(state(c)).toEqual(before)
  })
  it('지운 뒤에 고친 것은 되돌리지 않는다', async () => {
    const c = await openCore()
    const p = project(c)
    const undo = c.projects.remove(p.id)!
    const other = c.projects.create({ name: '새 곳' })
    c.entries.update(p.a, { projectId: other.id })
    c.projects.update(p.child, { parentId: other.id })
    c.projects.undoRemove(undo)
    expect(c.entries.require(p.a).projectId).toBe(other.id)
    expect(c.projects.get(p.child)!.parentId).toBe(other.id)
    expect(c.properties.values([p.a])[p.a]).toHaveProperty(p.def)
  })
  it('그사이 본문을 고친 기록은 프로젝트만 되돌리고 수정한 때를 지킨다', async () => {
    const c = await openCore()
    const p = project(c)
    const undo = c.projects.remove(p.id)!
    c.db.run("UPDATE entries SET updated_at = '2030-01-01T00:00:00.000Z' WHERE id = ?", [p.a])
    c.projects.undoRemove(undo)
    expect(c.entries.require(p.a)).toMatchObject({ projectId: p.id })
    expect(c.entries.require(p.a).updatedAt).toBe('2030-01-01T00:00:00.000Z')
  })
  it('영구 삭제한 기록이 있어도, 두 번 눌러도 되돌리기가 깨지지 않는다', async () => {
    const c = await openCore()
    const p = project(c)
    const undo = c.projects.remove(p.id)!
    purge(c, p.a)
    c.projects.undoRemove(undo)
    c.projects.undoRemove(undo)
    expect(c.projects.get(p.id)).toMatchObject({ name: '분기 과제' })
    expect(c.entries.get(p.a)).toBeNull()
  })
  it('속성을 되돌리면 모든 기록의 값이 돌아온다', async () => {
    const c = await openCore()
    const p = project(c)
    const before = dump(c)
    const undo = c.properties.removeDef(p.def)!
    expect(dump(c)).not.toEqual(before)
    c.properties.undoRemoveDef(undo)
    expect(dump(c)).toEqual(before)
  })
})
