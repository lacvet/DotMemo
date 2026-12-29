import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { findMarks, projectMarks, stripMarks } from '../../../src/shared/project-line'
import { eachLine } from '../../../src/shared/task-scan'
import { openCore } from './helpers'

interface Text { id: string; content: string }
const texts = (c: Core): Text[] => c.db.all<Text>('SELECT id, content FROM entries WHERE deleted_at IS NULL ORDER BY rowid')
const table = (c: Core) => projectMarks(c.db.all('SELECT id, name, parent_id AS parentId FROM projects'))
/** 표시를 뺀 나머지와, 표시가 차례로 가리키는 프로젝트 */
const read = (content: string, marks: ReturnType<typeof table>) => {
  const lines = content.split('\n')
  const aimed: string[][] = []
  eachLine(content, (_, i) => {
    let out = lines[i]!
    const found = findMarks(out, marks)
    for (const m of [...found].reverse()) out = out.slice(0, m.from) + out.slice(m.to)
    lines[i] = out
    aimed[i] = found.map((m) => m.id)
  })
  return { rest: lines.join('\n'), aimed }
}
/** 일을 하고, 표시의 글자 말고는 그대로이며 가리키던 프로젝트가 같은지 본다 */
function keeps<R>(c: Core, op: () => R): R {
  const [before, marks] = [texts(c), table(c)]
  const out = op()
  const after = new Map(texts(c).map((e) => [e.id, e.content]))
  const next = table(c)
  for (const e of before) {
    const [a, b] = [read(e.content, marks), read(after.get(e.id)!, next)]
    expect(b.rest).toBe(a.rest)
    expect(b.aimed).toEqual(a.aimed)
  }
  return out
}
async function setup() {
  const c = await openCore()
  const make = (name: string, parentId?: string | null) => c.renaming.create({ name, parentId }).id
  const l3 = make('3라인'), l4 = make('4라인'), f2 = make('2공장')
  const check = make('점검', l4)
  const press = make('프레스 교체')
  const entry = (content: string, more: Record<string, unknown> = {}) => {
    const id = c.entries.create({ content, entryDate: '2026-12-21' }).id
    if (Object.keys(more).length) c.entries.update(id, more)
    return id
  }
  const body = (id: string): string => c.entries.require(id).content
  return { c, make, l3, l4, f2, check, press, entry, body }
}
const DAY = '# 업무 #3라인\r\n- [ ] 전화 #프레스_교체 @김 14:00 >2026-12-28\r\n  - 메모 #점검, 확인\r\n```\r\n#점검 코드\r\n```\r\n`#점검` [[#점검]] <!-- #점검 -->\r\n#점검 그리고 #4라인/점검.\r\n'

describe('이름이 바뀌면 적은 표시를 다시 적는다', () => {
  it('이름 바꾸기: 코드는 두고 CRLF까지 그대로다. 잠근 것과 보관한 것은 고치고 휴지통은 두며 버전을 남긴다', async () => {
    const { c, check, entry, body } = await setup()
    const day = entry(DAY)
    const locked = entry('- 잠금 #점검', { isLocked: true })
    const archived = entry('- 보관 #점검', { isArchived: true })
    const gone = entry('- 버린 것 #점검')
    c.entries.remove([gone])
    const before = body(gone)
    const got = keeps(c, () => c.renaming.update(check, { name: '일일 점검' }))
    expect(body(day)).toBe(DAY.replace('메모 #점검', '메모 #일일_점검').replace('\r\n#점검 그리고 #4라인/점검.', '\r\n#일일_점검 그리고 #일일_점검.'))
    expect(body(locked)).toBe('- 잠금 #일일_점검')
    expect(body(archived)).toBe('- 보관 #일일_점검')
    expect(body(gone)).toBe(before)
    expect(got.marks).toMatchObject({ changed: 3, missed: 0 })
    expect(c.snapshots.list(day).map((s) => s.content)).toEqual([DAY])
    // 색만 바꾸면 읽지도 않는다
    expect(c.renaming.update(check, { color: '#112233' }).marks).toBeUndefined()
  })
  it('옮기기와 상위의 이름 바꾸기', async () => {
    const { c, l4, f2, check, make, entry, body } = await setup()
    make('점검', f2)
    const id = entry('- 하나 #4라인/점검\n- 둘 #2공장/점검')
    keeps(c, () => c.renaming.update(l4, { name: '5라인' }))
    expect(body(id)).toBe('- 하나 #5라인/점검\n- 둘 #2공장/점검')
    keeps(c, () => c.renaming.reorder([{ id: check, parentId: null, sortOrder: 0 }]))
    expect(body(id)).toBe('- 하나 #점검\n- 둘 #2공장/점검')
  })
  it('만들기: 맨이름이 뜻을 바꾸지 않게 상위를 붙인다. 되돌릴 이름은 없다', async () => {
    const { c, f2, make, entry, body } = await setup()
    const id = entry('- 배관 #점검')
    const got = keeps(c, () => c.renaming.create({ name: '점검', parentId: f2 }))
    expect(body(id)).toBe('- 배관 #4라인/점검')
    expect(got.marks).toEqual({ changed: 1, missed: 0, undo: null })
    const other = entry('- 새 것 #2공장/점검')
    keeps(c, () => make('점검'))
    expect(body(other)).toBe('- 새 것 #2공장/점검')
  })
  it('최상위를 다른 하위와 같은 이름으로 바꾼다', async () => {
    const { c, l3, entry, body } = await setup()
    const id = entry('- 하나 #점검\n- 둘 #3라인')
    keeps(c, () => c.renaming.update(l3, { name: '점검' }))
    expect(body(id)).toBe('- 하나 #4라인/점검\n- 둘 #점검')
  })
  it('새 이름을 줄에 적을 수 없으면 글자를 두고 센다', async () => {
    const { c, press, entry, body } = await setup()
    const id = entry('- 전화 #프레스_교체')
    const got = c.renaming.update(press, { name: '납품 #2' })
    expect(body(id)).toBe('- 전화 #프레스_교체')
    expect(got.marks).toMatchObject({ changed: 0, missed: 1 })
  })
  it('할 일은 같은 것으로 남는다. 한 기록의 여럿이 바뀌어도 id와 차례가 그대로다', async () => {
    const { c, press, entry } = await setup()
    entry('- [ ] 가 #프레스_교체 >2026-12-28\n- [ ] 나 #프레스_교체 >2026-12-28')
    entry('- [ ] 다 >2026-12-28')
    const rows = () => c.tasks.list({ from: '2026-12-28', to: '2026-12-28' }).map((t) => [t.id, stripMarks(t.text)])
    const before = rows()
    expect(before.map((r) => r[1])).toEqual(['가', '나', '다'])
    c.renaming.update(press, { name: '프레스 2호' })
    expect(rows()).toEqual(before)
  })
  it('한 기록에서 두 할 일의 이름이 서로 맞바뀌어도 손으로 정한 차례가 둘 다 남는다', async () => {
    const c = await openCore()
    const line = c.projects.create({ name: '4라인' }).id
    const top = c.projects.create({ name: '점검' }).id
    const sub = c.projects.create({ name: '점검', parentId: line }).id
    const { id } = c.entries.create({ title: '맞바꿈', content: '- [ ] 확인 #점검\n- [ ] 확인 #4라인/점검\n- [ ] 다른 일' })
    const all = c.tasks.undated()
    const at = (project: string | null) => all.find((t) => t.projectId === project)!
    c.tasks.reorder([at(sub), at(null), at(top)])
    const order = () => c.db.all<{ name: string; pos: number }>('SELECT name, pos FROM task_order WHERE entry_id = ? ORDER BY pos', [id]).map((r) => r.name)
    const [first, , last] = order()
    expect(order()).toHaveLength(3)
    c.renaming.reorder([{ id: top, parentId: line, sortOrder: 0 }, { id: sub, parentId: null, sortOrder: 1 }])
    expect(c.entries.get(id)!.content).toBe('- [ ] 확인 #4라인/점검\n- [ ] 확인 #점검\n- [ ] 다른 일')
    expect(order()).toEqual([last, '다른 일', first])
  })
  it('손으로 정한 할 일의 차례가 이름을 바꿔도 남는다', async () => {
    const { c, press, entry } = await setup()
    entry('- [ ] 가 #프레스_교체\n- [ ] 나 #프레스_교체\n- [ ] 다')
    const names = () => c.tasks.undated().map((t) => stripMarks(t.text))
    const all = c.tasks.undated()
    c.tasks.reorder([all[2]!, all[1]!, all[0]!])
    expect(names()).toEqual(['다', '나', '가'])
    c.renaming.update(press, { name: '프레스 2호' })
    // 이 컴퓨터의 표와 맞추는 행 모두 새 글로 옮긴다
    const keys = c.db.all<{ name: string }>('SELECT name FROM task_order').map((r) => r.name)
    expect(keys.filter((k) => k.includes('프레스_교체'))).toEqual([])
    expect(c.db.get<{ config: string }>('SELECT config FROM saved_views')!.config).not.toContain('프레스_교체')
    expect(names()).toEqual(['다', '나', '가'])
  })
})

describe('되돌리기', () => {
  const rename = async () => {
    const s = await setup()
    const id = s.entry('- 하나 #4라인/점검\n- 둘 #점검\n- 셋 #점검')
    const undo = s.c.renaming.update(s.check, { name: '순회' }).marks!.undo!
    return { ...s, id, undo }
  }
  it('그대로인 줄은 적었던 글자까지 돌아온다', async () => {
    const { c, id, undo, body } = await rename()
    expect(body(id)).toBe('- 하나 #순회\n- 둘 #순회\n- 셋 #순회')
    expect(keeps(c, () => c.renaming.undo(undo))).toEqual({ left: 0 })
    expect(body(id)).toBe('- 하나 #4라인/점검\n- 둘 #점검\n- 셋 #점검')
  })
  it('그사이 고친 줄과 새로 적은 줄도 같은 프로젝트를 가리킨 채 옛 이름이 된다', async () => {
    const { c, id, undo, body } = await rename()
    c.entries.update(id, { content: '- 하나 #순회\n- 둘 고침 #순회\n- 셋 #순회\n- 넷 #순회' })
    keeps(c, () => c.renaming.undo(undo))
    expect(body(id)).toBe('- 하나 #4라인/점검\n- 둘 고침 #점검\n- 셋 #점검\n- 넷 #점검')
  })
  it('그사이 옛 이름의 다른 프로젝트가 생기면 그쪽으로 가지 않는다', async () => {
    const { c, check, id, undo, make, body } = await rename()
    const root = make('점검')
    const mine = keeps(c, () => c.renaming.undo(undo))
    expect(mine).toEqual({ left: 0 })
    expect(body(id)).toBe('- 하나 #4라인/점검\n- 둘 #4라인/점검\n- 셋 #4라인/점검')
    expect(findMarks(body(id).split('\n')[1]!, table(c))[0]!.id).toBe(check)
    expect(root).not.toBe(check)
  })
  it('다시 바꾼 뒤에는 되돌리지 않는다', async () => {
    const { c, check, id, undo, body } = await rename()
    c.renaming.update(check, { name: '돌기' })
    expect(c.renaming.undo(undo)).toBeNull()
    expect(body(id)).toBe('- 하나 #돌기\n- 둘 #돌기\n- 셋 #돌기')
  })
})

describe('저장하기 전에 알리는 것', () => {
  it('다른 자리의 같은 이름과, 같은 자리의 같은 이름', async () => {
    const { c, f2, l4, entry } = await setup()
    entry('- #점검')
    entry('- #점검\n- #4라인/점검')
    expect(c.renaming.check({ id: null, name: '점검', parentId: f2 })).toEqual({ samePlace: null, other: { where: '4라인', mark: '점검', full: '4라인/점검', entries: 2 } })
    expect(c.renaming.check({ id: null, name: '점검', parentId: l4 })).toEqual({ samePlace: '점검', other: null })
    expect(c.renaming.check({ id: null, name: '배관', parentId: null })).toEqual({ samePlace: null, other: null })
    expect(table(c).resolve('점검')).not.toBeNull()
  })
})

describe('지운 뒤 (지금의 동작)', () => {
  it('최상위를 지우면 맨이름이 남은 같은 이름의 하위로 이어진다. 되돌리면 다시 최상위다', async () => {
    const { c, check, make, entry, body } = await setup()
    const root = make('점검')
    const id = entry('- 일 #점검')
    expect(table(c).resolve('점검')).toBe(root)
    const undo = c.projects.remove(root)!
    expect(body(id)).toBe('- 일 #점검')
    expect(table(c).resolve('점검')).toBe(check)
    c.projects.undoRemove(undo)
    expect(table(c).resolve('점검')).toBe(root)
  })
})
