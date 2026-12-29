/** 첨부 파일 속 글 찾기: 낱말, 기록 조건, 지운 것과 바뀐 것, 차례, 자리 */
import { appendFileSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Core } from '../../src/main/core'
import { registerApi, installIpc } from '../../src/main/ipc'
import { findApi } from '../../src/main/services/file-search/find'
import { fileText } from '../../src/main/services/file-search/batch'
import type { SearchQuery } from '../../src/shared/types'
import { openCore, tempDir } from './services/helpers'
import { pdf, row, textCell, xlsx } from './services/office-docs'

const ipc: { call?: (...a: unknown[]) => Promise<{ ok: boolean; error?: string }> } = {}
vi.mock('electron', () => ({ ipcMain: { handle: (_: string, fn: never) => { ipc.call = fn } }, app: {}, BrowserWindow: {}, shell: {}, dialog: {} }))

interface Attach { name: string; text?: string | Buffer; title?: string; date?: string; project?: string; tags?: string[] }

async function setup() {
  const core = await openCore()
  const search = findApi(core, () => 'all')
  const index = () => fileText({ dataDir: core.paths.dataDir, indexDir: core.paths.searchText, stray: null, mode: 'docs', limitMs: 60_000, rest: 0 }, () => {})
  const attach = (a: Attach) => {
    const entry = core.entries.create({ title: a.title ?? a.name, content: '', entryDate: a.date ?? '2026-12-20', projectId: a.project }).id
    if (a.tags) core.tags.setForEntry(entry, a.tags)
    const added = core.attachments.addBytes(entry, Buffer.from(a.text ?? ''), a.name, 'application/octet-stream')
    return { entry, id: added.id, path: added.filePath, file: core.attachments.resolvePath(added.filePath, entry)! }
  }
  const find = (text: string, more: Partial<SearchQuery> = {}) => search.files({ text, ...more })
  const names = async (text: string, more?: Partial<SearchQuery>) => (await find(text, more)).hits.map((h) => h.fileName)
  return { core, search, index, attach, find, names }
}
/** 같은 파일을 쓰는 첨부를 다른 기록에 하나 더 */
function share(core: Core, from: string, path: string): string {
  const entry = core.entries.create({ title: '복제한 기록', content: '', entryDate: '2026-12-21' }).id
  core.db.run("INSERT INTO attachments (id, entry_id, file_name, file_path, mime_type, file_size, created_at) SELECT ?, ?, file_name, ?, mime_type, file_size, created_at FROM attachments WHERE id = ?",
    [`copy-${from}`, entry, path, from])
  return entry
}

describe('낱말', () => {
  it('낱말이 다른 쪽에 있어도 한 파일이면 찾고, 첫 자리와 곳 수를 준다', async () => {
    const t = await setup()
    t.attach({ name: 'report.pdf', text: readFileSync(pdf(tempDir(), { pages: [['alpha report'], ['other text'], ['beta budget']] })) })
    t.attach({ name: 'only.txt', text: 'alpha only' })
    await t.index()
    const found = await t.find('alpha beta')
    expect(found).toMatchObject({ total: 1, on: true, left: { docs: 0, images: 0 } })
    expect(found.hits[0]).toMatchObject({ fileName: 'report.pdf', kind: 'pdf', places: 2, cut: false, at: { place: 'page', no: 1, snippet: 'alpha report', terms: ['alpha'], spaced: false } })
    expect(found.hits[0]!.url).toContain('report.pdf')
    const places = await t.search.filePlaces(found.hits[0]!.attachmentId, 'alpha beta')
    expect(places.map((p) => [p.no, p.snippet])).toEqual([[1, 'alpha report'], [3, 'beta budget']])
    expect(await t.search.filePiece(places[1]!.part)).toEqual({ text: 'beta budget', rows: null, boxes: null, last: true })
  })

  it('-낱말이 든 파일은 뺀다', async () => {
    const t = await setup()
    t.attach({ name: 'a.txt', text: '견적 검토\n비밀 조건' })
    t.attach({ name: 'b.txt', text: '견적 검토\n공개 자료' })
    await t.index()
    expect((await t.names('견적')).sort()).toEqual(['a.txt', 'b.txt'])
    expect(await t.names('견적 -비밀')).toEqual(['b.txt'])
  })

  it('제목만 찾거나 낱말이 모두 한 글자면 파일을 찾지 않는다. 섞이면 한 글자도 거른다', async () => {
    const t = await setup()
    t.attach({ name: 'a.txt', text: '견적 합계 갑' })
    await t.index()
    expect(await t.names('제목:견적')).toEqual([])
    expect(await t.names('견적', { textMode: 'title' })).toEqual([])
    expect(await t.names('갑')).toEqual([])
    expect(await t.names('견적 갑')).toEqual(['a.txt'])
    expect(await t.names('견적 을')).toEqual([])
    expect(await t.names('project:없음')).toEqual([])
  })

  it('띄어쓰기만 다른 것은 뒤에 놓고, 따옴표로 묶으면 받지 않는다. 그 안에서는 새 기록부터', async () => {
    const t = await setup()
    t.attach({ name: 'old.txt', text: '견적서검토 결과', date: '2026-12-01' })
    t.attach({ name: 'new.txt', text: '견적서검토 안건', date: '2026-12-10' })
    t.attach({ name: 'spaced.txt', text: '견적서 검토 메모', date: '2026-12-25' })
    await t.index()
    expect(await t.names('견적서검토')).toEqual(['new.txt', 'old.txt', 'spaced.txt'])
    const last = (await t.find('견적서검토')).hits[2]!
    expect(last.at).toMatchObject({ spaced: true, terms: ['견적서 검토'] })
    expect(await t.names('"견적서검토"')).toEqual(['new.txt', 'old.txt'])
  })

  it('파일 이름에만 있으면 발췌 없이 이름 자리를 준다', async () => {
    const t = await setup()
    t.attach({ name: '분기보고_v3.txt', text: '다른 내용' })
    await t.index()
    const hit = (await t.find('분기보고')).hits[0]!
    expect(hit).toMatchObject({ places: 1, at: { place: 'name', snippet: '', terms: ['분기보고'] } })
    const places = await t.search.filePlaces(hit.attachmentId, '분기보고')
    expect(await t.search.filePiece(places[0]!.part)).toMatchObject({ text: '다른 내용', last: true })
  })
})

describe('이름과 본문', () => {
  it('이름에도 본문에도 있으면 이름이 아니라 본문의 자리를 준다', async () => {
    const t = await setup()
    const file = await xlsx(tempDir(), [{ name: '1분기', rows: row(3, textCell('A3', '합계')) }, { name: '2분기', rows: row(7, textCell('A7', '단가 조정')) }])
    t.attach({ name: '거래처_단가.xlsx', text: readFileSync(file) })
    await t.index()
    expect((await t.find('단가')).hits[0]).toMatchObject({ places: 1, at: { place: 'sheet', name: '2분기', row: 7, snippet: '단가 조정' } })
  })
})

describe('시트', () => {
  it('맞은 줄마다 시트와 행을 주고, 숨긴 시트를 알린다', async () => {
    const t = await setup()
    const rows = row(1, textCell('A1', '품목'), textCell('C1', '단가')) + row(128, textCell('A128', '볼트'), textCell('C128', '1,250 단가'))
    const file = await xlsx(tempDir(), [{ name: '단가표', rows }, { name: '원가', rows: row(5, textCell('B5', '원가와 단가')), state: 'hidden' }])
    t.attach({ name: '거래처.xlsx', text: readFileSync(file) })
    await t.index()
    const hit = (await t.find('단가')).hits[0]!
    expect(hit).toMatchObject({ places: 3, at: { place: 'sheet', name: '단가표', row: 1, snippet: '품목 · 단가', hidden: false } })
    const places = await t.search.filePlaces(hit.attachmentId, '단가')
    expect(places.map((p) => [p.name, p.row, p.hidden])).toEqual([['단가표', 1, false], ['단가표', 128, false], ['원가', 5, true]])
    expect(places[2]!.snippet).toBe('원가와 단가')
    expect(await t.search.filePiece(places[1]!.part)).toMatchObject({ rows: [1, 128] })
  })
})

describe('기록 조건', () => {
  it('프로젝트, 태그, 기간으로 거른다', async () => {
    const t = await setup()
    const project = t.core.projects.create({ name: '가람' }).id
    t.attach({ name: 'in.txt', text: '납기 일정', project, date: '2026-11-05' })
    t.attach({ name: 'tagged.txt', text: '납기 일정', tags: ['계약'], date: '2026-12-05' })
    await t.index()
    expect((await t.names('납기')).sort()).toEqual(['in.txt', 'tagged.txt'])
    expect(await t.names('납기 project:가람')).toEqual(['in.txt'])
    expect(await t.names('납기', { projectId: project })).toEqual(['in.txt'])
    expect(await t.names('납기 tag:계약')).toEqual(['tagged.txt'])
    expect(await t.names('납기 after:2026-12-01')).toEqual(['tagged.txt'])
    expect(await t.names('납기 before:2026-12-01')).toEqual(['in.txt'])
    expect((await t.find('납기 project:가람')).hits[0]).toMatchObject({ projectName: '가람', entryTitle: 'in.txt', isArchived: false })
  })

  it('보관한 기록은 고를 때만, 휴지통의 기록은 색인을 다시 만들기 전에도 나오지 않는다', async () => {
    const t = await setup()
    const archived = t.attach({ name: 'archived.txt', text: '회의 자료' })
    const trashed = t.attach({ name: 'trashed.txt', text: '회의 자료' })
    t.attach({ name: 'live.txt', text: '회의 자료' })
    await t.index()
    const hit = (await t.find('회의')).hits.find((h) => h.fileName === 'trashed.txt')!
    t.core.entries.update(archived.entry, { isArchived: true })
    t.core.entries.remove([trashed.entry])
    expect(await t.names('회의')).toEqual(['live.txt'])
    expect(await t.names('회의 is:archived')).toEqual(['archived.txt'])
    expect((await t.names('회의 is:all')).sort()).toEqual(['archived.txt', 'live.txt'])
    expect(await t.search.filePlaces(hit.attachmentId, '회의')).toEqual([])
    expect(await t.search.filePiece(hit.at.part)).toBeNull()
  })

  it('같은 파일을 쓰는 기록 둘은 둘 다 나오고, 하나를 지워도 다른 것은 남는다', async () => {
    const t = await setup()
    const a = t.attach({ name: 'shared.txt', text: '공용 양식' })
    const copy = share(t.core, a.id, a.path)
    await t.index()
    expect((await t.find('양식')).hits.map((h) => h.entryId).sort()).toEqual([a.entry, copy].sort())
    t.core.entries.remove([a.entry])
    expect((await t.find('양식')).hits.map((h) => h.entryId)).toEqual([copy])
    expect(await t.search.filePiece((await t.find('양식')).hits[0]!.at.part)).not.toBeNull()
  })

  it('바꾼 파일은 다시 읽기 전에는 나오지 않고 글도 주지 않는다', async () => {
    const t = await setup()
    const a = t.attach({ name: 'a.txt', text: '바꾸기 전 글' })
    await t.index()
    const hit = (await t.find('바꾸기')).hits[0]!
    appendFileSync(a.file, ' 덧붙임')
    expect(await t.find('바꾸기')).toMatchObject({ hits: [], total: 0 })
    expect(await t.search.filePlaces(a.id, '바꾸기')).toEqual([])
    expect(await t.search.filePiece(hit.at.part)).toBeNull()
    await t.index()
    expect(await t.names('덧붙임')).toEqual(['a.txt'])
  })
})

describe('상태', () => {
  it('아직 읽지 않은 수를 함께 주고, 꺼져 있으면 아무것도 주지 않는다', async () => {
    const t = await setup()
    t.attach({ name: 'a.txt', text: '보고 자료' })
    expect(await t.find('보고')).toMatchObject({ hits: [], left: { docs: 1, images: 0 }, on: true })
    await t.index()
    const off = findApi(t.core, () => 'off')
    expect(await off.files({ text: '보고' })).toEqual({ hits: [], total: 0, left: { docs: 0, images: 0 }, on: false })
    expect(await off.filePlaces('x', '보고')).toEqual([])
    expect(await off.filePiece(1)).toBeNull()
  })

  it('앱이 잠긴 동안에는 거부한다', async () => {
    let locked = false
    registerApi({ search: { files: async () => ({ hits: [], total: 0, left: { docs: 0, images: 0 }, on: true }), filePlaces: async () => [], filePiece: async () => null } })
    installIpc({ isLocked: () => locked, callerOf: () => ({ type: 'app' }) })
    for (const method of ['files', 'filePlaces', 'filePiece']) expect((await ipc.call!({}, 'search', method, [])).ok).toBe(true)
    locked = true
    for (const method of ['files', 'filePlaces', 'filePiece']) expect((await ipc.call!({}, 'search', method, [])).ok).toBe(false)
  })
})
