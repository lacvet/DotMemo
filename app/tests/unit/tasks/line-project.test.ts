import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'
import { addDays, localDate } from '../../../src/shared/text'
import { openCore, tempDir } from '../services/helpers'
import * as older from '../shared/v528/task-time'

const today = localDate()
const MARK = '#프레스_교체'

async function setup(): Promise<{ c: Core; press: string; line: string; diary: string }> {
  const c = await openCore()
  const line = c.projects.create({ name: '3라인 설비' }).id
  const press = c.projects.create({ name: '프레스 교체', parentId: line }).id
  const diary = c.projects.create({ name: '일지 모음' }).id
  return { c, press, line, diary }
}
/** 화면이 읽는 네 목록에서 할 일의 프로젝트를 읽는다 */
const projectsOf = (c: Core): Record<string, string | null> => Object.fromEntries(
  [...c.tasks.list({ includeDone: true }), ...c.tasks.undated(), ...c.tasks.finished()].map((t) => [t.text.replace(/ ?#[^ ]+/g, ''), t.projectId]))

describe('저장소의 할 일 목록은 줄의 프로젝트를 돌려준다', () => {
  const body = (mark = MARK): string => [
    `- [ ] 기한 ${mark} >${today}`, `- [ ] 없음 ${mark}`, '- [ ] 그냥', `## 점검 #3라인_설비`, `- [ ] 절 >${today}`, `- [x] 끝 ✅ ${today}`
  ].join('\n')

  it('줄, 제목, 기록의 프로젝트 차례다', async () => {
    const { c, press, line, diary } = await setup()
    c.entries.create({ content: body(), projectId: diary })
    expect(projectsOf(c)).toEqual({ 기한: press, 없음: press, 그냥: diary, 절: line, 끝: line })
    expect(c.tasks.finishedOn(today).finished.map((t) => t.projectId)).toEqual([line])
    expect(c.tasks.carryList(addDays(today, 1)).tasks.map((t) => t.projectId).sort()).toEqual([press, press, line, diary].sort())
  })
  it('같은 글과 기한의 할 일이 둘이면 줄마다 센다', async () => {
    const { c, press, line, diary } = await setup()
    c.entries.create({ content: `## 가 ${MARK}\n- [ ] 점검 >${today}\n## 나 #3라인_설비\n- [ ] 점검 >${today}\n## 다\n- [ ] 점검 >${today}`, projectId: diary })
    expect(c.tasks.list().map((t) => t.projectId).sort()).toEqual([press, line, diary].sort())
  })
  it('기억해 둔 답은 기록을 고치면 버린다', async () => {
    const { c, press, line } = await setup()
    const id = c.entries.create({ content: `- [ ] 일 ${MARK} >${today}\n- [ ] 둘 ${MARK}` }).id
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
    c.entries.update(id, { content: `- [ ] 일 #3라인_설비 >${today}\n- [ ] 둘` })
    expect(projectsOf(c)).toEqual({ 일: line, 둘: null })
    // 고친 시각이 같게 남는 쓰기(맞추기가 시각을 되돌리는 경우)도 알림을 받으면 다시 읽는다
    const heading = (mark: string): string => `## 절 ${mark}\n- [ ] 일 >${today}\n- [ ] 둘`
    c.entries.update(id, { content: heading(MARK) })
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
    const stamp = c.entries.require(id).updatedAt
    c.db.run('UPDATE entries SET content = ? WHERE id = ?', [heading('#3라인_설비'), id])
    c.db.run('UPDATE entries SET updated_at = ? WHERE id = ?', [stamp, id])
    c.changed('content', [id])
    expect(projectsOf(c)).toEqual({ 일: line, 둘: line })
  })
  it('프로젝트가 바뀌면 버린다. 지운 프로젝트는 없는 이름이고 보관한 프로젝트는 읽는다', async () => {
    const { c, press, line, diary } = await setup()
    c.entries.create({ content: `- [ ] 일 ${MARK} >${today}\n- [ ] 둘 ${MARK}`, projectId: diary })
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
    c.projects.update(press, { status: 'archive' })
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
    c.projects.update(press, { name: '프레스 증설' })
    expect(projectsOf(c)).toEqual({ 일: diary, 둘: diary })
    c.projects.update(press, { name: '프레스 교체' })
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
    const twin = c.projects.create({ name: '프레스교체', parentId: line }).id
    expect(projectsOf(c)).toEqual({ 일: diary, 둘: diary })
    c.projects.remove(twin)
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
    const undo = c.projects.remove(press)
    expect(projectsOf(c)).toEqual({ 일: diary, 둘: diary })
    c.projects.undoRemove(undo!)
    expect(projectsOf(c)).toEqual({ 일: press, 둘: press })
  })
  it('알림에는 표시를 뗀 이름이 보인다', async () => {
    const { c } = await setup()
    c.entries.create({ content: `- [ ] 업체 전화 ${MARK} 14:00 >${today}` })
    expect(c.tasks.timed(today, today).map((a) => a.title)).toEqual(['업체 전화'])
  })
})

describe('사용자가 표시를 뒤에 적은 할 일', () => {
  const late = `업체 전화 @정서연 14:00 ${MARK}`
  it('끝낼 때 표시를 이름 바로 뒤로 옮겨, 5.28.0도 끝낸 날과 사람을 읽는다', async () => {
    const { c, press } = await setup()
    const id = c.entries.create({ content: `- [ ] ${late} >${today}` }).id
    c.toggleTask(c.tasks.list()[0]!.id, true)
    expect(c.entries.require(id).content).toBe(`- [x] 업체 전화 ${MARK} ✅ ${today} @정서연 14:00 >${today}`)
    expect(c.tasks.list({ includeDone: true }).map((t) => t.projectId)).toEqual([press])
  })
  it('반복 할 일의 다음 줄도 5.28.0이 읽는 차례로 만든다', async () => {
    const { c } = await setup()
    const id = c.entries.create({ content: `- [ ] 보고 (매일) ${MARK} >${today}` }).id
    c.toggleTask(c.tasks.list()[0]!.id, true)
    const next = c.entries.require(id).content.split('\n')[0]!
    expect(next).toBe(`- [ ] 보고 ${MARK} (매일) >${addDays(today, 1)}`)
    expect(older.taskParts(`보고 ${MARK} (매일)`).rule).toBe('매일')
  })
  it('옮겨 온 줄도 5.28.0이 읽는 차례로 적는다', async () => {
    const { c } = await setup()
    c.entries.create({ entryDate: addDays(today, -1), content: `- [ ] ${late}` })
    c.carryOver(c.tasks.carryList(today).tasks)
    expect(c.entries.journal(today)!.content).toContain(`- [ ] 업체 전화 ${MARK} @정서연 14:00 >${today}`)
  })
})

describe('못 끝낸 할 일을 다른 기록으로 옮길 때', () => {
  it('그 줄이 따르던 프로젝트가 옮길 자리와 다르면 적어 주고, 되돌리면 글자까지 같다', async () => {
    const { c, press, diary } = await setup()
    const was = ['- [ ] 기록을 따름', '## 점검 #3라인_설비', '- [ ] 제목을 따름 @김 14:00', `- [ ] 적어 둠 ${MARK}`, '  - [ ] 아래 줄'].join('\r\n')
    const from = c.entries.create({ content: was, projectId: diary, entryDate: addDays(today, -1) }).id
    const { undo } = c.carryOver(c.tasks.carryList().tasks)
    const to = c.entries.journal(today, false)!
    expect(to.content.split('\n').map((l) => l.replace('\r', '')).filter((l) => l.includes('[ ]'))).toEqual([
      `- [ ] 기록을 따름 #일지_모음 >${today}`,
      `- [ ] 제목을 따름 #3라인_설비 @김 14:00 >${today}`,
      `- [ ] 적어 둠 ${MARK} >${today}`,
      // 윗줄의 표시를 따르므로 아래 줄에는 적지 않는다
      `  - [ ] 아래 줄 >${today}`
    ])
    expect(projectsOf(c)['적어 둠']).toBe(press)
    c.undoCarry(undo)
    expect(c.entries.require(from).content).toBe(was)
    expect(c.entries.require(to.id).content).toBe(undo.before)
  })
  it('옮길 자리가 같은 프로젝트면 적지 않는다', async () => {
    const { c, press, diary } = await setup()
    const to = c.entries.create({ content: '# 회의\n\n## 할 일\n', projectId: diary }).id
    const from = c.entries.create({ content: '- [ ] 같음\n## 절 #프레스_교체\n- [ ] 다름\n', projectId: diary, entryDate: addDays(today, -1) }).id
    c.carryOver([{ entryId: from, line: 0, text: '같음', dueDate: null }, { entryId: from, line: 2, text: '다름', dueDate: null }], to)
    expect(c.entries.require(to).content).toBe(`# 회의\n\n## 할 일\n\n- [ ] 같음\n- [ ] 다름 ${MARK}\n`)
    expect(projectsOf(c)['다름']).toBe(press)
  })
})

describe('손으로 정한 차례', () => {
  const names = (c: Core): string[] => c.tasks.undated().map((t) => t.text)
  /** 5.28.0이 남긴 차례. 그 버전의 이름을 열쇠로 적었다 */
  const oldOrder = (c: Core, id: string, texts: string[]): void =>
    texts.forEach((t, i) => c.db.run('INSERT INTO task_order (entry_id, name, pos) VALUES (?, ?, ?)', [id, older.taskParts(t).head, i]))

  it('5.28.0에서 정한 차례가 그대로다', async () => {
    const { c } = await setup()
    const lines = ['가', `나 ${MARK}`, `다 ${MARK} @김 14:00`, `라 @김 ${MARK}`, '마 #회의']
    const id = c.entries.create({ content: lines.map((t) => `- [ ] ${t}`).join('\n') }).id
    const want = [lines[3]!, lines[4]!, lines[2]!, lines[0]!, lines[1]!]
    oldOrder(c, id, want)
    expect(names(c)).toEqual(want)
  })
  it('5.29.0에서 정한 차례를 5.28.0도 같은 열쇠로 찾는다', async () => {
    const { c } = await setup()
    const lines = [`라 @김 ${MARK}`, `나 ${MARK}`, '가']
    const id = c.entries.create({ content: lines.map((t) => `- [ ] ${t}`).join('\n') }).id
    const want = [lines[2]!, lines[0]!, lines[1]!]
    c.tasks.reorder(want.map((text) => ({ entryId: id, text })))
    expect(names(c)).toEqual(want)
    const kept = new Map(c.db.all('SELECT name, pos FROM task_order WHERE entry_id = ?', [id]).map((r) => [r['name'], r['pos']]))
    expect(want.map((t) => kept.get(older.taskParts(t).head))).toEqual([0, 1, 2])
  })
})

interface Pc { c: Core; sync(): Promise<SyncResult> }
async function pair(): Promise<[Pc, Pc]> {
  const shared = join(tempDir(), 'shared')
  let clock = Date.parse(`${today}T00:00:00Z`)
  const start = async (name: string): Promise<Pc> => {
    const c = await openCore()
    const store = new SyncStore(c)
    store.setup('t')
    const folder = new SyncFolder(shared, randomUUID().replaceAll('-', '').slice(0, 12))
    const mark = await folder.create()
    const engine = new SyncEngine(c, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
    return { c, sync: () => engine.run(mark) }
  }
  return [await start('A'), await start('B')]
}

describe('맞추기로 받을 때', () => {
  it('기록과 프로젝트를 받으면 기억해 둔 답을 버린다', async () => {
    const [a, b] = await pair()
    const settle = async (): Promise<void> => { for (let i = 0; i < 3; i++) for (const p of [a, b]) await p.sync() }
    const press = a.c.projects.create({ name: '프레스 교체' }).id
    const id = a.c.entries.create({ title: '회의', content: `- [ ] 일 ${MARK} >${today}` }).id
    await settle()
    expect(projectsOf(b.c)).toEqual({ 일: press })
    a.c.entries.update(id, { content: `- [ ] 일 >${today}` })
    await settle()
    expect(projectsOf(b.c)).toEqual({ 일: null })
    a.c.entries.update(id, { content: `- [ ] 일 ${MARK} >${today}` })
    a.c.projects.update(press, { name: '증설' })
    await settle()
    expect(projectsOf(b.c)).toEqual({ 일: null })
    a.c.projects.update(press, { name: '프레스 교체' })
    await settle()
    expect(projectsOf(b.c)).toEqual({ 일: press })
  })
})
