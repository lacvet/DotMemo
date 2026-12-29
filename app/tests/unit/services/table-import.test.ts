/** 표의 줄을 기록으로 만들고 되돌리기. 자료는 지어낸 것이다 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../src/main/core'
import { installIpc, registerApi } from '../../../src/main/ipc'
import { inlineRunner } from '../../../src/main/services/jobs'
import { TableImport, type TableHost } from '../../../src/main/services/table-import'
import type { TableCreate } from '../../../src/shared/tables'
import { settle, team } from '../sync/team'
import { openCore, PNG, tempDir } from './helpers'

const ipc: { call?: (...a: unknown[]) => Promise<{ ok: boolean }> } = {}
vi.mock('electron', () => ({ ipcMain: { handle: (_: string, fn: never) => { ipc.call = fn } }, app: {}, BrowserWindow: {}, shell: {}, dialog: {} }))

const option = (id: string, label: string): { id: string; label: string; color: string } => ({ id, label, color: 'gray' })
function request(n = 3, over: Partial<TableCreate> = {}): TableCreate {
  return {
    file: '거래처.xlsx',
    project: { name: '거래처 목록' },
    defs: [{ key: 'kind', name: '분류', type: 'select', options: [option('o1', '용역'), option('o2', '물품')] }, { key: 'price', name: '월 단가', type: 'number', options: [] }],
    options: [],
    columns: ['kind', 'status', 'price', 'entryDate'],
    rows: Array.from({ length: n }, (_, i) => ({
      data: { title: `거래처 ${i + 1}`, content: `메모 ${i + 1}`, entryDate: '2026-12-01', status: 'Waiting' as const, tags: ['거래'] },
      props: [{ key: 'kind', value: i % 2 ? 'o2' : 'o1' }, { key: 'price', value: (i + 1) * 10 }]
    })),
    ...over
  }
}
function service(core: Core, host: Partial<TableHost> = {}): TableImport {
  return new TableImport({ core, reader: () => inlineRunner, progress: () => {}, pause: async () => {}, ...host })
}
const live = (core: Core): string[] => core.entries.list({ sort: 'entryDate' }).map((e) => e.title)
const trash = (core: Core): number => core.entries.list({ deleted: true }).length
const names = (core: Core): string[] => core.projects.list().map((p) => p.name)
const defNames = (core: Core): string[] => core.properties.defs().map((d) => d.name)
const idOf = (core: Core, title: string): string => core.db.get<{ id: string }>('SELECT id FROM entries WHERE title = ?', [title])!.id

describe('만들기', () => {
  it('프로젝트, 속성, 선택지, 표 보기를 만들고 파일의 차례대로 보인다', async () => {
    const core = await openCore()
    const seen: number[] = []
    const made = (await service(core, { progress: (p) => seen.push(p) }).create(request()))!
    expect(made).toMatchObject({ entries: 3, file: '거래처.xlsx' })
    expect(names(core)).toEqual(['거래처 목록'])
    expect(defNames(core)).toEqual(['분류', '월 단가'])
    for (const sort of ['entryDate', 'createdAt'] as const) expect(core.entries.list({ sort, projectId: made.projectId! }).map((e) => e.title)).toEqual(['거래처 1', '거래처 2', '거래처 3'])
    expect(core.entries.list({ sort: 'manual', ascending: true }).map((e) => e.title)).toEqual(['거래처 1', '거래처 2', '거래처 3'])
    const first = core.entries.get(idOf(core, '거래처 1'))!
    expect(first).toMatchObject({ content: '메모 1', entryDate: '2026-12-01', status: 'Waiting', projectId: made.projectId })
    expect(first.tags.map((t) => t.name)).toEqual(['거래'])
    const [kind, price] = core.properties.defs()
    expect(core.properties.values([first.id])[first.id]).toEqual({ [kind!.id]: 'o1', [price!.id]: 10 })
    const [view] = core.views.list(`project:${made.projectId}`)
    expect(view).toMatchObject({ type: 'table', config: { visibleProps: [`prop:${kind!.id}`, 'status', `prop:${price!.id}`, 'entryDate'] } })
    expect(seen.at(-1)).toBe(100)
  })
  it('있는 프로젝트에는 선택지만 더하고 보기를 만들지 않는다. 알림은 끝에 한 번이다', async () => {
    const scopes: string[] = []
    const core = await openCore(tempDir(), (s) => scopes.push(s))
    const project = core.projects.create({ name: '기존' })
    const def = core.properties.saveDef({ name: '분류', type: 'select', projectId: project.id, options: [option('old', '임대')] })
    scopes.length = 0
    await service(core).create(request(2, { project: { id: project.id }, defs: [], options: [{ defId: def.id, add: [option('n1', '용역')] }], rows: [{ data: { title: '가' }, props: [{ key: def.id, value: 'n1' }] }, { data: { title: '나' }, props: [{ key: def.id, value: 'old' }] }] }))
    expect(core.properties.defs()[0]!.options.map((o) => o.label)).toEqual(['임대', '용역'])
    expect(core.views.list(`project:${project.id}`)).toEqual([])
    expect(scopes.filter((s) => s === 'entries')).toHaveLength(1)
  })
  it('받은 계획을 다시 확인하고, 맞지 않으면 아무것도 쓰지 않는다', async () => {
    const core = await openCore()
    const s = service(core)
    const row = (props: TableCreate['rows'][number]['props'], data: object = {}): TableCreate['rows'] => [{ data: { title: 'x', ...data }, props }]
    const wrong: Partial<TableCreate>[] = [
      { rows: [] }, { rows: request(2001).rows }, { project: { id: 'none' } }, { project: { name: ' ' } }, { project: { id: null } },
      { rows: row([{ key: '없음', value: 'a' }]) }, { rows: row([{ key: 'price', value: '10' }]) }, { rows: row([{ key: 'kind', value: 'o9' }]) },
      { rows: row([], { entryDate: '12/1' }) }, { rows: row([], { status: '끝' }) }, { rows: row([], { tags: [1] }) },
      { defs: Array.from({ length: 101 }, (_, i) => ({ key: `k${i}`, name: `n${i}`, type: 'text' as const, options: [] })) },
      { options: [{ defId: 'none', add: [] }] }
    ]
    for (const over of wrong) await expect(s.create(request(2, over)), JSON.stringify(over).slice(0, 80)).rejects.toThrow('올바르지 않습니다')
    expect([live(core), names(core), defNames(core)]).toEqual([[], [], []])
    await expect(s.create(request(2001, { rows: request(2000).rows }))).resolves.not.toBeNull()
  }, 30_000)
  it('도중에 실패하면 만든 것을 모두 되돌리고 처음의 오류를 알린다', async () => {
    const core = await openCore()
    let calls = 0
    const s = service(core, { pause: async () => { if (++calls === 1) throw new Error('디스크가 가득 찼습니다') } })
    await expect(s.create(request())).rejects.toThrow('디스크가 가득 찼습니다')
    expect([live(core), names(core), defNames(core)]).toEqual([[], [], []])
    expect(trash(core)).toBeGreaterThan(0)
    expect(s.last()).toBeNull()
    await expect(s.create(request())).resolves.not.toBeNull()
  })
  it('취소하면 만든 것을 되돌리고 null이다. 만드는 동안에는 다시 시작할 수 없다', async () => {
    const core = await openCore()
    let s!: TableImport
    let again: Promise<unknown> = Promise.resolve()
    s = service(core, { pause: async () => { again = s.create(request()).catch((e: Error) => e.message); s.cancel() } })
    await expect(s.create(request())).resolves.toBeNull()
    expect(await again).toBe('이미 가져오는 중입니다.')
    expect([live(core), names(core), defNames(core), s.last()]).toEqual([[], [], [], null])
  })
})

describe('표 하나로', () => {
  it('기록 하나를 만들고 읽은 파일을 첨부한다. 표 보기는 없고 되돌릴 수 있다', async () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'a.csv'), '이름,값\n가,1\n')
    const core = await openCore()
    const s = service(core)
    const req = request(1, { defs: [], columns: [], whole: { attach: true }, rows: [{ data: { title: 'a', content: '| 이름 | 값 |' }, props: [] }] })
    await s.read(join(dir, 'a.csv'))
    const made = (await s.create(req))!
    const id = idOf(core, 'a')
    expect(core.attachments.list(id).map((a) => a.fileName)).toEqual(['a.csv'])
    expect(core.views.list(`project:${made.projectId}`)).toEqual([])
    expect(await s.undo(made.undo)).toEqual({ entries: 1, edited: 0, kept: [], cleared: false })
    expect([live(core), names(core)]).toEqual([[], []])
    await expect(s.create(request(2, { whole: { attach: false } }))).rejects.toThrow('올바르지 않습니다')
  })
})

describe('되돌리기', () => {
  it('기록은 휴지통으로, 새 속성과 프로젝트와 표 보기는 지운다. 두 번은 되돌릴 수 없다', async () => {
    const core = await openCore()
    const mine = core.entries.create({ title: '원래 있던 기록' })
    const s = service(core)
    const made = (await s.create(request()))!
    expect(s.last()).toEqual(made)
    await expect(s.undo('다른 번호')).rejects.toThrow('되돌릴 가져오기가 없습니다')
    expect(await s.undo(made.undo)).toEqual({ entries: 3, edited: 0, kept: [], cleared: true })
    expect([live(core), names(core), defNames(core), trash(core)]).toEqual([['원래 있던 기록'], [], [], 3])
    expect(core.views.list(`project:${made.projectId}`)).toEqual([])
    expect(core.entries.get(mine.id)!.deletedAt).toBeNull()
    expect(s.last()).toBeNull()
    await expect(s.undo(made.undo)).rejects.toThrow('되돌릴 가져오기가 없습니다')
  })
  it('가져온 뒤에 고친 기록은 남긴다. 무엇을 고쳤든 알아본다', async () => {
    const core = await openCore()
    const s = service(core)
    const made = (await s.create(request(12)))!
    const [kind, price] = core.properties.defs()
    const id = (n: number): string => idOf(core, `거래처 ${n}`)
    core.entries.update(id(1), { content: '고친 글' })
    core.entries.update(id(2), { status: 'Done' })
    core.entries.update(id(3), { tags: ['거래', '중요'] })
    core.properties.setValue(id(4), price!.id, 999)
    core.attachments.addBytes(id(5), PNG, '그림.png', 'image/png')
    core.reminders.create({ entryId: id(6), title: '전화', remindAt: '2026-12-31T00:00:00.000Z' })
    core.drafts.save(id(7), '거래처 7', '쓰던 글')
    core.entries.update(id(8), { isPinned: true })
    core.entries.update(id(9), { projectId: null })
    core.entries.create({ title: '하위', parentId: id(10) })
    core.entries.remove([id(11)])
    const result = await s.undo(made.undo)
    expect(result).toMatchObject({ entries: 1, edited: 10 })
    expect(live(core).sort()).toEqual(['하위', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `거래처 ${n}`)].sort())
    // 남은 기록이 쓰는 속성과 프로젝트는 남는다
    expect(result.kept.sort()).toEqual(['거래처 목록', '분류', '월 단가'].sort())
    expect(core.properties.values([id(1)])[id(1)]).toMatchObject({ [kind!.id]: 'o1' })
    expect(core.entries.get(id(1))!.projectId).toBe(made.projectId)
  })
  it('새 속성이나 태그를 지운 것은 기록을 고친 것으로 보지 않는다', async () => {
    const core = await openCore()
    const s = service(core)
    const made = (await s.create(request()))!
    core.properties.removeDef(core.properties.defs()[1]!.id)
    core.tags.remove(core.tags.list()[0]!.id)
    expect(await s.undo(made.undo)).toMatchObject({ entries: 3, edited: 0, kept: [] })
    expect([live(core), names(core), defNames(core)]).toEqual([[], [], []])
  })
  it('새 속성을 다른 기록이 쓰거나 사용자가 고쳤으면 남기고 이름을 알린다', async () => {
    const core = await openCore()
    const s = service(core)
    const made = (await s.create(request()))!
    const [kind, price] = core.properties.defs()
    const other = core.entries.create({ title: '따로 쓴 기록' })
    core.properties.setValue(other.id, price!.id, 5)
    core.properties.saveDef({ ...kind!, name: '내가 고친 이름' })
    const result = await s.undo(made.undo)
    expect(result.entries).toBe(3)
    expect(result.kept.sort()).toEqual(['거래처 목록', '내가 고친 이름', '월 단가'].sort())
    expect(core.properties.values([other.id])[other.id]).toEqual({ [price!.id]: 5 })
  })
  it('더한 선택지는 쓰는 기록이 없을 때만 지운다. 있던 속성과 프로젝트는 그대로다', async () => {
    const core = await openCore()
    const project = core.projects.create({ name: '기존' })
    const def = core.properties.saveDef({ name: '분류', type: 'multiSelect', projectId: project.id, options: [option('old', '임대')] })
    const s = service(core)
    const made = (await s.create(request(1, { project: { id: project.id }, defs: [], options: [{ defId: def.id, add: [option('n1', '용역'), option('n2', '물품')] }], rows: [{ data: { title: '가' }, props: [{ key: def.id, value: ['n1', 'n2'] }] }] })))!
    const other = core.entries.create({ title: '따로', projectId: project.id })
    core.properties.setValue(other.id, def.id, ['n2'])
    expect(await s.undo(made.undo)).toEqual({ entries: 1, edited: 0, kept: ['분류: 물품'], cleared: false })
    expect(core.properties.defs()[0]!.options.map((o) => o.label)).toEqual(['임대', '물품'])
    expect(names(core)).toEqual(['기존'])
  })
  it('새 프로젝트는 다른 것이 들었거나 고쳤으면 남긴다', async () => {
    const cases: [string, (core: Core, project: string) => void][] = [
      ['다른 기록', (c, p) => void c.entries.create({ title: '새로 쓴 것', projectId: p })],
      ['휴지통의 다른 기록', (c, p) => c.entries.remove([c.entries.create({ title: '버린 것', projectId: p }).id])],
      ['하위 프로젝트', (c, p) => void c.projects.create({ name: '하위', parentId: p })],
      ['이름을 고침', (c, p) => void c.projects.update(p, { name: '고친 이름' })],
      ['내가 더한 속성', (c, p) => void c.properties.saveDef({ name: '담당', type: 'text', projectId: p })],
      ['내가 더한 보기', (c, p) => void c.views.save({ scope: `project:${p}`, name: '달력', type: 'calendar', config: {} })],
      ['고친 표 보기', (c, p) => void c.views.save({ ...c.views.list(`project:${p}`)[0]!, name: '내 표' })]
    ]
    for (const [name, act] of cases) {
      const core = await openCore()
      const s = service(core)
      const made = (await s.create(request()))!
      act(core, made.projectId!)
      const result = await s.undo(made.undo)
      expect(result.kept, name).toHaveLength(1)
      expect(core.projects.get(made.projectId!), name).not.toBeNull()
      expect(core.views.list(`project:${made.projectId}`).length, name).toBeGreaterThan(0)
      expect(defNames(core).filter((d) => d !== '담당'), name).toEqual([])
    }
  }, 30_000)
  it('다음에 가져오면 앞의 것은 되돌릴 수 없다', async () => {
    const core = await openCore()
    const s = service(core)
    const first = (await s.create(request()))!
    const second = (await s.create(request(2, { project: { name: '둘째' } })))!
    await expect(s.undo(first.undo)).rejects.toThrow()
    expect(await s.undo(second.undo)).toMatchObject({ entries: 2 })
  })
})

describe('되돌리는 사이의 일', () => {
  it('휴지통에서 되살린 기록은 새 속성의 값까지 남고, 그 속성과 프로젝트도 남는다', async () => {
    const core = await openCore()
    let undoing = false
    const s = service(core, { pause: async () => { if (undoing) { undoing = false; core.entries.restore([idOf(core, '거래처 1')]) } } })
    const made = (await s.create(request()))!
    undoing = true
    const result = await s.undo(made.undo)
    expect(live(core)).toEqual(['거래처 1'])
    expect(result.kept.sort()).toEqual(['거래처 목록', '분류', '월 단가'].sort())
    expect(Object.keys(core.properties.values([idOf(core, '거래처 1')])[idOf(core, '거래처 1')]!)).toHaveLength(2)
  })
})

describe('되돌리는 중의 취소', () => {
  it('되돌리기는 취소를 보지 않고 끝까지 한다', async () => {
    const core = await openCore()
    let undoing = false
    let pauses = 0
    let s!: TableImport
    s = service(core, { pause: async () => { if (undoing) { pauses++; s.cancel() } } })
    const made = (await s.create(request(2000)))!
    undoing = true
    expect((await s.undo(made.undo)).entries).toBe(2000)
    // 묶음이 하나면 취소가 끼어들 자리가 없다
    expect(pauses).toBeGreaterThan(1)
    expect([live(core), names(core), defNames(core)]).toEqual([[], [], []])
    expect(trash(core)).toBe(2000)
  }, 60_000)
  it('만들기를 취소한 뒤 한 번 더 눌러도 만든 것이 모두 되돌아간다', async () => {
    const core = await openCore()
    let pressed = false
    let s!: TableImport
    // 절반을 넘겨 만든 뒤에 누르고, 되돌리는 동안에도 계속 누른다
    s = service(core, { progress: (p) => { pressed ||= p >= 60; if (pressed) s.cancel() } })
    await expect(s.create(request(2000))).resolves.toBeNull()
    expect(trash(core)).toBeGreaterThan(1000)
    expect([live(core), names(core), defNames(core), s.last()]).toEqual([[], [], [], null])
  }, 60_000)
})

describe('잠금', () => {
  it('앱이 잠긴 동안에는 읽기, 만들기, 되돌리기를 모두 거부한다', async () => {
    let locked = false
    const ok = async (): Promise<never> => null as never
    registerApi({ tables: { read: ok, create: ok, cancel: ok, undo: ok, last: ok } })
    installIpc({ isLocked: () => locked, callerOf: () => ({ type: 'app' }) })
    const methods = ['read', 'create', 'cancel', 'undo', 'last']
    for (const method of methods) expect((await ipc.call!({}, 'tables', method, [])).ok).toBe(true)
    locked = true
    for (const method of methods) expect((await ipc.call!({}, 'tables', method, [])).ok).toBe(false)
  })
})

describe('도중에 앱이 꺼질 때', () => {
  it('프로젝트, 속성, 표 보기와 아래 줄부터 다 만든 기록이 남는다. 반만 만든 기록은 없다', async () => {
    const dir = tempDir()
    const core = await openCore(dir)
    let stopped!: () => void
    const reached = new Promise<void>((r) => (stopped = r))
    // 첫 묶음 뒤에 영영 돌아오지 않는다. 앱이 꺼진 것과 같다
    void service(core, { pause: () => { stopped(); return new Promise(() => {}) } }).create(request(2000))
    await reached
    const after = await openCore(dir)
    const left = after.entries.list({ sort: 'createdAt' }).map((e) => Number(e.title.split(' ')[1]))
    expect(left.length).toBeGreaterThan(0)
    expect(left.length).toBeLessThan(2000)
    // 파일의 아래 줄부터 남는다
    expect([...left].sort((a, b) => a - b)).toEqual(Array.from({ length: left.length }, (_, i) => 2000 - left.length + 1 + i))
    expect(names(after)).toEqual(['거래처 목록'])
    expect(defNames(after)).toEqual(['분류', '월 단가'])
    expect(after.views.list(`project:${after.projects.list()[0]!.id}`)).toHaveLength(1)
    const values = after.properties.values(after.entries.list({}).map((e) => e.id))
    expect(Object.values(values).map((v) => Object.keys(v).length)).toEqual(Array(left.length).fill(2))
  }, 30_000)
})

describe('두 컴퓨터', () => {
  const state = (core: Core): unknown => ({
    entries: core.db.all('SELECT title, content, deleted_at IS NULL AS live, project_id FROM entries ORDER BY title'),
    projects: core.db.all('SELECT name FROM projects ORDER BY name'),
    defs: core.db.all('SELECT name, options FROM property_defs ORDER BY name'),
    values: core.db.get('SELECT COUNT(*) AS n FROM property_values'),
    views: core.db.all('SELECT name, type FROM saved_views ORDER BY name')
  })
  it('들여오고 되돌린 뒤 두 쪽이 같다', async () => {
    const [a, b] = await team(['a', 'b'])
    const s = service(a!.core)
    const made = (await s.create(request()))!
    await settle(a!, b!)
    expect(state(b!.core)).toEqual(state(a!.core))
    await s.undo(made.undo)
    await settle(a!, b!)
    expect(state(b!.core)).toEqual(state(a!.core))
    expect(live(b!.core)).toEqual([])
  })
  it('다른 컴퓨터에서 고쳐 온 기록은 남긴다', async () => {
    const [a, b] = await team(['a', 'b'])
    const s = service(a!.core)
    const made = (await s.create(request()))!
    await settle(a!, b!)
    b!.core.entries.update(idOf(b!.core, '거래처 2'), { content: '다른 컴퓨터에서 고침' })
    await settle(a!, b!)
    expect(await s.undo(made.undo)).toMatchObject({ entries: 2, edited: 1 })
    await settle(a!, b!)
    expect([live(a!.core), live(b!.core)]).toEqual([['거래처 2'], ['거래처 2']])
  })
})

describe('속도', () => {
  it('2,000줄 × 10열을 10초 안에 만들고, 한 번에 오래 멈추지 않는다. 되돌리기도 같다', async () => {
    const core = await openCore()
    const defs = Array.from({ length: 8 }, (_, i) => ({ key: `k${i}`, name: `속성 ${i}`, type: 'text' as const, options: [] }))
    const req = request(2000, { defs, columns: defs.map((d) => d.key), rows: Array.from({ length: 2000 }, (_, i) => ({ data: { title: `줄 ${i}`, content: '' }, props: defs.map((d) => ({ key: d.key, value: `${d.key}-${i}` })) })) })
    const s = service(core, { pause: () => new Promise((r) => setTimeout(r, 1)) })
    const measure = async <T>(run: () => Promise<T>): Promise<{ out: T; ms: number; longest: number }> => {
      let last = performance.now()
      let longest = 0
      const tick = setInterval(() => { longest = Math.max(longest, performance.now() - last); last = performance.now() }, 5)
      const start = performance.now()
      const out = await run()
      clearInterval(tick)
      return { out, ms: performance.now() - start, longest }
    }
    const made = await measure(() => s.create(req))
    const undone = await measure(() => s.undo(made.out!.undo))
    console.log(`2,000줄: 만들기 ${Math.round(made.ms)}ms (가장 긴 멈춤 ${Math.round(made.longest)}ms), 되돌리기 ${Math.round(undone.ms)}ms (${Math.round(undone.longest)}ms)`)
    expect(made.ms).toBeLessThan(10_000)
    expect(undone.out.entries).toBe(2000)
    // 기준은 50ms다. 다른 시험과 함께 돌 때를 생각해 넉넉히 잡고, 값은 위에 적는다
    expect(made.longest).toBeLessThan(250)
    expect(undone.longest).toBeLessThan(250)
  }, 60_000)
})
