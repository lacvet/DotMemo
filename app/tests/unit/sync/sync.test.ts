import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { todayId, todaySeed } from '../../../src/main/repos/entries'
import { savePlace } from '../../../src/main/repos/places'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { hashOf, Items } from '../../../src/main/services/sync/items'
import type { Fields } from '../../../src/main/services/sync/merge'
import { SyncStore } from '../../../src/main/services/sync/store'
import { report } from '../../../src/main/services/stats/report'
import { hashLine, placeOf } from '../../../src/shared/places'
import { addDays, localDate } from '../../../src/shared/text'
import { REPORT_VIEW } from '../../../src/shared/types'

let root: string
let clock: number
const open: Core[] = []

class Pc {
  store: SyncStore
  engine: SyncEngine
  folder: SyncFolder
  mark = ''
  private constructor(readonly core: Core, readonly name: string, shared: string, readonly device = randomUUID().replaceAll('-', '').slice(0, 12)) {
    this.store = new SyncStore(core)
    this.folder = new SyncFolder(shared, this.device)
    this.engine = this.restart()
  }
  /** 앱을 껐다 켠 것처럼 메모리에 있던 것을 버린다 */
  restart(): SyncEngine {
    this.engine = new SyncEngine(this.core, this.store, this.folder, { name: this.name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
    return this.engine
  }
  static async start(name: string, shared = join(root, 'shared'), dir = join(root, name)): Promise<Pc> {
    const core = await Core.open(new DataPaths('', dir))
    open.push(core)
    const pc = new Pc(core, name, shared)
    pc.mark = await pc.folder.create()
    pc.store.setup('t')
    return pc
  }
  sync = (): Promise<SyncResult> => this.engine.run(this.mark)
  add = (title: string, content = ''): string => this.core.entries.create({ title, content }).id
  body = (id: string): string | undefined => this.core.entries.get(id)?.content
  /** 비교할 수 있게 정리한 전체 내용 */
  dump(): unknown {
    const { db } = this.core
    return {
      entries: db.all('SELECT id,title,content,entry_date,project_id,parent_id,status,priority,is_pinned,is_favorite,is_archived,deleted_at FROM entries ORDER BY id').map((e) => ({
        ...e, tags: this.core.tags.byEntries([e['id']]).get(e['id'])?.map((t) => t.name) ?? [], props: this.core.properties.values([e['id']])[e['id']] ?? {}
      })),
      projects: db.all('SELECT id,name,parent_id,color,status FROM projects ORDER BY id'), tags: db.all('SELECT name,color FROM tags ORDER BY name'),
      reminders: db.all('SELECT id,title,is_done FROM reminders ORDER BY id'), templates: db.all('SELECT id,name,content FROM templates ORDER BY id'),
      files: db.all('SELECT id,entry_id FROM attachments ORDER BY id'), tasks: db.all('SELECT entry_id,task_text,due_date,is_done FROM scheduled_tasks ORDER BY 1,2,3')
    }
  }
}
const settle = async (...pcs: Pc[]): Promise<void> => {
  for (let i = 0; i < 3; i++) for (const p of pcs) await p.sync()
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snotion-sync-'))
  clock = Date.parse('2026-12-22T00:00:00Z')
})
afterEach(() => {
  for (const c of open.splice(0)) c.close()
  rmSync(root, { recursive: true, force: true })
})

describe('할 일 순서와 보고서 선택', () => {
  const order = (p: Pc): string[] => p.core.tasks.undated().map((t) => t.text)
  const put = (p: Pc, entryId: string, ...names: string[]): void => p.core.tasks.reorder(names.map((text) => ({ entryId, text })))
  const pick = (p: Pc, projects: string[]): void => void p.core.views.save({ ...REPORT_VIEW, config: { report: { weekly: ['stats'], monthly: [], projects, links: true } } })
  const picked = (p: Pc): string[] | undefined => p.core.views.list(REPORT_VIEW.scope)[0]?.config.report?.projects

  it('한쪽에서 바꾼 것이 다른 쪽에도 가고, 기록은 올리지 않는다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('목록', '- [ ] 가\n- [ ] 나\n- [ ] 다')
    await settle(a, b)
    // 업데이트 전부터 있던 순서는 바꾸기 전까지 각자의 것이다
    b.core.db.run('INSERT INTO task_order (entry_id, name, pos) VALUES (?,?,?)', [id, '다', 0])
    await settle(a, b)
    expect([order(a), order(b)]).toEqual([['가', '나', '다'], ['다', '가', '나']])
    put(a, id, '나', '다', '가')
    expect((await a.sync()).sent).toBe(1)
    expect(await b.sync()).toMatchObject({ received: 1, sent: 0 })
    expect(order(b)).toEqual(['나', '다', '가'])
    pick(b, ['아직 받지 못한 프로젝트'])
    expect((await b.sync()).sent).toBe(1)
    await a.sync()
    expect(picked(a)).toEqual(['아직 받지 못한 프로젝트'])
    for (const p of [a, b]) {
      expect(p.core.views.list('all')).toEqual([])
      expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
    }
  })
  it('양쪽에서 바꾸면 나중 것으로 같아지고 사본을 만들지 않는다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('목록', '- [ ] 가\n- [ ] 나\n- [ ] 다')
    await settle(a, b)
    const both = async (first: () => void, second: () => void): Promise<void> => {
      first()
      await a.sync()
      second()
      await settle(b, a)
    }
    // 처음 만드는 때와 이미 맞춘 뒤 모두
    for (const [x, y] of [[['다', '나', '가'], ['나', '가', '다']], [['가', '다', '나'], ['다', '가', '나']]] as const) {
      await both(() => { put(a, id, ...x); pick(a, [x[0]]) }, () => { put(b, id, ...y); pick(b, [y[0]]) })
      expect([order(a), order(b)]).toEqual([[...y], [...y]])
      expect([picked(a), picked(b)]).toEqual([[y[0]], [y[0]]])
    }
    for (const p of [a, b]) {
      expect(p.core.db.all('SELECT id FROM entries')).toHaveLength(1)
      expect(await p.sync()).toMatchObject({ received: 0, sent: 0, conflicts: [], kept: [] })
    }
  })
})

describe('두 컴퓨터 맞추기', () => {
  it('한쪽에서 끝낸 할 일은 끝낸 날까지 가고, 두 쪽의 보고서와 끝낸 일이 같다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const today = localDate()
    const old = a.core.entries.create({ title: '지난달 회의', entryDate: addDays(today, -40), content: `- [ ] 계약서 @정서연 >${addDays(today, -35)}\r\n- [ ] 메일\r\n- [x] 끝낸 날 없음` }).id
    await settle(a, b)
    b.core.toggleTask(b.core.tasks.list()[0]!.id, true)
    b.core.editTask({ entryId: old, line: 1, text: '메일', dueDate: null }, { done: true })
    await settle(b, a)
    expect(a.body(old)).toBe(`- [x] 계약서 ✅ ${today} @정서연 >${addDays(today, -35)}\r\n- [x] 메일 ✅ ${today}\r\n- [x] 끝낸 날 없음`)
    const [x, y] = [a, b].map((p) => ({ week: report(p.core.db, 'weekly', today), month: report(p.core.db, 'monthly', today), done: p.core.tasks.finished(), tasks: p.core.tasks.list({ includeDone: true }).map(({ id: _i, createdAt: _c, ...t }) => t) }))
    expect(x).toEqual(y)
    expect(x!.week).toContain('- 계약서 (정서연)')
    expect(x!.week).toContain('- 메일')
  })
  it('기록의 시간도 맞추고, 시간을 모르는 5.3이 고친 기록은 시간을 지킨다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('회의')
    // 시간이 없는 기록의 요약값은 5.3과 같다
    const { fields } = new Items(a.core, a.store).read('entry', id)!
    const { start: _s, end: _e, ...old } = fields
    expect(hashOf({ fields, content: '' })).toBe(hashOf({ fields: old, content: '' }))
    await settle(a, b)
    a.core.entries.update(id, { startTime: '10:00', endTime: '11:00' })
    await settle(a, b)
    expect(b.core.entries.require(id)).toMatchObject({ startTime: '10:00', endTime: '11:00' })
    new Items(b.core, b.store).write('entry', id, { fields: { ...old, title: '5.3에서 고침' }, content: '' })
    expect(b.core.entries.require(id)).toMatchObject({ title: '5.3에서 고침', startTime: '10:00' })
    await settle(b, a)
    b.core.entries.update(id, { startTime: null })
    await settle(b, a)
    expect(a.core.entries.require(id)).toMatchObject({ title: '5.3에서 고침', startTime: null, endTime: null })
  })
  it('5.3에서 켜 둔 동기화도 새 컬럼의 변경을 알아챈다', async () => {
    const a = await Pc.start('맥')
    const id = a.add('회의')
    await a.sync()
    a.core.db.exec('DROP TRIGGER sync_entries_update; CREATE TRIGGER sync_entries_update AFTER UPDATE OF title ON entries BEGIN INSERT OR IGNORE INTO sync_dirty(kind, id) VALUES (\'entry\', new.id); END')
    a.core.entries.update(id, { startTime: '09:00' })
    expect(a.store.isDirty('entry', id)).toBe(false)
    a.store.refresh()
    a.core.entries.update(id, { startTime: '10:00' })
    expect(a.store.isDirty('entry', id)).toBe(true)
  })
  it('기록, 프로젝트, 태그, 속성, 첨부, 알림, 템플릿, 스니펫이 양쪽에서 같아진다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const top = a.core.projects.create({ name: '업무', color: '#EF4444' })
    const sub = a.core.projects.create({ name: '세부', parentId: top.id })
    const prop = a.core.properties.saveDef({ name: '담당', type: 'text' })
    const parent = a.add('상위', '# 상위')
    const e = a.core.entries.create({ title: '회의', content: '- [ ] 준비 >2026-12-24\n', projectId: sub.id, parentId: parent, tags: ['업무/회의'], status: 'Waiting', isPinned: true })
    a.core.tags.update(e.tags[0]!.id, { color: '#3B82F6' })
    a.core.properties.setValue(e.id, prop.id, '길동')
    const file = a.core.attachments.addBytes(e.id, new Uint8Array([1, 2, 3]), '그림 1.png', 'image/png')
    a.core.reminders.create({ entryId: e.id, title: '알림', remindAt: '2026-12-24T01:00:00Z' })
    a.core.templates.save({ name: '내 양식', content: '양식' })
    a.core.snippets.save('sig', '드림')
    const mine = b.add('회사에서 쓴 기록', '본문')
    await settle(a, b)
    expect(b.dump()).toEqual(a.dump())
    expect(a.body(mine)).toBe('본문')
    expect(b.core.entries.get(e.id)).toMatchObject({ projectId: sub.id, parentId: parent, status: 'Waiting', isPinned: true, taskTotal: 1 })
    expect(b.core.snippets.all()['sig']).toBe('드림')
    const got = b.core.attachments.list(e.id)[0]!
    expect(got).toMatchObject({ id: file.id, ref: `${e.id}/그림 1.png`, isImage: true })
    expect(readFileSync(b.core.attachments.resolvePath(got.filePath, e.id)!)).toEqual(Buffer.from([1, 2, 3]))
    expect(b.core.search.query({ text: '회의' }).length).toBeGreaterThan(0)
    // 더 바뀐 것이 없으면 아무것도 오가지 않는다
    expect(await a.sync()).toMatchObject({ received: 0, sent: 0, waiting: false })
    expect(await b.sync()).toMatchObject({ received: 0, sent: 0 })
    expect(a.store.pending()).toBe(0)
  })

  it('같은 기록의 다른 곳을 고치면 하나로 합친다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('일지', '# 일지\n\n- 가\n- 나\n- 다\n')
    await settle(a, b)
    a.core.entries.update(id, { content: '# 일지\n\n- 가 (맥)\n- 나\n- 다\n', status: 'Done' })
    b.core.entries.update(id, { content: '# 일지\n\n- 가\n- 나\n- 다\n- 라 (회사)\n', tags: ['회사'] })
    await settle(a, b)
    expect(a.body(id)).toBe('# 일지\n\n- 가 (맥)\n- 나\n- 다\n- 라 (회사)\n')
    expect(a.core.entries.get(id)).toMatchObject({ status: 'Done' })
    expect(b.dump()).toEqual(a.dump())
    expect(a.core.entries.list()).toHaveLength(1)
  })

  it('같은 줄을 다르게 고치면 충돌 사본을 하나만 만들고 둘 다 남긴다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('계획', '일정: 미정')
    await settle(a, b)
    a.core.entries.update(id, { content: '일정: 1월' })
    b.core.entries.update(id, { content: '일정: 2월' })
    await a.sync()
    const r = await b.sync()
    expect(r.conflicts).toHaveLength(1)
    await settle(a, b)
    expect(b.dump()).toEqual(a.dump())
    const list = a.core.entries.list()
    expect(list).toHaveLength(2)
    expect(list.map((e) => a.body(e.id)).sort()).toEqual(['일정: 1월', '일정: 2월'])
    expect(list.map((e) => e.title).sort()).toEqual(['계획', '계획 (충돌 사본)'])
  })

  it('양쪽에서 동시에 합쳐도 같은 결과가 된다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('계획', '가\n나\n다')
    const other = a.add('일정', '하나')
    await settle(a, b)
    a.core.entries.update(id, { content: '가1\n나\n다' })
    b.core.entries.update(id, { content: '가\n나\n다2' })
    a.core.entries.update(other, { content: '맥' })
    b.core.entries.update(other, { content: '회사' })
    // 서로의 변경을 보기 전에 각자 올린다
    const quiet = join(root, 'hide')
    renameSync(join(root, 'shared', 'devices', a.device), quiet)
    await b.sync()
    renameSync(join(root, 'shared', 'devices', b.device), join(root, 'hide-b'))
    renameSync(quiet, join(root, 'shared', 'devices', a.device))
    await a.sync()
    renameSync(join(root, 'hide-b'), join(root, 'shared', 'devices', b.device))
    await Promise.all([a.sync(), b.sync()])
    await settle(a, b)
    expect(a.body(id)).toBe('가1\n나\n다2')
    expect(b.dump()).toEqual(a.dump())
    expect(a.core.entries.list()).toHaveLength(3)
  })

  it('각자 만든 오늘 기록과 반복 기록은 하나로 합친다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const t = a.core.templates.save({ name: '업무 일지', content: '# {{날짜}}\n' })
    a.core.recurring.create({ templateId: t.id, recurType: 'daily' })
    await settle(a, b)
    const [x, y] = [a.core.entries.ensureToday(), b.core.entries.ensureToday()]
    expect(x.id).toBe(y.id)
    a.core.recurring.runDue()
    b.core.recurring.runDue()
    a.core.entries.update(x.id, { content: `${x.content}- 맥에서 한 일` })
    b.core.entries.update(y.id, { content: `${y.content}- 회사에서 한 일` })
    await settle(a, b)
    expect(b.dump()).toEqual(a.dump())
    expect(a.core.entries.list()).toHaveLength(2)
    expect(a.body(x.id)).toContain('- 맥에서 한 일')
    expect(a.body(x.id)).toContain('- 회사에서 한 일')
  })

  it('삭제를 전하되, 그동안 다른 쪽에서 고친 기록은 남긴다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const [gone, edited] = [a.add('지울 것'), a.add('고칠 것', '처음')]
    a.core.attachments.addBytes(gone, new Uint8Array([9]), 'x.bin', '')
    const project = a.core.projects.create({ name: '없앨 프로젝트' })
    a.core.entries.update(edited, { projectId: project.id })
    await settle(a, b)
    expect(existsSync(join(b.core.paths.attachments, gone, 'x.bin'))).toBe(true)
    a.core.entries.remove([gone, edited])
    a.core.purge([gone, edited])
    a.core.projects.remove(project.id)
    b.core.entries.update(edited, { content: '고침' })
    await settle(a, b)
    expect(a.core.entries.list().map((e) => e.title)).toEqual(['고칠 것'])
    expect(a.body(edited)).toBe('고침')
    expect(a.core.entries.get(edited)!.projectId).toBeNull()
    expect(existsSync(join(b.core.paths.attachments, gone))).toBe(false)
    expect(b.dump()).toEqual(a.dump())
  })

  it('지우고 되돌린 첨부, 프로젝트, 속성이 두 컴퓨터에서 같다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const p = a.core.projects.create({ name: '분기 과제' })
    const sub = a.core.projects.create({ name: '하위', parentId: p.id })
    const [x, y] = [a.add('회의', '본문'), a.add('설계')]
    a.core.entries.updateMany([x, y], { projectId: p.id })
    const [mine, common] = [a.core.properties.saveDef({ name: '담당', type: 'text', projectId: p.id }), a.core.properties.saveDef({ name: '장소', type: 'text' })]
    for (const d of [mine, common]) a.core.properties.setValue(x, d.id, '값')
    const file = a.core.attachments.addBytes(x, new Uint8Array([1, 2, 3]), '그림.png', 'image/png')
    await settle(a, b)
    const before = a.dump()
    expect(b.dump()).toEqual(before)
    a.restart()

    const undo = { file: a.core.attachments.remove(file.id)!, project: a.core.projects.remove(p.id)!, common: a.core.properties.removeDef(common.id)! }
    await settle(a, b)
    expect(b.dump()).toEqual(a.dump())
    expect(b.core.projects.get(p.id)).toBeNull()
    expect(existsSync(join(b.core.paths.attachments, x, '그림.png'))).toBe(false)

    a.core.properties.undoRemoveDef(undo.common)
    a.core.projects.undoRemove(undo.project)
    a.core.attachments.undoRemove(undo.file)
    await settle(a, b)
    expect(a.dump()).toEqual(before)
    expect(b.dump()).toEqual(before)
    expect(b.core.projects.get(sub.id)!.parentId).toBe(p.id)
    expect([...readFileSync(join(b.core.paths.attachments, x, '그림.png'))]).toEqual([1, 2, 3])

    // 맞추기 전에 되돌리면 아무 일도 없던 것과 같다
    a.core.attachments.undoRemove(a.core.attachments.remove(file.id)!)
    a.core.projects.undoRemove(a.core.projects.remove(p.id)!)
    await settle(a, b)
    expect([a.dump(), b.dump()]).toEqual([before, before])
  })
  it('첨부를 지우고 같은 이름의 새 파일을 붙이면 다른 컴퓨터에서도 본문의 링크가 새 파일을 연다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const x = a.add('견적')
    const old = a.core.attachments.addBytes(x, Buffer.from('예전 견적'), '견적서.xlsx', '')
    a.core.entries.update(x, { content: `[견적서](${old.ref})` })
    await settle(a, b)
    a.core.attachments.remove(old.id)
    expect(a.core.attachments.addBytes(x, Buffer.from('새 견적'), '견적서.xlsx', '').ref).toBe(old.ref)
    await settle(a, b)
    for (const pc of [a, b]) {
      expect(readFileSync(pc.core.attachments.resolvePath(old.ref, x)!, 'utf8')).toBe('새 견적')
      expect(pc.core.attachments.list(x).map((f) => f.fileName)).toEqual(['견적서.xlsx'])
      // 지운 파일은 다른 컴퓨터의 휴지통에도 남는다
      expect(pc.core.attachments.trash().map((f) => f.fileName)).toEqual(['견적서.xlsx'])
    }
  })
  it('기록을 영구 삭제하면 다른 컴퓨터에서도 첨부 파일이 옮겨 둔 곳까지 남지 않는다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const x = a.add('지울 것')
    a.core.attachments.addBytes(x, new Uint8Array([9]), 'x.bin', '')
    await settle(a, b)
    a.core.entries.remove([x])
    a.core.purge([x])
    await settle(a, b)
    for (const pc of [a, b]) for (const d of [pc.core.paths.attachments, pc.core.paths.attachmentTrash]) expect(existsSync(join(d, x))).toBe(false)
  })

  it('보던 자리는 보내지 않고, 상대가 영구 삭제한 기록의 자리는 지운다', async () => {
    const [a, b] = [await Pc.start('회사'), await Pc.start('집')]
    const [x, y] = [a.add('긴 기록', '글'), a.add('다른 기록', '글')]
    const place = { line: 0, part: 0, hash: hashLine('글') }
    for (const id of [x, y]) savePlace(a.core, id, place)
    await settle(a, b)
    expect(b.body(x)).toBe('글')
    expect(b.core.settings.get('v5_places')).toBe('')
    expect(readdirSync(join(root, 'shared'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && readFileSync(join(f.parentPath, f.name)).includes('v5_places'))).toEqual([])
    b.core.entries.remove([x])
    b.core.purge([x])
    await settle(b, a)
    expect(a.core.entries.get(x)).toBeNull()
    expect(a.core.settings.get('v5_places')).not.toContain(x)
    expect(placeOf(a.core.settings.get('v5_places'), y)).toEqual(place)
  })
  it('이미 같은 기록이 있는 두 컴퓨터를 처음 이으면 중복을 만들지 않는다', async () => {
    const a = await Pc.start('맥')
    const [same, newer, older] = [a.add('같은 것', '그대로'), a.add('회사가 새것', '예전'), a.add('맥이 새것', '예전')]
    a.core.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
    await cp(join(root, '맥'), join(root, '회사'), { recursive: true })
    const b = await Pc.start('회사')
    await new Promise((r) => setTimeout(r, 5))
    a.core.entries.update(older, { content: '맥에서 고침' })
    b.core.entries.update(newer, { content: '회사에서 고침' })
    await a.sync()
    const r = await b.sync()
    expect(r.conflicts).toEqual([])
    expect(r.kept.map((k) => k.title).sort()).toEqual(['맥이 새것', '회사가 새것'])
    await settle(a, b)
    expect(b.dump()).toEqual(a.dump())
    expect(a.core.entries.list()).toHaveLength(3)
    expect([a.body(same), a.body(newer), a.body(older)]).toEqual(['그대로', '회사에서 고침', '맥에서 고침'])
    // 밀려난 본문은 버전 기록에 있다
    expect(b.core.snapshots.list(older).map((s) => s.content)).toContain('예전')
  })

  it('구버전 앱이 DB를 직접 고친 것과 태그 이름 변경도 전한다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const e = a.core.entries.create({ title: '기록', content: '처음', tags: ['회의'] })
    await settle(a, b)
    a.core.db.run("UPDATE entries SET content = '구버전에서 고침', updated_at = '2026-12-22T09:00:00.0000000+09:00' WHERE id = ?", [e.id])
    a.core.tags.update(e.tags[0]!.id, { name: '주간회의' })
    await settle(a, b)
    expect(b.core.entries.get(e.id)).toMatchObject({ content: '구버전에서 고침', tags: [{ name: '주간회의' }] })
    expect(b.dump()).toEqual(a.dump())
  })

  it('스니펫 파일이 깨져도 다른 컴퓨터의 스니펫을 지우지 않고, 마지막으로 맞춘 내용으로 되살린다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    a.core.snippets.save('인사', '안녕하세요')
    await settle(a, b)
    a.core.snippets.remove('hr')
    await settle(a, b)
    const before = a.core.snippets.all()
    for (const broken of ['', '{"인사": "안녕']) {
      writeFileSync(a.core.paths.snippets, broken)
      await settle(a, b)
      for (const p of [a, b]) expect(p.core.snippets.all()).toEqual(before)
    }
    // 깨진 파일도 버리지 않는다
    expect(readdirSync(a.core.paths.dataDir).filter((n) => n.startsWith('snippets.broken-'))).not.toHaveLength(0)
    expect(before).toMatchObject({ 인사: '안녕하세요' })
    expect(before).not.toHaveProperty('hr')
  })
  it('스니펫 파일이 없어져도 다른 컴퓨터의 스니펫을 지우지 않고, 마지막으로 맞춘 내용으로 되살린다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    a.core.snippets.save('인사', '안녕하세요')
    await settle(a, b)
    a.core.snippets.remove('hr')
    await settle(a, b)
    const before = a.core.snippets.all()
    rmSync(a.core.paths.snippets)
    // 그사이 다른 컴퓨터에서 새로 만든 것을 받아도 전의 것이 남는다
    b.core.snippets.save('서명', '드림')
    await b.sync()
    await settle(a, b)
    for (const p of [a, b]) expect(p.core.snippets.all()).toEqual({ ...before, 서명: '드림' })
    // 모두 지운 것은 없어진 것이 아니다
    for (const k of Object.keys(a.core.snippets.all())) a.core.snippets.remove(k)
    await settle(a, b)
    rmSync(a.core.paths.snippets)
    await settle(a, b)
    expect(b.core.snippets.all()).toEqual({})
  })
  it('깨진 스니펫 파일을 바꾸다가 꺼져도 다음에 되살린다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    a.core.snippets.save('인사', '안녕하세요')
    await settle(a, b)
    const before = a.core.snippets.all()
    writeFileSync(a.core.paths.snippets, '{"인사": "안녕')
    // 새 파일을 쓰지 못하면 깨진 파일도 그 자리에 둔다
    mkdirSync(`${a.core.paths.snippets}.tmp`)
    expect(() => a.core.snippets.save('새것', '글')).toThrow()
    expect(readFileSync(a.core.paths.snippets, 'utf8')).toBe('{"인사": "안녕')
    rmSync(`${a.core.paths.snippets}.tmp`, { recursive: true })
    await settle(a, b)
    for (const p of [a, b]) expect(p.core.snippets.all()).toEqual(before)
  })
  it('세 번째 컴퓨터가 나중에 들어와도 모두 받는다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const ids = [a.add('가', '1'), b.add('나', '2')]
    await settle(a, b)
    b.core.entries.update(ids[0]!, { content: '1b' })
    await settle(b, a)
    const c = await Pc.start('노트북')
    await settle(c, a, b)
    expect(c.dump()).toEqual(a.dump())
    expect(c.body(ids[0]!)).toBe('1b')
  })
})

/** 시간을 모르는 버전(5.3)으로 쓰던 컴퓨터를 지금 버전으로 올린 상태. 칸은 생겼지만 비어 있고, 맞춘 기록에는 시간이 없다 */
const forgetTime = (pc: Pc): void => {
  const { db } = pc.core
  db.run('UPDATE entries SET start_time = NULL, end_time = NULL')
  for (const { id } of db.all<{ id: string }>("SELECT id FROM sync_state WHERE kind = 'entry'")) {
    const st = pc.store.get('entry', id)!
    const old = (f: Fields | null | undefined): Fields | null => f ? Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'start' && k !== 'end')) : null
    const fields = old(st.fields)
    pc.store.put('entry', id, { ...st, fields, hash: fields ? hashOf({ fields, content: pc.body(id) }) : st.hash, base: st.base && { ...st.base, fields: old(st.base.fields) } })
    pc.store.clean('entry', id)
  }
  db.run("DELETE FROM sync_meta WHERE key LIKE 'knows%'")
  const file = join(root, 'shared', 'devices', pc.device, 'head.json')
  const { knows: _k, ...head } = JSON.parse(readFileSync(file, 'utf8'))
  writeFileSync(file, JSON.stringify(head))
  // 상대도 이 컴퓨터를 예전 버전으로 알고 있다
  for (const p of open.filter((c) => c !== pc.core && c.db.hasTable('sync_meta'))) p.db.run('DELETE FROM sync_meta WHERE key = ?', [`knows:${pc.device}`])
}
describe('버전이 다른 두 컴퓨터', () => {
  /** 맥에서 정한 회의 시간을 5.3인 회사가 받은 뒤, 회사를 올렸다 */
  const start = async (content = '가\n나\n다'): Promise<{ a: Pc; b: Pc; id: string }> => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('회의', content)
    await settle(a, b)
    a.core.entries.update(id, { startTime: '14:00', endTime: '15:00' })
    await settle(a, b)
    forgetTime(b)
    expect(b.core.entries.require(id)).toMatchObject({ startTime: null })
    return { a, b, id }
  }
  const time = { startTime: '14:00', endTime: '15:00' }

  it('늦게 올린 컴퓨터에서 본문을 고쳐도 상대의 회의 시간이 남는다', async () => {
    const { a, b, id } = await start()
    b.core.entries.update(id, { content: '가\n나\n다\n라' })
    await b.sync()
    await a.sync()
    expect(a.core.entries.require(id)).toMatchObject({ content: '가\n나\n다\n라', ...time })
  })
  it('본문을 두 번 고쳐도 남고, 고친 컴퓨터도 시간을 받는다', async () => {
    const { a, b, id } = await start()
    b.core.entries.update(id, { content: '하나' })
    await b.sync()
    b.core.entries.update(id, { content: '둘' })
    await b.sync()
    await a.sync()
    expect(a.core.entries.require(id)).toMatchObject({ content: '둘', ...time })
    await settle(b, a)
    b.core.entries.update(id, { content: '셋' })
    await settle(b, a)
    for (const p of [a, b]) expect(p.core.entries.require(id)).toMatchObject({ content: '셋', ...time })
    expect(a.core.entries.list()).toHaveLength(1)
    for (const p of [a, b]) expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
  })
  it('올린 뒤 아무것도 고치지 않아도 빠졌던 시간이 채워지고, 한 번만 다시 올린다', async () => {
    const { a, b, id } = await start()
    const plain = a.add('시간 없는 기록')
    await a.sync()
    await b.sync()
    expect((await a.sync()).sent).toBe(1)
    await b.sync()
    expect(b.core.entries.require(id)).toMatchObject(time)
    expect(b.core.entries.require(plain)).toMatchObject({ startTime: null })
    for (let i = 0; i < 2; i++) for (const p of [a, b]) expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
    expect(b.dump()).toEqual(a.dump())
  })
  it('양쪽에서 본문을 고친 채로 올려도 두 본문이 합쳐지고 시간이 남는다', async () => {
    for (const [first, sync] of [['맥', '맥'], ['맥', '회사'], ['회사', '맥'], ['회사', '회사']]) {
      const shared = join(root, 'shared')
      const { a, b, id } = await start()
      const edit = { 맥: () => a.core.entries.update(id, { content: '가 (맥)\n나\n다' }), 회사: () => b.core.entries.update(id, { content: '가\n나\n다 (회사)' }) }
      edit[first as '맥']()
      clock += 60_000
      await (first === '맥' ? a : b).engine.commit()
      edit[first === '맥' ? '회사' : '맥']()
      await settle(...(sync === '맥' ? [a, b] : [b, a]))
      for (const p of [a, b]) expect(p.core.entries.require(id), `먼저 고침: ${first}, 먼저 맞춤: ${sync}`).toMatchObject({ content: '가 (맥)\n나\n다 (회사)', ...time })
      expect(a.core.entries.list()).toHaveLength(1)
      for (const p of [a, b]) expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
      for (const c of open.splice(0)) c.close()
      rmSync(shared, { recursive: true })
      for (const n of ['맥', '회사']) rmSync(join(root, n), { recursive: true })
    }
  })
  it('시간을 일부러 지우면 상대에서도 지워진다', async () => {
    const { a, b, id } = await start()
    await settle(b, a)
    b.core.entries.update(id, { startTime: null })
    await settle(b, a)
    b.core.entries.update(id, { content: '지운 뒤에 고침' })
    await settle(b, a)
    for (const p of [a, b]) expect(p.core.entries.require(id)).toMatchObject({ content: '지운 뒤에 고침', startTime: null, endTime: null })
    // 다시 정한 것도 전한다
    a.core.entries.update(id, { startTime: '09:00' })
    await settle(a, b)
    expect(b.core.entries.require(id)).toMatchObject({ startTime: '09:00' })
  })
  it('시간을 모르는 컴퓨터가 고친 뒤에 새로 이은 컴퓨터도 시간을 받는다', async () => {
    const { a, b, id } = await start()
    b.core.entries.update(id, { content: '회사에서 고침' })
    await b.sync()
    await a.sync()
    const c = await Pc.start('노트북')
    await c.sync()
    expect(c.core.entries.require(id)).toMatchObject({ content: '회사에서 고침', ...time })
    await settle(a, b, c)
    expect(b.dump()).toEqual(a.dump())
    expect(c.dump()).toEqual(a.dump())
    for (const p of [a, b, c]) expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
  })
})

describe('세 대를 각자 다른 때에 올린다', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('시간을 모르는 버전과 뒤섞여 고쳐도 시간과 쓴 글이 남는다 (%i)', async (start) => {
    let seed = start * 7919
    const rand = (n: number): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
    const pcs = [await Pc.start('맥'), await Pc.start('회사'), await Pc.start('노트북')]
    const old = new Set([pcs[1]!, pcs[2]!])
    const sync = async (pc: Pc): Promise<void> => {
      await pc.sync()
      if (old.has(pc)) forgetTime(pc)
    }
    const times = new Map(Array.from({ length: 6 }, (_, i) => [pcs[0]!.add(`회의 ${i}`, '가\n나\n다'), null as string | null]))
    const ids = [...times.keys()]
    const words: string[] = []
    for (let step = 0; step < 160; step++) {
      const pc = pcs[rand(3)]!
      const id = ids[rand(ids.length)]!
      const op = rand(12)
      if (op < 5 && pc.core.entries.get(id)) {
        const lines = pc.body(id)!.split('\n')
        lines.splice(rand(lines.length + 1), 0, `글${step}`)
        pc.core.entries.update(id, { content: lines.join('\n') })
        words.push(`글${step}`)
      } else if (op < 7) {
        const time = `${String(8 + rand(10)).padStart(2, '0')}:00`
        pcs[0]!.core.entries.update(id, { startTime: time })
        times.set(id, time)
      } else if (op === 7 && step > 60) old.delete(pc)
      else await sync(pc)
    }
    old.clear()
    for (let i = 0; i < 4; i++) await settle(...pcs)
    for (const [id, time] of times) for (const p of pcs) expect(p.core.entries.require(id).startTime).toBe(time)
    for (const p of pcs) {
      expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
      expect(p.dump()).toEqual(pcs[0]!.dump())
    }
    const everywhere = pcs.flatMap((p) => p.core.db.all<{ c: string }>('SELECT content AS c FROM entries UNION ALL SELECT content FROM snapshots').map((r) => r.c)).join('\n')
    for (const w of words) expect(everywhere).toMatch(new RegExp(`${w}(?!\\d)`))
  })
})

describe('폴더가 온전하지 않을 때', () => {
  it('덜 도착한 묶음은 건너뛰었다가 다시 읽는다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('기록', '본문')
    await a.sync()
    const items = join(root, 'shared', 'devices', a.device, 'items')
    const file = join(items, readdirSync(items)[0]!)
    const full = readFileSync(file)
    writeFileSync(file, full.subarray(0, full.length - 20))
    expect(await b.sync()).toMatchObject({ waiting: true })
    expect(b.body(id)).toBeUndefined()
    writeFileSync(file, full)
    expect(await b.sync()).toMatchObject({ waiting: false })
    expect(b.body(id)).toBe('본문')
  })
  it('첨부 파일이 늦게 오면 기록부터 받고 파일은 나중에 채운다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('기록')
    a.core.attachments.addBytes(id, new Uint8Array([1, 2]), 'a.bin', '')
    await a.sync()
    const files = join(root, 'shared', 'devices', a.device, 'files')
    renameSync(files, join(root, 'late'))
    expect(await b.sync()).toMatchObject({ waiting: true })
    expect(b.core.entries.get(id)).not.toBeNull()
    expect(b.core.attachments.list(id)).toHaveLength(0)
    renameSync(join(root, 'late'), files)
    expect(await b.sync()).toMatchObject({ waiting: false })
    expect(b.core.attachments.list(id)[0]!.url).not.toBeNull()
  })
  it('폴더가 연결되지 않으면 만들지 않고 알리며, 그동안의 수정은 나중에 올린다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    await settle(a, b)
    renameSync(join(root, 'shared'), join(root, 'gone'))
    const id = a.add('끊긴 동안 쓴 기록')
    await expect(a.sync()).rejects.toThrow('찾을 수 없습니다')
    expect(existsSync(join(root, 'shared'))).toBe(false)
    renameSync(join(root, 'gone'), join(root, 'shared'))
    await settle(a, b)
    expect(b.core.entries.get(id)).not.toBeNull()
  })
  it('올린 파일이나 다른 컴퓨터의 자리가 지워지면 다시 채운다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const ids = [a.add('가'), b.add('나')]
    await settle(a, b)
    rmSync(join(root, 'shared', 'devices', a.device), { recursive: true })
    rmSync(join(root, 'shared', 'devices', b.device), { recursive: true })
    await a.sync()
    const c = await Pc.start('노트북')
    await c.sync()
    for (const id of ids) expect(c.core.entries.get(id)).not.toBeNull()
  })
  it('폴더 밖을 가리키는 첨부 경로는 쓰지 않는다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const id = a.add('기록')
    a.core.attachments.addBytes(id, new Uint8Array([1]), 'a.bin', '')
    await a.sync()
    const sha = JSON.parse(a.core.db.get("SELECT fields FROM sync_state WHERE kind='attachment'")!['fields'])['sha'] as string
    await a.folder.writeBatch(99, [{ kind: 'entry', id: '../../..', version: { ffffffffffff: 1 }, at: '2026', fields: null }, { kind: 'attachment', id: 'evil', version: { ffffffffffff: 1 }, at: '2026', fields: { entry: id, name: 'x', path: '../../evil.txt', type: '', size: 1, sha } }])
    await a.folder.writeHead({ name: '맥', platform: 'test', live: [99], at: '2026', knows: 1 })
    await b.sync()
    expect(existsSync(join(root, 'evil.txt'))).toBe(false)
    expect(b.core.db.get("SELECT 1 AS x FROM attachments WHERE id='evil'")).toBeUndefined()
    expect(b.store.get('entry', '../../..')).toBeNull()
  })
  it('묶음이 많아지면 다시 묶어 파일 수를 줄인다', async () => {
    const [a, b] = [await Pc.start('맥'), await Pc.start('회사')]
    const ids: string[] = []
    for (let i = 0; i < 60; i++) {
      ids.push(a.add(`기록 ${i}`))
      await a.sync()
    }
    expect((await a.folder.ownBatches()).size).toBeLessThanOrEqual(42)
    await b.sync()
    expect(b.core.entries.list()).toHaveLength(60)
  })
})

describe('무작위 사용', () => {
  it.each([1, 2, 3, 4, 5, 6])('컴퓨터 세 대가 뒤섞여 고치고 맞춰도 결국 같아지고 쓴 글이 남는다 (%i)', async (start) => {
    let seed = start * 7919
    const rand = (n: number): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
    const pcs = [await Pc.start('가'), await Pc.start('나'), await Pc.start('다')]
    const today = '2026-12-22'
    const written = new Set<string>()
    let n = 0
    for (let step = 0; step < 150; step++) {
      const pc = pcs[rand(3)]!
      const list = pc.core.entries.list()
      const e = list[rand(list.length || 1)]
      const op = rand(12)
      const word = `글${start}-${n++}`
      if (op < 2 || !e) { pc.add(word, `${word}\n둘째 줄\n셋째 줄`); written.add(word) }
      else if (op < 6) {
        const lines = pc.body(e.id)!.split('\n')
        // 줄을 더하기만 하므로 쓴 글은 어디엔가 남아 있어야 한다
        if (rand(4)) lines.splice(rand(lines.length + 1), 0, word)
        else lines[rand(lines.length)] += ` ${word}`
        pc.core.entries.update(e.id, { content: lines.join('\n') })
        written.add(word)
      } else if (op === 6) pc.core.entries.update(e.id, { tags: [`태그${rand(4)}`], isFavorite: !!rand(2) })
      else if (op === 7) pc.core.entries.update(e.id, { projectId: pc.core.projects.create({ name: `프로젝트${n}` }).id, parentId: list[rand(list.length)]!.id === e.id ? null : e.parentId })
      else if (op === 8 && !pc.core.entries.get(todayId(today))) pc.core.entries.create({ ...todaySeed(today), id: todayId(today), entryDate: today })
      else await pc.sync()
    }
    for (let i = 0; i < 4; i++) await settle(...pcs)
    expect(pcs[1]!.dump()).toEqual(pcs[0]!.dump())
    expect(pcs[2]!.dump()).toEqual(pcs[0]!.dump())
    for (const p of pcs) expect(await p.sync()).toMatchObject({ received: 0, sent: 0 })
    const { db } = pcs[0]!.core
    const everywhere = pcs.flatMap((p) => p.core.db.all<{ c: string }>('SELECT content AS c FROM entries UNION ALL SELECT content FROM snapshots').map((r) => r.c)).join('\n')
    for (const w of written) expect(everywhere).toMatch(new RegExp(`${w}(?!\\d)`))
    expect(db.all('PRAGMA foreign_key_check')).toEqual([])
    expect(db.get('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' })
  })
})

it('끄면 동기화용 표와 트리거가 남지 않는다', async () => {
  const a = await Pc.start('맥')
  a.add('기록')
  await a.sync()
  a.store.remove()
  expect(a.core.db.all("SELECT name FROM sqlite_master WHERE name LIKE 'sync%' OR name LIKE '%sync_%'")).toEqual([])
  mkdirSync(join(root, 'x'), { recursive: true })
  expect(a.core.entries.list()).toHaveLength(1)
})
