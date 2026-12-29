import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { Sqlite } from '../../../src/main/db/sqlite'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'
import { writeZip } from '../../../src/main/services/data/zip'
import type { BackupEntry } from '../../../src/shared/types'
import { CONTENT_1, IDS } from '../../legacy-fixture'
import { dump, fts, openCore, PNG, service, tempDir, tree } from './helpers'

const day = new Date(2026, 11, 20, 9)
const states = (l: BackupEntry[]): Record<string, string> => Object.fromEntries(l.map((e) => [e.title, e.state]))
const row = (c: Core, id: string): unknown => c.db.get('SELECT * FROM entries WHERE id = ?', [id])
const add = (c: Core, title: string, o: Partial<Parameters<Core['entries']['create']>[0]> = {}): string => c.entries.create({ title, content: `${title} 본문`, entryDate: '2026-12-01', ...o }).id

describe('기록 골라 되살리기', () => {
  it('지금 있는 기록은 그대로 두고, 상태에 따라 되살리거나 사본을 만든다', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: '과제' })
    const def = c.properties.saveDef({ name: '담당', type: 'text', projectId: p.id })
    const gone = add(c, '없앤 기록', { content: '# 회의\n\n- [ ] 보고서 >2026-12-24\n\n찾을낱말', projectId: p.id, tags: ['업무/회의'], isPinned: true })
    c.properties.setValue(gone, def.id, '홍길동')
    c.snapshots.create(gone)
    const child = add(c, '하위 기록', { parentId: gone })
    const trashed = add(c, '버린 기록', { isPinned: true })
    const changed = add(c, '고친 기록', { tags: ['중요'], content: '공통 문단\n\n예전 내용' })
    const same = add(c, '그대로인 기록')
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    const old = c.entries.get(gone)!

    c.entries.remove([gone, child, trashed])
    c.purge([gone, child])
    c.tags.remove(c.tags.list().find((t) => t.name === '업무/회의')!.id)
    c.entries.update(changed, { content: '공통 문단\n\n새 내용', tags: [] })
    c.entries.update(same, { isFavorite: true })
    const list = await s.entries(zip)
    expect(states(list)).toEqual({ '없앤 기록': 'missing', '하위 기록': 'missing', '버린 기록': 'trashed', '고친 기록': 'changed', '그대로인 기록': 'same' })
    expect(list.find((e) => e.id === gone)).toMatchObject({ project: '과제', date: '2026-12-01', trashed: false })
    expect(await s.entryText(zip, changed)).toBe('공통 문단\n\n예전 내용')

    const before = [trashed, changed, same].map((id) => row(c, id))
    const block = c.blocks.search('공통 문단')[0]!
    const r = await s.restoreEntries(zip, list.map((e) => e.id))
    expect(r).toMatchObject({ lostFiles: 0, lostValues: 0 })
    expect(r.ids).toHaveLength(4)
    expect([trashed, changed, same].map((id) => row(c, id))).toEqual(before)
    // 지금 없는 기록은 원래 id와 모든 값으로 돌아온다
    expect(c.entries.get(gone)).toEqual({ ...old, tags: [expect.objectContaining({ name: '업무/회의' })] })
    expect(c.entries.get(child)!.parentId).toBe(gone)
    expect(c.properties.values([gone])[gone]).toEqual({ [def.id]: '홍길동' })
    expect(c.snapshots.list(gone)).toHaveLength(1)
    expect(c.tasks.list({}).map((t) => t.entryId)).toEqual([gone])
    expect(fts(c, '찾을낱말')).toEqual(['없앤 기록'])
    const byTitle = (t: string): ReturnType<Core['entries']['list']> => c.entries.list().filter((e) => e.title === t)
    expect(byTitle('버린 기록')).toMatchObject([{ isPinned: false, deletedAt: null }])
    const copy = c.entries.list().find((e) => e.title.startsWith('고친 기록 ('))
    expect(copy!.title).toMatch(/^고친 기록 \(백업 \d{4}-\d{2}-\d{2}\)$/)
    expect(copy!.tags.map((t) => t.name)).toEqual(['중요'])
    expect(c.entries.get(copy!.id)!.content).toBe('공통 문단\n\n예전 내용')
    // 문단을 가리키던 링크는 지금 있는 기록에 남는다
    expect(c.blocks.resolve(block.blockId)!.entryId).toBe(changed)
    // 실행 취소는 만든 기록만 휴지통으로 옮긴다
    c.entries.remove(r.ids)
    expect(c.entries.list().map((e) => e.id).sort()).toEqual([changed, same].sort())
  })

  it('같은 것만 고르면 만들지 않고, 닫으면 풀어 둔 파일을 치운다', async () => {
    const c = await openCore()
    const id = add(c, '가')
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    await s.entries(zip)
    await expect(s.restoreEntries(zip, [id])).rejects.toThrow('되살릴 기록이 없습니다')
    expect(c.entries.list()).toHaveLength(1)
    const work = join(c.paths.dataDir, '.snotion-work')
    expect(readdirSync(work)).toHaveLength(1)
    const opening = s.entries(zip)
    await s.closeEntries()
    await opening
    expect(readdirSync(work)).toEqual([])
    await expect(s.entryText(zip, id)).rejects.toThrow('다시 열어')
  })

  it('프로젝트와 속성은 같은 것이나 이름이 같은 것에 넣고, 없으면 비운다', async () => {
    const c = await openCore()
    const [a, b] = [c.projects.create({ name: '남은 과제' }), c.projects.create({ name: '없앨 과제' })]
    const [da, db] = [c.properties.saveDef({ name: '담당', type: 'text', projectId: a.id }), c.properties.saveDef({ name: '금액', type: 'number', projectId: b.id })]
    const [x, y] = [add(c, 'x', { projectId: a.id }), add(c, 'y', { projectId: b.id })]
    c.properties.setValue(x, da.id, '가')
    c.properties.setValue(y, db.id, 3)
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    c.entries.remove([x, y])
    c.purge([x, y])
    // 지웠다가 같은 이름으로 다시 만든 프로젝트와 속성
    c.db.run('DELETE FROM projects')
    const again = c.projects.create({ name: '남은 과제' })
    const def = c.properties.saveDef({ name: '담당', type: 'text', projectId: again.id })
    await s.entries(zip)
    expect(await s.restoreEntries(zip, [x, y])).toMatchObject({ lostValues: 1 })
    expect([c.entries.get(x)!.projectId, c.entries.get(y)!.projectId]).toEqual([again.id, null])
    expect(c.properties.values([x])[x]).toEqual({ [def.id]: '가' })
    expect(c.projects.list()).toHaveLength(1)
  })
})

describe('본문은 같고 태그나 속성만 다른 기록', () => {
  const differs = (l: BackupEntry[]): Record<string, unknown> => Object.fromEntries(l.map((e) => [e.title, e.state === 'changed' ? e.differs : e.state]))
  it('무엇이 다른지 알리고, 사본에 백업 때의 값을 넣는다', async () => {
    const c = await openCore()
    const [p, other] = [c.projects.create({ name: '과제' }), c.projects.create({ name: '다른 과제' })]
    const def = c.properties.saveDef({ name: '담당', type: 'text', projectId: null })
    const ids = ['태그', '프로젝트', '상태', '우선순위', '아이콘', '속성', '여럿', '그대로'].map((t) => {
      const id = add(c, t, { projectId: p.id, tags: ['업무/회의', '중요'], status: 'Waiting', priority: 'High', icon: '📌' })
      c.properties.setValue(id, def.id, '홍길동')
      return id
    })
    const [tag, project, status, priority, icon, value, many, same] = ids as [string, string, string, string, string, string, string, string]
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    c.entries.update(tag, { tags: ['중요', '새 태그'] })
    c.entries.update(project, { projectId: other.id })
    c.entries.update(status, { status: 'Done' })
    c.entries.update(priority, { priority: 'Low' })
    c.entries.update(icon, { icon: null })
    c.properties.setValue(value, def.id, null)
    c.entries.update(many, { tags: [], content: '새 내용' })
    c.properties.setValue(many, def.id, '성춘향')
    c.entries.update(same, { isFavorite: true, isPinned: true })
    // 이름만 바뀐 태그는 같은 태그다
    c.tags.update(c.tags.list().find((t) => t.name === '중요')!.id, { name: '아주 중요' })

    const list = await s.entries(zip)
    expect(differs(list)).toEqual({ 태그: ['tags'], 프로젝트: ['project'], 상태: ['status'], 우선순위: ['priority'], 아이콘: ['icon'], 속성: ['properties'], 여럿: ['content', 'tags', 'properties'], 그대로: 'same' })
    const before = ids.map((id) => row(c, id))
    const r = await s.restoreEntries(zip, ids)
    expect(r.ids).toHaveLength(7)
    expect(ids.map((id) => row(c, id))).toEqual(before)
    for (const id of r.ids) {
      const e = c.entries.get(id)!
      expect(e.title).toMatch(/ \(백업 \d{4}-\d{2}-\d{2}\)$/)
      expect(e).toMatchObject({ projectId: p.id, status: 'Waiting', priority: 'High', icon: '📌' })
      expect(e.tags.map((t) => t.name)).toEqual(['아주 중요', '업무/회의'])
      expect(c.properties.values([id])[id]).toEqual({ [def.id]: '홍길동' })
    }
  })
  it('되살릴 수 없거나 백업에 없는 값은 다르다고 하지 않는다', async () => {
    const c = await openCore()
    const p = c.projects.create({ name: '없앨 과제' })
    const def = c.properties.saveDef({ name: '금액', type: 'number', projectId: p.id })
    const id = add(c, '기록', { projectId: p.id })
    c.properties.setValue(id, def.id, 3)
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    c.projects.remove(p.id)
    expect(differs(await s.entries(zip))).toEqual({ 기록: 'same' })

    // 속성 표가 생기기 전의 구버전 데이터베이스
    const old = join(tempDir(), '예전.db')
    c.db.run('VACUUM INTO ?', [old])
    const db = new Sqlite(old)
    db.exec("DROP TABLE property_values; DROP TABLE property_defs; ALTER TABLE entries DROP COLUMN icon; DELETE FROM app_settings WHERE key = 'v5_schema_version'")
    db.close()
    const now = c.properties.saveDef({ name: '담당', type: 'text', projectId: null })
    c.properties.setValue(id, now.id, '홍길동')
    c.entries.update(id, { icon: '📌' })
    expect(differs(await s.entries(old))).toEqual({ 기록: 'same' })
    c.entries.update(id, { status: 'Done' })
    expect(differs(await s.entries(old))).toEqual({ 기록: ['status'] })
  })
})

describe('첨부', () => {
  it('백업에 든 파일을 함께 되살리고, 사본의 본문은 새 파일을 가리킨다', async () => {
    const c = await openCore()
    const [gone, changed] = [add(c, '없앤 기록'), add(c, '고친 기록')]
    for (const id of [gone, changed]) {
      c.attachments.addBytes(id, PNG, '그림 1.png', 'image/png')
      c.entries.update(id, { content: `![그림](${id}/${encodeURIComponent('그림 1.png')})\n\nC:\\data\\attachments\\${id}\\그림 1.png` })
    }
    // 복제한 기록은 원래 기록의 파일을 가리킨다
    const borrowed = add(c, '빌린 기록', { content: `![그림](${gone}/그림 1.png)` })
    const s = service(c)
    const zip = join(tempDir(), 'full.zip')
    await s.create(zip)
    c.entries.remove([gone, borrowed])
    c.purge([borrowed])
    c.purge([gone])
    expect(existsSync(join(c.paths.attachments, gone))).toBe(false)
    // 같은 이름의 다른 파일이 그 자리에 있어도 덮어쓰지 않는다
    mkdirSync(join(c.paths.attachments, gone))
    writeFileSync(join(c.paths.attachments, gone, '그림 1.png'), '다른 파일')
    c.attachments.remove(c.attachments.list(changed)[0]!.id)
    c.entries.update(changed, { content: '그림을 지웠다' })
    const before = tree(c.paths.attachments)

    await s.entries(zip)
    const r = await s.restoreEntries(zip, [gone, changed])
    expect(r).toMatchObject({ lostFiles: 0 })
    const [a] = c.attachments.list(gone)
    expect(a).toMatchObject({ fileName: '그림 1.png', ref: `${gone}/그림 1_1.png` })
    expect(c.entries.get(gone)!.content).toBe(`![그림](${gone}/${encodeURIComponent('그림 1_1.png')})\n\nC:\\data\\attachments\\${gone}\\그림 1_1.png`)
    const copy = r.ids.find((id) => id !== gone)!
    expect(c.attachments.list(copy)[0]!.ref).toBe(`${copy}/그림 1.png`)
    expect(c.entries.get(copy)!.content).toBe(`![그림](${copy}/${encodeURIComponent('그림 1.png')})\n\nC:\\data\\attachments\\${copy}\\그림 1.png`)
    for (const id of [gone, copy]) expect(readFileSync(c.attachments.resolvePath(c.attachments.list(id)[0]!.filePath, id)!)).toEqual(PNG)
    expect(tree(c.paths.attachments)).toMatchObject(before)

    await s.entries(zip)
    await s.restoreEntries(zip, [borrowed])
    expect(c.attachments.resolvePath(`${gone}/그림 1.png`)).not.toBeNull()
  })

  it('첨부가 빠진 백업이면 지금 있는 파일을 쓰고, 없는 것은 센다', async () => {
    const c = await openCore()
    const [gone, changed] = [add(c, '없앤 기록'), add(c, '고친 기록')]
    for (const id of [gone, changed]) c.attachments.addBytes(id, PNG, 'a.png', 'image/png')
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    c.entries.remove([gone])
    c.purge([gone])
    c.entries.update(changed, { content: '새 내용' })
    await s.entries(zip)
    const r = await s.restoreEntries(zip, [gone, changed])
    expect(r.lostFiles).toBe(1)
    expect(c.attachments.list(gone)).toEqual([])
    const copy = r.ids.find((id) => id !== gone)!
    expect(c.attachments.list(copy)[0]!.ref).toBe(`${copy}/a.png`)
  })

  it('중간에 실패하면 기록도 파일도 남기지 않는다', async () => {
    const c = await openCore()
    const ids = ['가', '나'].map((t) => add(c, t, { tags: [t] }))
    for (const id of ids) c.attachments.addBytes(id, PNG, 'a.png', 'image/png')
    const s = service(c)
    const zip = join(tempDir(), 'full.zip')
    await s.create(zip)
    c.entries.update(ids[0]!, { content: '새 내용' })
    c.entries.remove([ids[1]!])
    c.purge([ids[1]!])
    c.db.exec("CREATE TRIGGER boom BEFORE INSERT ON attachments WHEN (SELECT COUNT(*) FROM attachments) >= 2 BEGIN SELECT RAISE(ABORT, '흉내 낸 실패'); END")
    const before = [dump(c), tree(c.paths.attachments), readdirSync(c.paths.attachments)]
    await s.entries(zip)
    await expect(s.restoreEntries(zip, ids)).rejects.toThrow('흉내 낸 실패')
    expect([dump(c), tree(c.paths.attachments), readdirSync(c.paths.attachments)]).toEqual(before)
    // 까닭이 없어지면 같은 창에서 다시 할 수 있다
    c.db.exec('DROP TRIGGER boom')
    expect((await s.restoreEntries(zip, ids)).ids).toHaveLength(2)
  })
})

describe('여러 형식', () => {
  it('데이터베이스 사본과 나눈 백업에서도 되살린다', async () => {
    const c = await openCore()
    const id = add(c, '없앤 기록')
    c.attachments.addBytes(id, randomBytes(1_500_000), '큰 파일.bin', '')
    c.settings.setMany({ backup_split_size_mb: '1' })
    const s = service(c)
    const split = (await s.create(join(tempDir(), 'big.zip'))).path
    expect(split).toMatch(/\.part001$/)
    const db = join(c.paths.autoBackups, 'Migration', 'pre_v5_20261201_090000.db')
    mkdirSync(join(db, '..'), { recursive: true })
    c.db.run('VACUUM INTO ?', [db])
    for (const [path, files] of [[split, 1], [db, 0]] as const) {
      c.entries.remove([id])
      c.purge([id])
      expect(states(await s.entries(path))).toEqual({ '없앤 기록': 'missing' })
      expect(await s.restoreEntries(path, [id])).toMatchObject({ ids: [id], lostFiles: 1 - files })
      expect(c.attachments.list(id)).toHaveLength(files)
    }
  })

  it('구버전 백업 ZIP에서도 첨부까지 되살린다', async () => {
    const zip = join(tempDir(), 'SNotion_Backup_20260410.zip')
    const note = (id: string, title: string, body: string): string => `\uFEFF---\r\nid: ${id}\r\ntitle: "${title}"\r\ndate: 2026-04-08\r\nproject: "ORB 업무"\r\ntags: ["업무/회의"]\r\nword_count: 3\r\n---\r\n\r\n${body}`
    await writeZip(zip, [
      { name: 'projects/ORB 업무/2026-04-08_주간 회의.md', data: note(IDS.e1, '주간 회의', CONTENT_1) },
      { name: 'projects/ORB 업무/2026-04-08_메모.md', data: note(IDS.e2, '메모', '예전 메모') },
      { name: `attachments/${IDS.e1}/그림 1.png`, data: PNG },
      { name: 'metadata.json', data: JSON.stringify({ exported_at: '2026-04-10T09:00:00+09:00', version: '2', projects: [{ Id: IDS.projA, Name: 'ORB 업무', Color: '#EF4444', ParentId: null }], tags: [{ Id: IDS.tag, Name: '업무/회의', Color: '#3B82F6' }] }) }
    ], null)
    const c = await openCore()
    const p = c.projects.create({ name: 'ORB 업무' })
    const s = service(c)
    expect(states(await s.entries(zip))).toEqual({ '주간 회의': 'missing', '메모': 'missing' })
    const r = await s.restoreEntries(zip, [IDS.e1])
    expect(r).toEqual({ ids: [IDS.e1], lostFiles: 0, lostValues: 0 })
    expect(c.entries.get(IDS.e1)).toMatchObject({ title: '주간 회의', projectId: p.id, deletedAt: null })
    expect(c.entries.get(IDS.e1)!.tags.map((x) => x.name)).toEqual(['업무/회의'])
    expect(readFileSync(c.attachments.resolvePath(c.attachments.list(IDS.e1)[0]!.filePath, IDS.e1)!)).toEqual(PNG)
    expect(c.entries.list()).toHaveLength(1)
    // ZIP에 없는 상태나 아이콘은 견주지 않는다
    c.entries.update(IDS.e1, { status: 'Done', icon: '📌' })
    expect(states(await s.entries(zip))['주간 회의']).toBe('same')
    c.entries.update(IDS.e1, { tags: [] })
    expect((await s.entries(zip)).find((e) => e.id === IDS.e1)).toMatchObject({ state: 'changed', differs: ['tags'] })
  })

  it('기록 1만 개도 금방 견준다', async () => {
    const c = await openCore()
    c.db.tx(() => { for (let i = 0; i < 10_000; i++) c.db.run("INSERT INTO entries (id,title,content,entry_date) VALUES (?,?,?,'2026-01-01')", [`id-${i}`, `기록 ${i}`, '본문 '.repeat(300)]) })
    const s = service(c)
    const zip = (await s.startupSafety(day))!
    c.db.run("UPDATE entries SET content = content || '!' WHERE rowid % 2")
    const t = performance.now()
    const list = await s.entries(zip)
    expect(performance.now() - t).toBeLessThan(8000)
    expect(list.filter((e) => e.state === 'changed')).toHaveLength(5000)
    expect((await s.restoreEntries(zip, list.map((e) => e.id))).ids).toHaveLength(5000)
  }, 30_000)
})

describe('두 컴퓨터 맞추기', () => {
  it('영구 삭제까지 전한 기록을 되살려도 다른 컴퓨터에 그대로 전해진다', async () => {
    const shared = join(tempDir(), 'shared')
    let clock = Date.parse('2026-12-22T00:00:00Z')
    const pc = async (name: string, device: string): Promise<{ c: Core; store: SyncStore; sync: () => Promise<unknown> }> => {
      const c = await openCore()
      const store = new SyncStore(c)
      const folder = new SyncFolder(shared, device)
      const engine = new SyncEngine(c, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
      const mark = await folder.create()
      store.setup('t')
      return { c, store, sync: () => engine.run(mark) }
    }
    const [a, b] = [await pc('맥', 'aaaaaaaaaaaa'), await pc('회사', 'bbbbbbbbbbbb')]
    const settle = async (): Promise<void> => { for (let i = 0; i < 3; i++) for (const p of [a, b]) await p.sync() }
    const [gone, changed] = [add(a.c, '없앤 기록', { tags: ['업무'] }), add(a.c, '고친 기록')]
    a.c.attachments.addBytes(gone, PNG, 'a.png', 'image/png')
    a.c.entries.update(gone, { content: `![](${gone}/a.png)` })
    await settle()
    const s = service(a.c)
    const zip = join(tempDir(), 'full.zip')
    await s.create(zip)
    b.c.entries.remove([gone])
    b.c.purge([gone])
    b.c.entries.update(changed, { content: '회사에서 고침' })
    await settle()
    expect(a.c.entries.get(gone)).toBeNull()

    await s.entries(zip)
    const r = await s.restoreEntries(zip, [gone, changed])
    expect(a.store.pending()).toBeGreaterThan(0)
    await settle()
    for (const id of r.ids) {
      expect(b.c.entries.get(id)).toMatchObject({ content: a.c.entries.get(id)!.content, deletedAt: null })
      expect(a.c.entries.get(id)).not.toBeNull()
    }
    expect(b.c.entries.get(gone)!.tags.map((t) => t.name)).toEqual(['업무'])
    const [file] = b.c.attachments.list(gone)
    expect(readFileSync(b.c.attachments.resolvePath(file!.filePath, gone)!)).toEqual(PNG)
    expect(b.c.entries.get(changed)!.content).toBe('회사에서 고침')
    // 실행 취소도 전해진다
    a.c.entries.remove(r.ids)
    await settle()
    expect(b.c.entries.list().map((e) => e.id)).toEqual([changed])
    expect(a.store.pending()).toBe(0)
  })
})
