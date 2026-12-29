import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../src/main/core'
import { DataPaths } from '../../src/main/db/paths'
import { SnapshotRepo, surplus } from '../../src/main/repos/misc'
import { parseQuery } from '../../src/main/repos/search'
import { countWords, derive, isoWeek, localDate, resolveTemplate } from '../../src/shared/text'
import { CONTENT_1, createLegacyData, IDS } from '../legacy-fixture'

let dir: string
let core: Core | undefined
const open = async (): Promise<Core> => (core = await Core.open(new DataPaths('', dir), { userName: 'tester' }))
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-')) })
afterEach(() => { core?.close(); core = undefined; rmSync(dir, { recursive: true, force: true }) })

describe('구버전 데이터 호환', () => {
  it('기존 DB를 열어도 본문·속성·관계가 그대로다', async () => {
    createLegacyData(dir)
    const c = await open()
    const e = c.entries.require(IDS.e1)
    expect(e.content).toBe(CONTENT_1)
    expect(e).toMatchObject({ title: '주간 회의', status: 'Waiting', priority: 'High', isPinned: true, icon: '📋', wordGoal: 500, projectId: IDS.projA, taskTotal: 2, taskDone: 1 })
    expect(e.tags.map((t) => t.name)).toEqual(['업무/회의'])
    expect(c.entries.counts()).toMatchObject({ all: 2, favorite: 1, archived: 1, trash: 1, unassigned: 1 })
    expect(c.settings.all()).toMatchObject({ theme: 'Nord', shortcut_new_entry: 'Ctrl+Shift+Y', schema_version: '1' })
    expect(c.snapshots.list(IDS.e1)[0]!.content).toBe('# 이전 내용')
    expect(c.snippets.all()).toEqual({ sig: '홍길동 드림 {date}' })
    expect(c.smartFolderEntries('sf-1').map((x) => x.id)).toEqual([IDS.e1])
    expect(new Date(c.reminders.list()[0]!.remindAt).getHours()).toBe(9)
  })
  it('최초 변환 전에 원본을 백업하고, 두 번째부터는 만들지 않는다', async () => {
    createLegacyData(dir)
    ;(await open()).close()
    const mig = join(dir, 'AutoBackups', 'Migration')
    const backups = (): string[] => readdirSync(mig).filter((f) => f.endsWith('.db'))
    expect(backups()).toHaveLength(1)
    const old = new DatabaseSync(join(mig, backups()[0]!), { readOnly: true })
    expect(old.prepare('PRAGMA table_info(entries)').all().some((r) => r['name'] === 'cover')).toBe(false)
    expect(old.prepare('SELECT COUNT(*) AS n FROM entries').get()!['n']).toBe(4)
    old.close()
    await open()
    expect(backups()).toHaveLength(1)
  })
  it('v5가 연 뒤에도 구버전 앱의 시작 구문과 쓰기가 성공한다', async () => {
    createLegacyData(dir)
    ;(await open()).close()
    core = undefined
    const { readFileSync } = await import('node:fs')
    const db = new DatabaseSync(join(dir, 'snotion.db'))
    db.exec(readFileSync(new URL('../../src/main/db/legacy-schema.sql', import.meta.url), 'utf8'))
    db.prepare('INSERT INTO entries (id,title,content,entry_date,project_id,is_pinned,is_favorite,is_archived,word_count,word_goal,icon,status,priority) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run('old-app', '구버전 작성', '새 내용입니다', '2026-05-01', null, 0, 0, 0, 2, null, null, 'Active', 'Normal')
    db.prepare("UPDATE entries SET content = '고친 내용', title='구버전 수정' WHERE id = 'old-app'").run()
    expect(db.prepare("SELECT rowid FROM entries_fts WHERE entries_fts MATCH '\"고친\"*'").all()).toHaveLength(1)
    db.close()
    expect((await open()).entries.require('old-app')).toMatchObject({ title: '구버전 수정', parentId: null })
  })
  it('컬럼이 부족한 초기 버전 DB도 연다', async () => {
    createLegacyData(dir, { ancient: true })
    const c = await open()
    expect(c.entries.list()[0]).toMatchObject({ title: '옛 기록', isFavorite: false, status: 'Active' })
    c.search.rebuild()
    expect(c.search.query({ text: '본문' })).toHaveLength(1)
  })
  it('지운 기본 템플릿은 두 번째 실행부터 되살아나지 않는다', async () => {
    let c = await open()
    c.templates.remove('tpl-idea')
    c.close()
    c = await open()
    expect(c.templates.list().some((t) => t.id === 'tpl-idea')).toBe(false)
    expect(c.templates.list().length).toBeGreaterThan(10)
  })
  it('Windows 절대경로 첨부를 현재 폴더의 파일로 해석하고 폴더 밖은 거부한다', async () => {
    createLegacyData(dir)
    const c = await open()
    const [a] = c.attachments.list(IDS.e1)
    expect(a!.url).toBe(`snotion-file://local/${IDS.e1}/${encodeURIComponent('그림 1.png')}`)
    expect(a!.ref).toBe(`${IDS.e1}/그림 1.png`)
    const file = join(dir, 'attachments', IDS.e1, '그림 1.png')
    for (const r of [a!.ref, `<${a!.ref}>`, `attachments/${a!.ref}`, `${a!.filePath}#snotion-width=320`, `${a!.filePath} =300x`, `file:///C:/x/attachments/${IDS.e1}/%EA%B7%B8%EB%A6%BC%201.png`]) expect(c.attachments.resolvePath(r), r).toBe(file)
    const img = c.entries.require(IDS.e1).firstImage!
    expect(c.attachments.resolvePath(img)).toBe(join(dir, 'attachments', IDS.e1, '그림 1.png'))
    expect(c.attachments.resolvePath('그림 1.png'.normalize('NFD'), IDS.e1)).not.toBeNull()
    expect(c.attachments.resolvePath('attachments/../snotion.db')).toBeNull()
    expect(c.attachments.resolvePath(join(dir, 'snotion.db'))).toBeNull()
    expect(c.attachments.fromUrl('snotion-file://local/..%2Fsnotion.db')).toBeNull()
  })
})

describe('기록', () => {
  it('바뀐 필드만 저장하므로 태그가 유지되고, 고정은 수정일을 바꾸지 않는다', async () => {
    createLegacyData(dir)
    const c = await open()
    const before = c.entries.require(IDS.e1)
    await new Promise((r) => setTimeout(r, 5))
    const pinned = c.entries.update(IDS.e1, { isPinned: false })
    expect(pinned.updatedAt).toBe(before.updatedAt)
    const edited = c.entries.update(IDS.e1, { content: '새 본문 셋' })
    expect(edited.tags).toHaveLength(1)
    expect(edited.updatedAt > before.updatedAt).toBe(true)
    expect(edited.wordCount).toBe(3)
    expect(c.tasks.list({ includeDone: true })).toHaveLength(0)
  })
  it('할 일 완료를 본문에 반영하고 CRLF를 보존한다', async () => {
    createLegacyData(dir)
    const c = await open()
    c.entries.update(IDS.e1, { content: `${CONTENT_1} ` })
    const t = c.tasks.list()[0]!
    c.toggleTask(t.id, true)
    expect(c.entries.require(IDS.e1).content).toBe(`${CONTENT_1} `.replace('- [ ] 보고서 작성', `- [x] 보고서 작성 ✅ ${localDate()}`))
    expect(c.tasks.list()).toHaveLength(0)
    expect(c.tasks.list({ includeDone: true }).some((x) => x.id === t.id)).toBe(true)
  })
  it('휴지통에 있는 기록만 영구 삭제하고 첨부 폴더를 정리한다', async () => {
    createLegacyData(dir)
    const c = await open()
    c.purge([IDS.e1])
    expect(c.entries.get(IDS.e1)).not.toBeNull()
    c.entries.remove([IDS.e1])
    c.purge([IDS.e1])
    expect(c.entries.get(IDS.e1)).toBeNull()
    expect(existsSync(join(dir, 'attachments', IDS.e1))).toBe(false)
    expect(existsSync(join(dir, 'attachments'))).toBe(true)
  })
  it('복제본이 참조하는 첨부 폴더는 원본을 영구 삭제해도 남긴다', async () => {
    createLegacyData(dir)
    const c = await open()
    c.entries.duplicate(IDS.e1)
    c.entries.remove([IDS.e1])
    c.purge([IDS.e1])
    expect(existsSync(join(dir, 'attachments', IDS.e1, '그림 1.png'))).toBe(true)
  })
  it('커버로만 쓰는 첨부 폴더도 원본을 영구 삭제했을 때 남긴다', async () => {
    const c = await open()
    const a = c.entries.create({ title: '커버' })
    const file = join(dir, 'attachments', a.id, '커버.png')
    mkdirSync(join(dir, 'attachments', a.id), { recursive: true })
    writeFileSync(file, 'x')
    c.entries.update(a.id, { cover: `${a.id}/커버.png` })
    const copy = c.entries.duplicate(a.id)
    c.entries.remove([a.id])
    c.purge([a.id])
    expect(copy.cover).toBe(`${a.id}/커버.png`)
    expect(existsSync(file)).toBe(true)
  })
  it('하위 페이지 순환을 막는다', async () => {
    const c = await open()
    const a = c.entries.create({ title: 'A' })
    const b = c.entries.create({ title: 'B', parentId: a.id })
    expect(() => c.entries.update(a.id, { parentId: b.id })).toThrow()
  })
  it('제목을 바꾸면 위키링크를 함께 바꾼다', async () => {
    const c = await open()
    c.entries.create({ title: '설계' })
    const x = c.entries.create({ title: 'X', content: '[[설계]] [[설계|별칭]] [[설계#절]] [[설계도]]' })
    expect(c.renameReferences('설계', '새 설계')).toMatchObject({ changed: 1, kept: 0, why: null })
    expect(c.entries.require(x.id).content).toBe('[[새 설계]] [[새 설계|별칭]] [[새 설계#절]] [[설계도]]')
  })
  it('스냅샷은 30개까지 보관하고 같은 내용은 중복 저장하지 않는다', async () => {
    const c = await open()
    const e = c.entries.create({ content: '0' })
    for (let i = 1; i <= 35; i++) { c.entries.update(e.id, { content: String(i) }); c.snapshots.create(e.id); c.snapshots.create(e.id) }
    const s = c.snapshots.list(e.id)
    expect(s).toHaveLength(30)
    expect(s[0]!.content).toBe('35')
    expect(c.snapshots.restore(s[29]!.id).content).toBe('6')
  })
  it('편집기의 저장은 본문이 그대로일 때만 쓰고, 덮는 본문을 10분에 하나씩 버전으로 남긴다', async () => {
    const heard: string[] = []
    const c = (core = await Core.open(new DataPaths('', dir), { notify: (scope, ids) => heard.push(`${scope}:${ids?.join()}`) }))
    const { id } = c.entries.create({ title: '회의', content: '처음 >2026-12-30\r\n- [ ] 할 일 >2026-12-30' })
    const first = c.entries.require(id).content
    heard.length = 0
    const versions = (): string[] => c.snapshots.list(id).map((s) => s.content)
    const age = (): void => void c.db.run('UPDATE snapshots SET created_at = ?', [new Date(Date.now() - SnapshotRepo.GAP - 1000).toISOString()])
    expect(c.saveContent(id, first, '둘째')).toMatchObject({ state: 'saved', entry: { id, content: '둘째', wordCount: 1 } })
    expect(heard).toEqual([`content:${id}`])
    expect(c.tasks.list()).toHaveLength(0)
    c.saveContent(id, '둘째', '셋째')
    expect(versions()).toEqual([first])
    age()
    c.saveContent(id, '셋째', '넷째')
    c.saveContent(id, '넷째', '다섯째')
    expect(versions()).toEqual(['셋째', first])
    // 다른 곳에서 바뀌었으면 아무것도 쓰지 않는다
    heard.length = 0
    age()
    expect(c.saveContent(id, '넷째', '내 글')).toEqual({ state: 'conflict', content: '다섯째' })
    expect(c.entries.require(id).content).toBe('다섯째')
    expect(versions()).toHaveLength(2)
    // 이미 같으면 기준이 달라도 저장된 것이다
    const before = c.entries.require(id).updatedAt
    expect(c.saveContent(id, '모르는 기준', '다섯째')).toMatchObject({ state: 'saved', entry: { updatedAt: before } })
    expect(heard).toEqual([])
    expect(c.saveContent('없는 기록', '', '글')).toEqual({ state: 'gone' })
    // 빈 본문은 버전으로 남기지 않는다
    const blank = c.entries.create({ content: ' \n\n ' })
    c.saveContent(blank.id, ' \n\n ', '글')
    expect(c.snapshots.list(blank.id)).toEqual([])
    for (let i = 0; i < 35; i++) { c.db.run('UPDATE snapshots SET created_at = ? WHERE entry_id = ? AND created_at > ?', [new Date(Date.now() - SnapshotRepo.GAP - 1000 - (35 - i)).toISOString(), blank.id, new Date(Date.now() - SnapshotRepo.GAP).toISOString()]); const now = c.entries.require(blank.id).content; c.saveContent(blank.id, now, `글 ${i}`) }
    expect(c.snapshots.list(blank.id)).toHaveLength(SnapshotRepo.MAX)
  })
  it('고르지 않은 글은 본문을 건드리지 않고 버전으로 남긴다', async () => {
    const c = await open()
    const e = c.entries.create({ content: '남의 글' })
    c.keepVersion(e.id, '내 글')
    expect(c.entries.require(e.id)).toMatchObject({ content: '남의 글', updatedAt: e.updatedAt })
    expect(c.snapshots.list(e.id).map((s) => s.content)).toEqual(['내 글'])
    expect(() => c.keepVersion('없는 기록', '글')).toThrow('기록을 찾을 수 없습니다.')
  })
  it('저장한 글을 바로 디스크에 쓴다', async () => {
    const c = await open()
    expect(c.db.get('PRAGMA synchronous')!['synchronous']).toBe(2)
    await c.withClosedDb(() => {})
    expect(c.db.get('PRAGMA synchronous')!['synchronous']).toBe(2)
  })
  it('버전이 넘치면 최근 것과 지난 날의 마지막 것을 남긴다', () => {
    const at = (day: number, hour: number): { createdAt: string } => ({ createdAt: new Date(2026, 0, day, hour).toISOString() })
    // 최근 순서: 20일에 40개, 그 전 19일은 하루 2개
    const list = [...Array.from({ length: 40 }, (_, i) => ({ createdAt: new Date(2026, 0, 20, 23, 59 - i).toISOString() })), ...Array.from({ length: 19 }, (_, i) => [at(19 - i, 18), at(19 - i, 9)]).flat()]
    const kept = list.filter((x) => !surplus(list, 30).includes(x))
    expect(kept).toHaveLength(30)
    expect(kept.slice(0, 15)).toEqual(list.slice(0, 15))
    expect(new Set(kept.map((x) => localDate(new Date(x.createdAt)))).size).toBe(16)
    expect(kept.filter((x) => new Date(x.createdAt).getHours() === 9)).toHaveLength(0)
    expect(surplus(list.slice(0, 30), 30)).toEqual([])
  })
  it('검색에서 낱말을 빼고, 조건을 한글로 쓸 수 있다', async () => {
    expect(parseQuery('회의 -취소 -"내부 공유" 태그:업무 상태:완료 포함:첨부 부터:2026-01-01 -5도')).toMatchObject({ terms: ['회의', '-5도'], not: ['취소', '내부 공유'], tag: '업무', status: 'Done', attachment: true, after: '2026-01-01' })
    expect(parseQuery('참고: 자료')).toMatchObject({ terms: ['참고:', '자료'], not: [] })
    const c = await open()
    c.entries.create({ title: '주간 회의', content: '정상 진행' })
    c.entries.create({ title: '월간 회의', content: '행사 취소' })
    expect(c.search.query({ text: '회의 -취소' }).map((h) => h.title)).toEqual(['주간 회의'])
  })
  it('백링크·그래프가 동작하고 제목이 중복되어도 실패하지 않는다', async () => {
    createLegacyData(dir)
    const c = await open()
    c.entries.create({ title: '주간 회의' })
    expect(c.links.forEntry(IDS.e2).backlinks.map((b) => b.entryId)).toEqual([IDS.e1])
    expect(c.links.forEntry(IDS.e1).outgoing.map((b) => b.entryId)).toEqual([IDS.e2])
    expect(c.links.graph().edges).toEqual([{ source: IDS.e1, target: IDS.e2 }])
    expect(c.links.targets()).toEqual([IDS.e2])
  })
  it('반복 템플릿은 하루 한 번만 실행된다', async () => {
    const c = await open()
    c.recurring.create({ templateId: 'tpl-daily', recurType: 'daily' })
    expect(c.recurring.runDue()).toBe(1)
    expect(c.recurring.runDue()).toBe(0)
    expect(c.entries.list()[0]!.preview).toContain(localDate())
  })
})

describe('검색', () => {
  it('한글 어절 중간도 찾고 연산자를 조합한다', async () => {
    createLegacyData(dir)
    const c = await open()
    const ids = (t: string): string[] => c.search.query({ text: t }).map((h) => h.entryId)
    expect(ids('의록')).toEqual([IDS.e2])
    expect(ids('project:"ORB 업무" tag:업무 status:대기')).toEqual([IDS.e1])
    expect(ids('is:archived')).toEqual([IDS.e3])
    expect(ids('has:attachment')).toEqual([IDS.e1])
    expect(ids('due:2026-04-10')).toEqual([])
    expect(ids('회의')[0]).toBe(IDS.e1)
    expect(ids('100%')).toEqual([])
    expect(ids('')).toEqual([])
    expect(ids('삭제')).toEqual([])
  })
  it('프로젝트로 좁히면 하위 프로젝트의 기록도 찾는다', async () => {
    const c = await open()
    const top = c.projects.create({ name: '개발' }).id
    const mid = c.projects.create({ name: '화면', parentId: top }).id
    const low = c.projects.create({ name: '색', parentId: mid }).id
    const other = c.projects.create({ name: '영업' }).id
    for (const [title, projectId] of [['가', top], ['나', mid], ['다', low], ['라', other], ['마', null]] as const) c.entries.create({ title, content: '회의', projectId })
    const titles = (q: object): string => c.search.query({ text: '회의', ...q }).map((h) => h.title).sort().join('')
    expect(titles({ projectId: top })).toBe('가나다')
    expect(titles({ projectId: low })).toBe('다')
    expect(titles({ text: '회의 프로젝트:개발' })).toBe('가나다')
    expect(titles({ text: '회의 프로젝트:화면' })).toBe('나다')
    expect(titles({})).toBe('가나다라마')
  })
  it('최근 기록 1,000건에 같은 낱말이 있어도 제목이 맞는 오래된 기록이 앞에 온다', async () => {
    const c = await open()
    c.db.tx(() => {
      for (let i = 0; i < 1200; i++) c.db.run('INSERT INTO entries (id, title, content, entry_date, updated_at) VALUES (?,?,?,?,?)', [`n${i}`, `메모 ${i}`, '주간 회의에서 정한 것', '2026-03-01', `2026-03-01T00:00:00.${String(1000 + i)}Z`])
      for (const [id, title] of [['exact', '주간 회의'], ['part', '지난 주간 회의 정리'], ['one', '회의실']]) c.db.run('INSERT INTO entries (id, title, content, entry_date, updated_at) VALUES (?,?,?,?,?)', [id!, title!, '주간 보고', '2020-01-01', '2020-01-01T00:00:00.000Z'])
    })
    const hits = c.search.query({ text: '주간 회의', limit: 2000 }).map((h) => h.entryId)
    expect(hits.slice(0, 3)).toEqual(['exact', 'part', 'one'])
    expect(new Set(hits).size).toBe(hits.length)
    expect(hits.length).toBe(1003)
  })
  it('연산자가 아닌 콜론은 검색어로 취급한다', () => {
    expect(parseQuery('http://a.b title:"두 단어" is:favorite')).toMatchObject({ terms: ['http://a.b'], title: ['두 단어'], favorite: true })
  })
})

describe('텍스트 유틸', () => {
  it('단어 수·파생 정보·주차·템플릿 변수', () => {
    expect(countWords('  가 나\n\n다\t라 ')).toBe(4)
    expect(derive('```\n- [ ] x\n```\n- [X] y\n![a](p (1).png)')).toMatchObject({ taskTotal: 1, taskDone: 1, firstImage: 'p (1).png' })
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53)
    expect(resolveTemplate('{{날짜}} {날짜} {{요일}} {{주차}} {{모름}}', { now: new Date(2026, 3, 5) })).toBe('2026-04-05 2026-04-05 일요일 14주차 {{모름}}')
    expect(resolveTemplate('{{월주차}} {{이번주}}', { now: new Date(2026, 11, 22) })).toBe('12월 4주차 2026-12-21 ~ 2026-12-27')
  })
})
