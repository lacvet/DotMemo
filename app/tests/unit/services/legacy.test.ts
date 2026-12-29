import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { ZipFile } from 'yazl'
import { pipeline } from 'node:stream/promises'
import { splitFile } from '../../../src/main/services/data/split'
import { writeZip, type ZipSource } from '../../../src/main/services/data/zip'
import { CONTENT_1, createLegacyData, IDS } from '../../legacy-fixture'
import { copyTree, dump, fill, fts, openCore, PNG, put, service, tempDir, tree } from './helpers'

const legacyFolder = (): string => {
  const d = join(tempDir(), '구버전 SNotion')
  createLegacyData(d)
  return d
}
const md = (o: { id?: string; title: string; date?: string; project?: string; tags?: string[]; body: string }): string =>
  `\uFEFF---\r\n${o.id ? `id: ${o.id}\r\n` : ''}title: "${o.title.replaceAll('"', '\\"')}"\r\ndate: ${o.date ?? '2026-04-08'}\r\n${o.project ? `project: "${o.project}"\r\n` : ''}${o.tags ? `tags: [${o.tags.map((t) => `"${t}"`).join(', ')}]\r\n` : ''}word_count: 3\r\n---\r\n\r\n${o.body}`
/** BackupService.cs가 만드는 것과 같은 구성 */
const legacyZipItems = (): ZipSource[] => [
  { name: 'projects/ORB 업무/2026-04-08_주간 회의.md', data: md({ id: IDS.e1, title: '주간 "정기" 회의', project: 'ORB 업무', tags: ['업무/회의', 'Weekly'], body: CONTENT_1 }) },
  // 제목과 날짜가 같으면 이름이 같은 항목이 두 번 들어간다
  { name: 'projects/_미분류/2026-04-07_메모.md', data: md({ id: IDS.e2, title: '메모', date: '2026-04-07', body: '첫 번째' }) },
  { name: 'projects/_미분류/2026-04-07_메모.md', data: md({ id: IDS.e3, title: '메모', date: '2026-04-07', body: '\r\n빈 줄로 시작하는 두 번째\r\n---\r\n끝' }) },
  { name: `attachments/${IDS.e1}/그림 1.png`, data: PNG },
  { name: 'metadata.json', data: JSON.stringify({ exported_at: '2026-04-10T09:00:00+09:00', version: '2', projects: [{ Id: IDS.projA, Name: 'ORB 업무', Color: '#EF4444', ParentId: null, status: 'Hold' }], tags: [{ Id: IDS.tag, Name: '업무/회의', Color: '#3B82F6' }] }) }
]

describe('구버전 데이터 폴더', () => {
  it('검사와 합치기가 모든 종류의 데이터를 옮기고 원본을 바꾸지 않는다', async () => {
    const dir = legacyFolder()
    const before = tree(dir, true)
    const c = await openCore()
    const s = service(c)
    expect(await s.inspect(dir)).toMatchObject({ kind: 'data-folder', path: dir, entries: 4, projects: 2, tags: 1, attachments: 1, hasLock: false })
    const r = await s.importLegacy(dir, 'merge')
    expect(r).toMatchObject({ entries: 4, projects: 2, tags: 1, attachments: 1, skipped: 0 })
    expect(tree(dir, true)).toEqual(before)

    const e = c.entries.get(IDS.e1)!
    expect(e).toMatchObject({ title: '주간 회의', content: CONTENT_1, entryDate: '2026-04-08', projectId: IDS.projA, isPinned: true, wordGoal: 500, icon: '📋' })
    expect(e.tags.map((t) => t.name)).toEqual(['업무/회의'])
    expect(c.attachments.list(IDS.e1)[0]).toMatchObject({ id: 'att-1', fileName: '그림 1.png', isImage: true, ref: `${IDS.e1}/그림 1.png` })
    // 구버전 앱으로 다시 열어도 찾을 수 있게 이 컴퓨터의 절대 경로를 적는다
    expect(existsSync(c.db.get("SELECT file_path FROM attachments WHERE id='att-1'")!['file_path'])).toBe(true)
    expect(c.snapshots.list(IDS.e1).map((x) => x.content)).toEqual(['# 이전 내용'])
    expect(c.reminders.list()[0]).toMatchObject({ id: 'rem-1', entryId: IDS.e1 })
    // 저장한 검색도 스마트 폴더가 된다 (saved-search.test.ts)
    expect(c.smartFolders.list().map((f) => f.name)).toEqual(['대기 업무', '회의 [ORB 업무] #업무/회의', '설계 >2026-04-01 <2026-04-30', '검토 -취소', '회의록'])
    expect(c.snippets.all()).toEqual({ sig: '홍길동 드림 {date}' })
    expect(c.settings.all()).toMatchObject({ theme: 'Nord', shortcut_new_entry: 'Ctrl+Shift+Y', sort_mode: '제목순' })
    expect(c.entries.list({ scope: 'trash' } as never).length + c.entries.trashedIds().length).toBeGreaterThan(0)
    expect(c.entries.trashedIds()).toEqual([IDS.e4])
    expect(c.tasks.list({ includeDone: true })).toHaveLength(2)
    expect(fts(c, '회의록을')).toEqual(['설계 문서'])
    // 수정 시각을 가져온 시각으로 바꾸지 않는다
    const src = new DatabaseSync(join(dir, 'snotion.db'), { readOnly: true })
    const times = (x: { prepare(s: string): { all(): unknown[] } }): unknown[] => x.prepare('SELECT id, created_at, updated_at, deleted_at FROM entries ORDER BY id').all()
    expect(times(c.db.raw)).toEqual(times(src))
    src.close()
  })

  it('기록이 없어도 다른 기록의 커버와 템플릿이 쓰는 그림은 가져온다', async () => {
    const from = await openCore()
    const files: string[] = []
    for (const where of ['커버', '템플릿', '안 씀']) {
      const e = from.entries.create({ title: where })
      const name = `${where}.png`
      from.attachments.addBytes(e.id, PNG, name, 'image/png')
      const ref = `${e.id}/${name}`
      files.push(ref)
      if (where === '커버') from.entries.update(from.entries.create({ title: '사본' }).id, { cover: ref })
      if (where === '템플릿') from.templates.save({ name: '서식', content: `![](${ref})` })
      // 기록만 지우고 폴더는 남긴 상태를 만든다
      from.db.run('DELETE FROM entries WHERE id = ?', [e.id])
    }
    const c = await openCore()
    const r = await service(c).importLegacy(from.paths.dataDir, 'merge')
    expect(files.map((f) => existsSync(join(c.paths.attachments, f)))).toEqual([true, true, false])
    expect(r.warnings.join()).toContain('첨부 파일 1개')
  })

  it('두 번 가져와도 늘어나지 않는다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    const s = service(c)
    await s.importLegacy(dir, 'merge')
    const data = dump(c)
    const files = tree(c.paths.attachments)
    const r = await s.importLegacy(dir, 'merge')
    expect(r).toMatchObject({ entries: 0, projects: 0, tags: 0, attachments: 0, templates: 0, skipped: 4, warnings: [] })
    expect(dump(c)).toEqual(data)
    expect(tree(c.paths.attachments)).toEqual(files)
  })

  it('WAL에만 있는 행도 가져온다', async () => {
    const dir = legacyFolder()
    const db = new DatabaseSync(join(dir, 'snotion.db'))
    db.exec("PRAGMA wal_autocheckpoint = 0; PRAGMA wal_checkpoint(TRUNCATE); INSERT INTO entries (id,title,content,entry_date) VALUES ('wal-only','WAL 기록','아직 본 파일에 없음','2026-04-11')")
    // 앱이 켜져 있거나 비정상 종료된 상태를 그대로 옮긴 폴더
    const crashed = join(tempDir(), 'crashed')
    copyTree(dir, crashed)
    db.close()
    expect(existsSync(join(crashed, 'snotion.db-wal'))).toBe(true)
    const before = tree(crashed, true)
    const c = await openCore()
    const s = service(c)
    expect((await s.inspect(crashed))!.entries).toBe(5)
    await s.importLegacy(crashed, 'merge')
    expect(c.entries.get('wal-only')!.title).toBe('WAL 기록')
    expect(tree(crashed, true)).toEqual(before)
  })

  it('컬럼이 부족한 초기 버전 DB도 가져온다', async () => {
    const dir = tempDir()
    createLegacyData(dir, { ancient: true })
    const c = await openCore()
    await service(c).importLegacy(join(dir, 'snotion.db'), 'merge')
    expect(c.entries.get(IDS.e1)).toMatchObject({ title: '옛 기록', content: '본문', isFavorite: false })
  })

  it('다른 데이터가 있으면 이름이 같은 프로젝트·태그에 합치고 다른 내용은 지킨다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    const p = c.projects.create({ name: 'orb 업무', color: '#000000' })
    const mine = c.entries.create({ title: '내 기록', content: 'x', entryDate: '2026-04-01', projectId: p.id, tags: ['업무/회의'] })
    c.db.run("INSERT INTO entries (id,title,content,entry_date) VALUES (?,?,?,?)", [IDS.e2, '설계 문서', '내가 고친 본문', '2026-04-07'])
    c.db.run("INSERT INTO entries (id,title,content,entry_date,project_id,is_archived,status,priority) VALUES (?,?,?,?,NULL,1,'Done','Low')", [IDS.e3, '새 제목', '보관 내용', '2026-03-01'])
    c.settings.setMany({ sort_mode: '날짜순' })
    c.snippets.save('sig', '현재 서명')
    const s = service(c)
    const r = await s.importLegacy(dir, 'merge')
    expect(r).toMatchObject({ entries: 2, projects: 1, tags: 0, skipped: 2 })
    expect(c.entries.get(IDS.e1)!.projectId).toBe(p.id)
    expect(c.entries.get(IDS.e1)!.tags[0]!.id).toBe(c.entries.get(mine.id)!.tags[0]!.id)
    expect(c.projects.list().find((x) => x.id === p.id)!.color).toBe('#000000')
    expect(c.entries.get(IDS.e2)!.content).toBe('내가 고친 본문')
    expect(c.snapshots.list(IDS.e2)[0]!.content).toContain('표준 회의록을')
    expect(c.entries.get(IDS.e3)!.title).toBe('새 제목')
    expect(c.settings.get('sort_mode')).toBe('날짜순')
    expect(c.snippets.all()['sig']).toBe('현재 서명')
    const text = r.warnings.join('\n')
    expect(text).toContain("내용이 달라 현재 내용을 지켰습니다")
    expect(text).toContain("'새 제목' (원본: '보관된 기록')")
    expect(text).toContain('스니펫 1개')
    const data = dump(c)
    await s.importLegacy(dir, 'merge')
    expect(dump(c)).toEqual(data)
  })

  it('스니펫을 쓰지 못해도 있던 파일은 깨지지 않는다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    c.snippets.save('내것', '현재 내용')
    const file = readFileSync(c.paths.snippets, 'utf8')
    mkdirSync(`${c.paths.snippets}.tmp`)
    expect((await service(c).importLegacy(dir, 'merge')).warnings.join('\n')).toContain('스니펫 파일을 읽거나 쓸 수 없어')
    expect(readFileSync(c.paths.snippets, 'utf8')).toBe(file)
  })

  it('줄바꿈 방식만 다른 본문은 충돌로 보지 않는다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    const s = service(c)
    await s.importLegacy(dir, 'merge')
    c.entries.update(IDS.e1, { content: CONTENT_1.replaceAll('\r\n', '\n') })
    expect((await s.importLegacy(dir, 'merge')).warnings).toEqual([])
  })

  it('이름이 같은 다른 첨부는 번호를 붙여 둘 다 남긴다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    const s = service(c)
    c.db.run("INSERT INTO entries (id,title,content,entry_date) VALUES (?,'주간 회의',?,'2026-04-08')", [IDS.e1, CONTENT_1])
    c.attachments.addBytes(IDS.e1, Buffer.from('다른 그림'), '그림 1.png', 'image/png')
    const r = await s.importLegacy(dir, 'merge')
    expect(c.attachments.list(IDS.e1).map((a) => a.fileName).length).toBe(2)
    expect(readFileSync(join(c.paths.attachments, IDS.e1, '그림 1.png'), 'utf8')).toBe('다른 그림')
    expect(readFileSync(join(c.paths.attachments, IDS.e1, '그림 1_1.png'))).toEqual(PNG)
    expect(r.warnings.join()).toContain('번호를 붙여')
    await s.importLegacy(dir, 'merge')
    expect(c.attachments.list(IDS.e1)).toHaveLength(2)
  })

  it('고친 기본 템플릿은 옮기고, 지금 앱에서 지운 기본 템플릿은 되살리지 않는다', async () => {
    const dir = legacyFolder()
    const db = new DatabaseSync(join(dir, 'snotion.db'))
    db.exec("UPDATE templates SET content = '내가 고친 일지' WHERE id = 'tpl-daily'; INSERT INTO templates (id,name,content) VALUES ('mine','내 서식','본문'); INSERT INTO recurring_templates (id,template_id,project_id,recur_type) VALUES ('rec-1','mine','" + IDS.projA + "','daily')")
    db.close()
    const c = await openCore()
    c.templates.remove('tpl-idea')
    const r = await service(c).importLegacy(dir, 'merge')
    expect(r.templates).toBe(2)
    expect(c.templates.get('tpl-daily')!.content).toBe('내가 고친 일지')
    expect(c.templates.get('tpl-idea')).toBeNull()
    expect(c.templates.get('mine')!.name).toBe('내 서식')
    expect(c.recurring.list()).toMatchObject([{ id: 'rec-1', templateId: 'mine', projectId: IDS.projA }])
  })

  it('전체 교체는 안전 백업을 남기고, 도중에 실패하면 그대로다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    fill(c)
    const s = service(c)
    const data = dump(c)
    const files = tree(c.paths.attachments)
    s.onSwapStep = (x) => { if (x === 'in:attachments') throw new Error('실패') }
    await expect(s.importLegacy(dir, 'replace')).rejects.toThrow('되돌렸습니다')
    expect(dump(c)).toEqual(data)
    expect(tree(c.paths.attachments)).toEqual(files)
    s.onSwapStep = undefined
    const r = await s.importLegacy(dir, 'replace')
    expect(r.entries).toBe(4)
    expect(c.entries.list().map((e) => e.title).sort()).not.toContain('설계 문서(없음)')
    expect(c.projects.list().map((p) => p.name).sort()).toEqual(['ORB 업무', '개인'])
    expect(tree(c.paths.attachments)).toEqual(tree(join(dir, 'attachments')))
    expect(existsSync(c.db.get("SELECT file_path FROM attachments WHERE id='att-1'")!['file_path'])).toBe(true)
    const safety = (await s.list()).filter((b) => b.kind === 'safety')
    await s.restore(safety[0]!.path)
    expect(dump(c)).toEqual(data)
  })

  it('사용자 지정 데이터 폴더를 따라가고, 탐지에서 현재 폴더는 뺀다', async () => {
    const real = legacyFolder()
    const base = join(tempDir(), 'SNotion')
    mkdirSync(base)
    writeFileSync(join(base, 'datapath.config'), `\uFEFF${JSON.stringify({ CustomDataDir: real })}`)
    const c = await openCore()
    const s = service(c)
    expect((await s.inspect(base))!.path).toBe(real)
    expect((await s.detect(join(base, '..'))).map((x) => x.path)).toEqual([real])
    expect(await s.detect(null)).toEqual([])
    expect(await s.inspect(tempDir())).toBeNull()
    await expect(s.importLegacy(c.paths.dataDir, 'merge')).rejects.toThrow('사용 중인 데이터')
  })

  it('원본의 잠금 비밀번호는 합칠 때 옮기지 않는다', async () => {
    const dir = legacyFolder()
    const salt = randomBytes(16)
    writeFileSync(join(dir, 'encryption.dat'), Buffer.concat([salt, pbkdf2Sync('비밀번호', salt, 100_000, 32, 'sha256')]))
    const c = await openCore()
    const s = service(c)
    expect((await s.inspect(dir))!.hasLock).toBe(true)
    const r = await s.importLegacy(dir, 'merge')
    expect(existsSync(c.paths.encryption)).toBe(false)
    expect(r.warnings.join()).toContain('잠금 비밀번호')
  })
})

describe('DB 파일과 ZIP', () => {
  it('DB 파일만 고르면 옆의 첨부 폴더도 함께 가져온다', async () => {
    const dir = legacyFolder()
    const c = await openCore()
    const s = service(c)
    expect(await s.inspect(join(dir, 'snotion.db'))).toMatchObject({ kind: 'database-file', entries: 4 })
    await s.importLegacy(join(dir, 'snotion.db'), 'merge')
    expect(c.attachments.list(IDS.e1)[0]!.url).not.toBeNull()
    mkdirSync(join(dir, 'backups'))
    renameSync(join(dir, 'snotion.db'), join(dir, 'backups', 'snotion_manual_20260401_100000.db'))
    const d = await openCore()
    await service(d).importLegacy(join(dir, 'backups', 'snotion_manual_20260401_100000.db'), 'merge')
    expect(d.attachments.list(IDS.e1)[0]!.url).not.toBeNull()
  })

  it('구버전 ZIP 백업을 본문 그대로 가져온다', async () => {
    const zip = join(tempDir(), 'SNotion_Backup_20260410.zip')
    await writeZip(zip, legacyZipItems(), null)
    const c = await openCore()
    const s = service(c)
    expect(await s.inspect(zip)).toMatchObject({ kind: 'backup-zip', entries: 3, projects: 1, tags: 1, attachments: 1, hasLock: false })
    const r = await s.importLegacy(zip, 'merge')
    expect(r).toMatchObject({ entries: 3, projects: 1, tags: 2, attachments: 1 })
    expect(c.entries.get(IDS.e1)).toMatchObject({ title: '주간 "정기" 회의', content: CONTENT_1, projectId: IDS.projA })
    expect(c.entries.get(IDS.e1)!.tags.map((t) => t.name).sort()).toEqual(['weekly', '업무/회의'])
    expect(c.entries.get(IDS.e2)!.content).toBe('첫 번째')
    expect(c.entries.get(IDS.e3)!.content).toBe('\r\n빈 줄로 시작하는 두 번째\r\n---\r\n끝')
    expect(c.projects.list()[0]!.status).toBe('hold')
    expect(c.attachments.list(IDS.e1)).toMatchObject([{ fileName: '그림 1.png' }])
    const data = dump(c)
    await s.importLegacy(zip, 'merge')
    expect(dump(c)).toEqual(data)
    // 같은 데이터를 폴더에서 다시 가져와도 첨부가 두 번 생기지 않는다
    await s.importLegacy(legacyFolder(), 'merge')
    expect(c.attachments.list(IDS.e1)).toHaveLength(1)
  })

  it('id가 없는 본문도 두 번 가져와 중복되지 않는다', async () => {
    const zip = join(tempDir(), 'a.zip')
    await writeZip(zip, [{ name: 'projects/개인/2026-01-01_옛.md', data: md({ title: '옛', date: '2026-01-01', project: '개인', body: '본문' }) }], null)
    const c = await openCore()
    const s = service(c)
    await s.importLegacy(zip, 'merge')
    await s.importLegacy(zip, 'merge')
    expect(c.entries.list()).toMatchObject([{ title: '옛', entryDate: '2026-01-01' }])
    expect(c.projects.list().map((p) => p.name)).toEqual(['개인'])
  })

  it('구버전 ZIP으로 전체 교체하면 템플릿과 설정은 남는다', async () => {
    const zip = join(tempDir(), 'a.zip')
    await writeZip(zip, legacyZipItems(), null)
    const c = await openCore()
    fill(c)
    const s = service(c)
    await s.importLegacy(zip, 'replace')
    expect(c.entries.list()).toHaveLength(3)
    expect(c.projects.list().map((p) => p.name)).toEqual(['ORB 업무'])
    expect(c.templates.list().some((t) => t.name === '내 서식')).toBe(true)
    expect(c.settings.get('theme')).toBe('Nord')
    expect(c.attachments.list(IDS.e1)[0]!.url).not.toBeNull()
    expect(c.db.get('SELECT file_path FROM attachments')!['file_path']).toContain(c.paths.attachments)
    expect(fts(c, '첫')).toEqual(['메모'])
  })

  it('구버전 ZIP을 복원하면 합치기로 처리하고 알린다', async () => {
    const zip = join(tempDir(), 'a.zip')
    await writeZip(zip, legacyZipItems(), null)
    const c = await openCore()
    c.entries.create({ title: '현재', content: '', entryDate: '2026-01-01' })
    const r = await service(c).restore(zip)
    expect(c.entries.list()).toHaveLength(4)
    expect(r.warnings[0]).toContain('합치는 방식')
  })

  it('나눠진 구버전 ZIP을 합쳐 읽는다', async () => {
    const dir = tempDir()
    await writeZip(join(dir, 'x.zip'), legacyZipItems(), null)
    await splitFile(join(dir, 'x.zip'), join(dir, 'SNotion_Backup.zip'), 700)
    rmSync(join(dir, 'x.zip'))
    const c = await openCore()
    const s = service(c)
    expect(await s.inspect(join(dir, 'SNotion_Backup.zip.part001'))).toMatchObject({ entries: 3 })
    await s.importLegacy(join(dir, 'SNotion_Backup.zip.manifest'), 'merge')
    expect(c.entries.list()).toHaveLength(3)
  })

  it('데이터 폴더를 통째로 압축한 ZIP과 v5 백업도 가져온다', async () => {
    const dir = legacyFolder()
    const items = ['snotion.db', 'snippets.json', `attachments/${IDS.e1}/그림 1.png`].map((n) => ({ name: `SNotion/${n}`, file: join(dir, n) }))
    const zip = join(tempDir(), 'folder.zip')
    await writeZip(zip, items, null)
    const c = await openCore()
    const s = service(c)
    expect(await s.inspect(zip)).toMatchObject({ kind: 'backup-zip', entries: 4 })
    await s.importLegacy(zip, 'merge')
    expect(c.attachments.list(IDS.e1)[0]!.url).not.toBeNull()
    expect(c.snippets.all()).toEqual({ sig: '홍길동 드림 {date}' })

    const src = await openCore()
    const ids = fill(src)
    const v5 = join(tempDir(), 'v5.zip')
    await service(src).create(v5)
    const d = await openCore()
    const sd = service(d)
    d.projects.create({ name: '분기 과제' })
    expect(await sd.inspect(v5)).toMatchObject({ entries: 3, attachments: 2 })
    await sd.importLegacy(v5, 'merge')
    expect(d.entries.get(ids.b)!.parentId).toBe(ids.a)
    const p = d.projects.list().find((x) => x.name === '분기 과제')!
    expect(p.id).not.toBe(ids.project)
    expect(d.views.list(`project:${p.id}`)).toHaveLength(1)
    expect(d.smartFolders.list()[0]!.filterProject).toBe(p.id)
    expect(Object.values(d.properties.values([ids.a])[ids.a]!)).toEqual(['홍길동'])
    expect(d.projects.list().find((x) => x.name === '하위 과제')!.parentId).toBe(p.id)
    // v5 백업으로 교체하면 복원과 같다
    await sd.importLegacy(v5, 'replace')
    expect(dump(d, ['app_settings'])).toEqual(dump(src, ['app_settings']))
  })

  it('위험한 ZIP은 아무것도 풀지 않고 거부한다', async () => {
    const root = tempDir()
    const c = await openCore(join(root, 'data'))
    const s = service(c)
    const before = tree(root)
    // yazl은 위험한 이름을 만들지 못하므로 길이가 같은 이름으로 만든 뒤 바이트를 바꾼다
    const evil = async (name: string, good: string, file: string): Promise<string> => {
      const path = join(tempDir(), file)
      await writeZip(path, [{ name: good, data: 'x' }, ...legacyZipItems()], null)
      const b = readFileSync(path)
      for (let i = b.indexOf(good); i >= 0; i = b.indexOf(good, i + 1)) b.write(name, i)
      writeFileSync(path, b)
      return path
    }
    for (const [name, good] of [['../../../evil.md', 'aaaaaaaaaaa/b.md'], ['..\\..\\evil.md', 'aaaaaa/bbb.md'], ['/tmp/evil.md', 'aaaaa/bbb.md'], ['C:/tmp/evil.md', 'aaaaaaa/bbb.md'], ['attachments/../../../../e.md', 'attachments/aa/bb/cc/dd/e.md']] as const) {
      expect(name.length, name).toBe(good.length)
      const p = await evil(name, good, 'evil.zip')
      await expect(s.importLegacy(p, 'merge'), name).rejects.toThrow('안전하지 않은 경로')
      await expect(s.inspect(p), name).rejects.toThrow('안전하지 않은 경로')
      await expect(s.restore(p), name).rejects.toThrow('안전하지 않은 경로')
    }
    const after = tree(root)
    for (const k of Object.keys(after)) if (/snotion\.db/.test(k)) delete after[k]
    for (const k of Object.keys(before)) if (/snotion\.db/.test(k)) delete before[k]
    expect(after).toEqual(before)
  })

  it('비정상적으로 큰 항목과 심볼릭 링크, 깨진 파일을 거부한다', async () => {
    const dir = tempDir()
    const c = await openCore()
    const s = service(c)
    const bomb = join(dir, 'bomb.zip')
    await writeZip(bomb, [{ name: 'projects/a/2026-01-01_x.md', data: Buffer.alloc(80 * 1024 * 1024) }], null)
    await expect(s.importLegacy(bomb, 'merge')).rejects.toThrow('비정상적으로 큰')

    const link = join(dir, 'link.zip')
    const z = new ZipFile()
    z.addBuffer(Buffer.from('/etc/passwd'), `attachments/${IDS.e1}/link`, { mode: 0o120777 })
    z.addBuffer(Buffer.from('{}'), 'metadata.json')
    z.end()
    await pipeline(z.outputStream, createWriteStream(link))
    await expect(s.importLegacy(link, 'merge')).rejects.toThrow('안전하지 않은')

    const broken = join(dir, 'broken.zip')
    await writeZip(broken, [{ name: `attachments/${IDS.e1}/a.zip`, data: createHash('sha512').update('a').digest() }, ...legacyZipItems()], null)
    const b = readFileSync(broken)
    b[30 + `attachments/${IDS.e1}/a.zip`.length + 5]! ^= 0xff
    writeFileSync(broken, b)
    await expect(s.importLegacy(broken, 'merge')).rejects.toThrow('손상')
    expect(c.entries.list()).toEqual([])
    expect(tree(c.paths.attachments)).toEqual({})
    const text = put(join(dir, 'note.txt'), '그냥 글')
    expect(await s.inspect(text)).toBeNull()
    await expect(s.importLegacy(text, 'merge')).rejects.toThrow('데이터를 찾지 못했습니다')
  })
})
