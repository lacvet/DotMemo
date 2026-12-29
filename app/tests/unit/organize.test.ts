import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Core } from '../../src/main/core'
import { DataPaths } from '../../src/main/db/paths'
import { joinBodies, mergeEntries, undoMerge } from '../../src/main/repos/merge-entries'
import { openFile } from '../../src/main/services/import-files'

vi.mock('electron', () => ({ app: { on: () => {} } }))

let dir: string
let core: Core
beforeEach(async () => { dir = mkdtempSync(join(tmpdir(), 'snotion-')); core = await Core.open(new DataPaths('', dir)) })
afterEach(() => { core.close(); rmSync(dir, { recursive: true, force: true }) })

/** 되돌린 뒤 비교할 전부. 수정일과 첨부 파일은 뺀다 */
const dump = (): unknown => ({
  entries: core.db.all('SELECT id, title, content, parent_id, deleted_at IS NULL AS live, is_favorite FROM entries ORDER BY id'),
  tags: core.db.all('SELECT entry_id, tag_id FROM entry_tags ORDER BY 1, 2'),
  tasks: core.db.all('SELECT entry_id, task_text, due_date, is_done FROM scheduled_tasks ORDER BY 1, 2'),
  files: core.db.all('SELECT entry_id, file_name FROM attachments ORDER BY 1, 2'),
  reminders: core.db.all('SELECT id, entry_id FROM reminders ORDER BY 1')
})

describe('본문 잇기', () => {
  it('앞 본문은 그대로 두고 제목과 함께 한 줄 띄워 잇는다', () => {
    expect(joinBodies('가', [{ title: '나', content: '다' }])).toBe('가\n\n## 나\n\n다')
    expect(joinBodies('가\n', [{ title: '나', content: '다\n' }, { title: '라', content: '마' }])).toBe('가\n\n## 나\n\n다\n\n## 라\n\n마')
    expect(joinBodies('가\n\n', [{ title: '', content: '다' }])).toBe('가\n\n다')
    expect(joinBodies('', [{ title: '나', content: '다' }])).toBe('## 나\n\n다')
  })
  it('본문이 제목으로 시작하면 제목을 두 번 적지 않고, 빈 기록은 제목만 남긴다', () => {
    expect(joinBodies('가', [{ title: '일지', content: '# 일지\n\n쓴 글' }])).toBe('가\n\n# 일지\n\n쓴 글')
    expect(joinBodies('가', [{ title: '나', content: ' \n' }])).toBe('가\n\n## 나 \n')
    expect(joinBodies('가', [{ title: '', content: '' }])).toBe('가')
  })
  it('CRLF를 따르고, 닫히지 않은 코드 블록은 닫은 뒤에 잇는다', () => {
    expect(joinBodies('가\r\n나', [{ title: '다', content: '라' }])).toBe('가\r\n나\r\n\r\n## 다\r\n\r\n라')
    expect(joinBodies('```js\na', [{ title: '다', content: '라' }])).toBe('```js\na\n```\n\n## 다\n\n라')
  })
})

describe('기록 합치기', () => {
  it('본문·태그·할 일·첨부·알림·하위 기록을 모으고 원래 기록은 휴지통으로 보낸다', () => {
    const a = core.entries.create({ title: '계획', content: '첫 글', tags: ['업무'] })
    const b = core.entries.create({ title: '회의', content: '- [ ] 보고 >2026-12-30\n![](그림.png)', tags: ['회의', '업무'] })
    const child = core.entries.create({ title: '부록', parentId: b.id })
    const other = core.entries.create({ title: '참고', content: '[[회의]]와 [[회의#안건|안건]], [[계획]]' })
    core.attachments.addBytes(b.id, new Uint8Array([1, 2]), '그림.png', 'image/png')
    const r = core.reminders.create({ entryId: b.id, title: '알림', remindAt: '2026-12-30T00:00:00Z' })
    const before = dump()

    const undo = mergeEntries(core, [a.id, b.id])
    const now = core.entries.require(a.id)
    expect(now.content).toBe(`첫 글\n\n## 회의\n\n- [ ] 보고 >2026-12-30\n![](${b.id}/그림.png)`)
    expect(now.tags.map((t) => t.name)).toEqual(['업무', '회의'])
    expect(core.entries.require(b.id).deletedAt).not.toBeNull()
    // 원래 기록의 본문은 그대로여서 휴지통에서 꺼내도 온전하다
    expect(core.entries.require(b.id).content).toBe('- [ ] 보고 >2026-12-30\n![](그림.png)')
    expect(core.tasks.list({}).map((t) => t.entryId)).toEqual([a.id])
    expect(core.attachments.list(a.id)).toMatchObject([{ fileName: '그림.png', isImage: true }])
    expect(core.attachments.list(a.id)[0]!.url).not.toBeNull()
    expect(core.reminders.get(r.id).entryId).toBe(a.id)
    expect(core.entries.require(child.id).parentId).toBe(a.id)
    expect(core.entries.require(other.id).content).toBe('[[계획]]와 [[계획#안건|안건]], [[계획]]')
    expect(core.snapshots.list(a.id)[0]!.content).toBe('첫 글')

    expect(undoMerge(core, undo)).toEqual([])
    expect(dump()).toEqual(before)
  })
  it('원래 기록을 영구 삭제해도 첨부 파일이 남고, 되살린 기록이 쓰는 파일은 지우지 않는다', () => {
    const a = core.entries.create({ title: '가' })
    const b = core.entries.create({ title: '나' })
    const file = core.attachments.resolvePath(core.attachments.addBytes(b.id, new Uint8Array([1]), '문서.pdf', 'application/pdf').ref)!
    mergeEntries(core, [a.id, b.id])
    core.entries.restore([b.id])
    core.attachments.remove(core.attachments.list(a.id)[0]!.id)
    expect(existsSync(file)).toBe(true)
    mergeEntries(core, [a.id, b.id])
    core.purge([b.id])
    expect(existsSync(file)).toBe(true)
    expect(core.attachments.list(a.id)[0]!.url).not.toBeNull()
    core.attachments.remove(core.attachments.list(a.id)[0]!.id)
    expect(existsSync(file)).toBe(false)
  })
  it('제목이 같으면 날짜로 구분하고, 같은 제목의 다른 기록이 남아 있으면 링크를 두고 본다', () => {
    const [a, b, c] = ['2026-12-01', '2026-12-08', '2026-12-15'].map((entryDate) => core.entries.create({ title: '주간 회의', content: entryDate, entryDate }))
    const other = core.entries.create({ title: '참고', content: '[[주간 회의]]' })
    mergeEntries(core, [a!.id, b!.id])
    expect(core.entries.require(a!.id).content).toBe('2026-12-01\n\n## 주간 회의 (2026-12-08)\n\n2026-12-08')
    const d = core.entries.create({ title: '모음' })
    mergeEntries(core, [d.id, c!.id])
    expect(core.entries.require(other.id).content).toBe('[[주간 회의]]')
  })
  it('남길 기록이 없어질 기록의 하위에 있어도 순환 없이 합치고 되돌린다', () => {
    const top = core.entries.create({ title: '위' })
    const a = core.entries.create({ title: 'A', parentId: top.id })
    const mid = core.entries.create({ title: '중간', parentId: a.id })
    const t = core.entries.create({ title: '남길 것', parentId: mid.id })
    const side = core.entries.create({ title: '옆', parentId: a.id })
    const before = dump()
    const undo = mergeEntries(core, [t.id, a.id])
    const parent = (id: string): string | null => core.entries.require(id).parentId
    expect([parent(mid.id), parent(t.id), parent(side.id)]).toEqual([top.id, mid.id, t.id])
    undoMerge(core, undo)
    expect(dump()).toEqual(before)
  })
  it('합친 뒤에 고쳤으면 되돌리지 않고, 링크만 고친 기록은 이름을 알려 준다', () => {
    const a = core.entries.create({ title: '가' })
    const b = core.entries.create({ title: '나', content: '글' })
    const other = core.entries.create({ title: '참고', content: '[[나]]' })
    const undo = mergeEntries(core, [a.id, b.id])
    core.entries.update(other.id, { content: '[[가]] 더 씀' })
    expect(undoMerge(core, undo)).toEqual(['참고'])
    const again = mergeEntries(core, [a.id, b.id])
    core.entries.update(a.id, { content: '고침' })
    expect(() => undoMerge(core, again)).toThrow('되돌리지 않았습니다')
    expect(core.entries.require(a.id).content).toBe('고침')
  })
  it('잠긴 기록과 휴지통의 기록은 합치지 않고 아무것도 바꾸지 않는다', () => {
    const a = core.entries.create({ title: '가' })
    const b = core.entries.create({ title: '나' })
    core.entries.update(b.id, { isLocked: true })
    const before = dump()
    expect(() => mergeEntries(core, [a.id, b.id])).toThrow('잠겨')
    expect(() => mergeEntries(core, [a.id, a.id])).toThrow('두 개 이상')
    core.entries.update(b.id, { isLocked: false })
    core.entries.remove([b.id])
    expect(() => mergeEntries(core, [a.id, b.id])).toThrow('휴지통')
    core.entries.restore([b.id])
    expect(dump()).toEqual(before)
  })
  it('링크 고치기를 껐으면 다른 기록을 건드리지 않는다', () => {
    core.settings.setMany({ v5_update_links_on_rename: 'false' })
    const a = core.entries.create({ title: '가' })
    const b = core.entries.create({ title: '나' })
    const other = core.entries.create({ title: '참고', content: '[[나]]' })
    mergeEntries(core, [a.id, b.id])
    expect(core.entries.require(other.id).content).toBe('[[나]]')
  })
})

describe('태그 묶기', () => {
  const names = (): string[] => core.tags.list().map((t) => t.name)
  it('하위 태그와 함께 옮기고, 같은 방법으로 되돌린다', () => {
    const e = core.entries.create({ title: '가', tags: ['회의', '회의/주간', '업무', '회의록'] })
    expect(core.tags.move('회의', '업무')).toBe('업무/회의')
    expect(names()).toEqual(['업무', '업무/회의', '업무/회의/주간', '회의록'])
    expect(core.entries.require(e.id).tags.map((t) => t.name)).toContain('업무/회의/주간')
    expect(core.tags.move('업무/회의', null)).toBe('회의')
    expect(names()).toEqual(['업무', '회의', '회의/주간', '회의록'])
  })
  it('이미 있는 이름, 자기 하위, 없는 태그로는 옮기지 않는다', () => {
    core.entries.create({ title: '가', tags: ['회의', '업무/회의', '업무'] })
    expect(() => core.tags.move('회의', '업무')).toThrow('이미 있습니다')
    expect(() => core.tags.move('업무', '업무/회의')).toThrow('하위 태그')
    expect(() => core.tags.move('없음', '업무')).toThrow('찾을 수 없습니다')
    expect(names()).toEqual(['업무', '업무/회의', '회의'])
  })
  it('실제 태그가 없는 상위 경로도 옮기고, 이름이 겹치는 단계도 꺼낸다', () => {
    core.entries.create({ title: '가', tags: ['부서/개발', '회사', 'a/a', 'a/a/a'] })
    core.tags.move('부서', '회사')
    core.tags.move('a/a', null)
    expect(names()).toEqual(['a', 'a/a', '회사', '회사/부서/개발'])
  })
  it('스마트 폴더와 저장된 보기의 조건이 따라가고, 상관없는 설정은 글자 그대로다', () => {
    core.entries.create({ title: '가', tags: ['회의', '업무', '회의록'] })
    const f = core.smartFolders.save({ name: '모음', filterTags: '회의,회의록' })
    const config = { conditions: [{ field: 'tags', op: 'any', value: ['회의', '회의록'] }] } as object
    const v = core.views.save({ scope: 'tag:회의', name: '표', type: 'table', config })
    const other = core.views.save({ scope: 'all', name: '목록', type: 'list', config: { groupBy: '회의' } })
    const raw = core.db.get('SELECT config FROM saved_views WHERE id = ?', [other.id])
    core.tags.move('회의', '업무')
    expect(core.smartFolders.get(f.id).filterTags).toBe('업무/회의,회의록')
    expect(core.smartFolderEntries(f.id)).toHaveLength(1)
    expect(core.views.list('tag:업무/회의')).toMatchObject([{ id: v.id, config: { conditions: [{ value: ['업무/회의', '회의록'] }] } }])
    expect(core.db.get('SELECT config FROM saved_views WHERE id = ?', [other.id])).toEqual(raw)
    core.tags.update(core.tags.list().find((t) => t.name === '업무')!.id, { name: '일' })
    expect(core.smartFolders.get(f.id).filterTags).toBe('일/회의,회의록')
  })
})

describe('문서 파일 바로 열기', () => {
  const put = (name: string, text: string): string => { const f = join(dir, name); writeFileSync(f, text); return f }
  it('새 기록으로 가져오고 원본은 그대로 둔다', async () => {
    const f = put('회의록.md', '# 주간 회의\r\n\r\n- [ ] 견적 확인\r\n![없음](없음.png)')
    const r = await openFile(core, f)
    expect(r).toMatchObject({ title: '주간 회의', isNew: true, warnings: [expect.stringContaining('없음.png')] })
    expect(core.entries.get(r.id)!.content).toBe('- [ ] 견적 확인\r\n![없음](없음.png)')
    expect(readFileSync(f, 'utf8')).toBe('# 주간 회의\r\n\r\n- [ ] 견적 확인\r\n![없음](없음.png)')
  })
  it('같은 파일을 다시 열면 그사이 고친 기록이라도 그 기록을 열고, 파일이 바뀌었으면 새로 가져온다', async () => {
    const f = put('메모.md', '처음')
    const a = await openFile(core, f)
    core.entries.update(a.id, { title: '바꾼 제목', content: '고친 글' })
    expect(await openFile(core, f)).toMatchObject({ id: a.id, title: '바꾼 제목', isNew: false })
    expect(await openFile(core, put('다른 이름.md', '처음'))).toMatchObject({ id: a.id, isNew: false })
    writeFileSync(f, '두 번째')
    const b = await openFile(core, f)
    expect(b.isNew).toBe(true)
    // 휴지통에 있으면 다시 가져온다
    core.entries.remove([a.id])
    writeFileSync(f, '처음')
    const c = await openFile(core, f)
    expect([c.isNew, c.id === a.id]).toEqual([true, false])
  })
  it('이미 있는 기록과 제목과 본문이 같으면 그 기록을 열고, 파일이 아니면 이유를 알린다', async () => {
    const e = core.entries.create({ title: '메모', content: '같은 글' })
    expect(await openFile(core, put('메모.md', '같은 글'))).toMatchObject({ id: e.id, isNew: false })
    await expect(openFile(core, dir)).rejects.toThrow('파일이 아닙니다')
  })
  it('실행 인자에서 문서 파일만 고른다', async () => {
    const { launchOf } = await import('../../src/main/platform/launch')
    expect(launchOf(['/앱/DotMemo.md', '--hidden', '--log=a.md', '/자료/가 나.md', '메모.TXT', '표.xlsx', 'C.markdown'], '/작업').files).toEqual(['/자료/가 나.md', '/작업/메모.TXT', '/작업/C.markdown'])
  })
})
