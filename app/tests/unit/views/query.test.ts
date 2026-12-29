import { describe, expect, it } from 'vitest'
import { buildFields, changeFor, coerce, isTold, type Field, type ValueMap } from '../../../src/renderer/src/features/views/model/fields'
import { createFrom, effectiveSorts, filterEntries, groupEntries, groupValue, legacySort, moveChange, searchEntries, sortEntries, withSorts, type Condition } from '../../../src/renderer/src/features/views/model/query'
import { scopeCreate, scopeFilter, scopeTitle } from '../../../src/renderer/src/features/views/model/scope'
import { def, entry, project, tag } from './helpers'

const TODAY = '2026-12-22' // 화요일
const projects = [project('p1', 'ORB 업무'), project('p2', '회의', 'p1')]
const tags = [tag('업무'), tag('업무/개발'), tag('개인')]
const defs = [def('num', 'number'), def('sel', 'select', [{ id: 'a', label: '가', color: '#111' }, { id: 'b', label: '나', color: '#222' }]), def('multi', 'multiSelect', [{ id: 'x', label: 'X', color: '#111' }, { id: 'y', label: 'Y', color: '#222' }]), def('end', 'date'), def('ok', 'checkbox'), def('memo', 'text')]
const fields = new Map(buildFields(projects, tags, defs).map((f) => [f.key, f]))
const F = (k: string): Field => fields.get(k)!
const run = (list: ReturnType<typeof entry>[], conditions: Condition[], match: 'and' | 'or' = 'and', values: ValueMap = {}): string[] =>
  filterEntries(list, { conditions, match }, fields, values, TODAY).map((e) => e.id)

it('카드에는 새 기록에 저절로 붙는 값과 빈 값을 적지 않는다', () => {
  const told = (o: Parameters<typeof entry>[0], props?: ValueMap[string]): string[] => ['status', 'priority', 'project', 'tags', 'tasks', 'favorite', 'entryDate', 'prop:num'].filter((k) => isTold(entry(o), F(k), props))
  expect(told({})).toEqual(['entryDate'])
  expect(told({ status: 'Waiting', priority: 'Low', projectId: 'p1', tags: [tag('업무')], taskTotal: 2, isFavorite: true }, { num: 0 })).toEqual(['status', 'priority', 'project', 'tags', 'tasks', 'favorite', 'entryDate', 'prop:num'])
})
describe('필터', () => {
  const a = entry({ id: 'a', title: '주간 회의', status: 'Waiting', priority: 'High', projectId: 'p2', tags: [tag('업무/개발')], entryDate: '2026-12-20', wordCount: 120 })
  const b = entry({ id: 'b', title: '설계 문서', status: 'Active', projectId: 'p1', tags: [tag('개인')], entryDate: '2026-12-10', wordCount: 5, isFavorite: true })
  const c = entry({ id: 'c', title: '', status: 'Done', entryDate: '2027-01-02' })
  const all = [a, b, c]

  it('그리고 / 또는', () => {
    const cond: Condition[] = [{ field: 'status', op: 'is', value: ['Waiting', 'Active'] }, { field: 'favorite', op: 'is', value: true }]
    expect(run(all, cond)).toEqual(['b'])
    expect(run(all, cond, 'or')).toEqual(['a', 'b'])
  })
  it('값을 고르지 않은 조건과 없는 속성은 무시한다', () => {
    expect(run(all, [{ field: 'status', op: 'is', value: [] }, { field: 'prop:gone', op: 'is', value: 'x' }, { field: 'title', op: 'contains' }], 'or')).toEqual(['a', 'b', 'c'])
  })
  it('글자 조건은 대소문자와 한글 정규화 차이를 무시한다', () => {
    expect(run(all, [{ field: 'title', op: 'contains', value: '회의'.normalize('NFD') }])).toEqual(['a'])
    expect(run(all, [{ field: 'title', op: 'empty' }])).toEqual(['c'])
    expect(run(all, [{ field: 'title', op: 'notContains', value: '회의' }])).toEqual(['b', 'c'])
  })
  it('상위 태그는 하위 태그를 포함한다', () => {
    expect(run(all, [{ field: 'tags', op: 'contains', value: ['업무'] }])).toEqual(['a'])
    expect(run(all, [{ field: 'tags', op: 'notContains', value: ['업무'] }])).toEqual(['b', 'c'])
    expect(run(all, [{ field: 'tags', op: 'empty' }])).toEqual(['c'])
  })
  it('날짜 범위와 비교', () => {
    expect(run(all, [{ field: 'entryDate', op: 'within', value: 'past7' }])).toEqual(['a'])
    // 12월 20일은 지난주 일요일, 27일은 이번 주 일요일이다
    expect(run([...all, entry({ id: 'd', entryDate: '2026-12-21' }), entry({ id: 'e', entryDate: '2026-12-27' })], [{ field: 'entryDate', op: 'within', value: 'thisWeek' }])).toEqual(['d', 'e'])
    expect(run(all, [{ field: 'entryDate', op: 'onOrBefore', value: '2026-12-10' }])).toEqual(['b'])
    expect(run(all, [{ field: 'entryDate', op: 'after', value: 'today' }])).toEqual(['c'])
  })
  it('사용자 속성', () => {
    const v: ValueMap = { a: { num: 3, sel: 'a', multi: ['x', 'y'], end: '2026-12-25', ok: true, memo: '메모' }, b: { num: 10, sel: 'b' } }
    expect(run(all, [{ field: 'prop:num', op: 'gt', value: 3 }], 'and', v)).toEqual(['b'])
    expect(run(all, [{ field: 'prop:num', op: 'ne', value: 3 }], 'and', v)).toEqual(['b', 'c'])
    expect(run(all, [{ field: 'prop:sel', op: 'isNot', value: ['a'] }], 'and', v)).toEqual(['b', 'c'])
    expect(run(all, [{ field: 'prop:multi', op: 'contains', value: ['y'] }], 'and', v)).toEqual(['a'])
    expect(run(all, [{ field: 'prop:ok', op: 'is', value: false }], 'and', v)).toEqual(['b', 'c'])
    expect(run(all, [{ field: 'prop:end', op: 'notEmpty' }], 'and', v)).toEqual(['a'])
  })
  it('빠른 검색은 제목·태그·프로젝트와 본문 결과를 함께 본다', () => {
    const name = (id: string | null): string => projects.find((p) => p.id === id)?.name ?? ''
    expect(searchEntries(all, '회의 주간', name).map((e) => e.id)).toEqual(['a'])
    expect(searchEntries(all, 'orb', name).map((e) => e.id)).toEqual(['b'])
    expect(searchEntries(all, '없는말', name, new Set(['c'])).map((e) => e.id)).toEqual(['c'])
  })
})

describe('정렬', () => {
  it('여러 기준, 빈 값은 항상 마지막, 고정은 항상 먼저', () => {
    const v: ValueMap = { a: { num: 2 }, b: { num: 1 }, d: { num: 2 } }
    const list = [entry({ id: 'a', title: '나' }), entry({ id: 'b', title: '가' }), entry({ id: 'c', title: '다' }), entry({ id: 'd', title: '가' }), entry({ id: 'p', title: '하', isPinned: true })]
    const ids = (dir: 'asc' | 'desc'): string[] => sortEntries(list, [{ field: 'prop:num', dir }, { field: 'title', dir: 'asc' }], fields, v).map((e) => e.id)
    expect(ids('asc')).toEqual(['p', 'b', 'd', 'a', 'c'])
    expect(ids('desc')).toEqual(['p', 'd', 'a', 'b', 'c'])
  })
  it('우선순위는 긴급도 순서, 제목은 숫자를 수로 비교한다', () => {
    const list = [entry({ id: 'n', priority: 'Normal', title: '10회' }), entry({ id: 'c', priority: 'Critical', title: '2회' }), entry({ id: 'l', priority: 'Low', title: '1회' })]
    expect(sortEntries(list, [{ field: 'priority', dir: 'desc' }], fields, {}).map((e) => e.id)).toEqual(['c', 'n', 'l'])
    expect(sortEntries(list, [{ field: 'title', dir: 'asc' }], fields, {}).map((e) => e.id)).toEqual(['l', 'c', 'n'])
  })
  it('전에 정렬한 차례를 주어도 결과는 같다', () => {
    // 같은 씨앗이면 같은 자료가 나온다
    let x = 7
    const rnd = (n: number): number => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor((x / 2147483648) * n) }
    const make = (i: number) => entry({
      id: `s${i}`, title: rnd(9) ? `기록 ${rnd(300)}` : '', wordCount: rnd(40), isPinned: !rnd(30), entryDate: `2026-${String(1 + rnd(12)).padStart(2, '0')}-10`, tags: rnd(3) ? [] : [tag('업무')],
      priority: (['Low', 'Normal', 'High'] as const)[rnd(3)]!, createdAt: `2026-01-01T00:00:0${rnd(10)}.000Z`
    })
    for (const sorts of [[], [{ field: 'entryDate', dir: 'desc' }], [{ field: 'title', dir: 'asc' }, { field: 'wordCount', dir: 'desc' }], [{ field: 'tags', dir: 'desc' }, { field: 'priority', dir: 'asc' }]] as const) {
      const list = Array.from({ length: 900 }, (_, i) => make(i))
      const before = sortEntries(list, sorts, fields, {})
      // 몇 개를 고치고, 빼고, 더한 뒤 섞는다
      const next = [...list.map((e, i) => (rnd(20) ? e : { ...make(i), id: e.id })).filter(() => rnd(15)), ...Array.from({ length: 40 }, (_, i) => make(1000 + i))]
      for (let i = next.length - 1; i > 0; i--) { const j = rnd(i + 1); [next[i], next[j]] = [next[j]!, next[i]!] }
      const plain = sortEntries(next, sorts, fields, {})
      expect(plain).toHaveLength(next.length)
      expect(sortEntries(next, sorts, fields, {}, true, before)).toEqual(plain)
      expect(sortEntries(next, sorts, fields, {}, true, [...before].reverse())).toEqual(plain)
    }
  })
  it('구버전 정렬 설정을 기본값으로 쓴다', () => {
    expect(legacySort({ sort_mode: '날짜순', sort_ascending: 'false' })).toEqual([{ field: 'entryDate', dir: 'desc' }])
    expect(legacySort({ sort_mode: '제목순', sort_ascending: 'false' })).toEqual([{ field: 'title', dir: 'asc' }])
    expect(legacySort({ sort_mode: '단어수순', sort_ascending: 'true' })).toEqual([{ field: 'wordCount', dir: 'asc' }])
    expect(effectiveSorts({ sort: 'updatedAt', ascending: true }, {})).toEqual([{ field: 'updatedAt', dir: 'asc' }])
    const cfg = withSorts({}, [{ field: 'title', dir: 'asc' }, { field: 'prop:num', dir: 'desc' }])
    expect([cfg.sort, cfg.ascending, cfg.sorts?.length]).toEqual(['title', true, 2])
    expect(withSorts(cfg, [])).toMatchObject({ sorts: undefined, sort: undefined })
  })
})

describe('묶기', () => {
  it('상태는 빈 묶음까지, 우선순위는 긴급부터', () => {
    const list = [entry({ status: 'Done' }), entry({ status: 'Active' })]
    expect(groupEntries(list, F('status'), {}, { showEmpty: true }).map((g) => [g.label, g.entries.length])).toEqual([['진행', 1], ['대기', 0], ['완료', 1], ['보류', 0]])
    expect(groupEntries(list, F('priority'), {}, { showEmpty: true }).map((g) => g.key)).toEqual(['Critical', 'High', 'Normal', 'Low'])
  })
  it('프로젝트 없는 기록은 미분류로 마지막에, 태그는 여러 묶음에', () => {
    const list = [entry({ projectId: null }), entry({ projectId: 'p2', tags: [tag('업무'), tag('개인')] })]
    expect(groupEntries(list, F('project'), {}).map((g) => g.label)).toEqual(['ORB 업무 / 회의', '미분류'])
    expect(groupEntries(list, F('tags'), {}).map((g) => [g.key, g.entries.length])).toEqual([['업무', 1], ['개인', 1], ['', 1]])
  })
  it('날짜 상대 묶음과 방향', () => {
    const list = ['2026-12-30', TODAY, '2026-12-21', '2026-12-17', '2026-12-01', '2026-11-02', '2025-11-02'].map((d) => entry({ entryDate: d }))
    const labels = ['예정', '오늘', '어제', '지난 7일', '지난 30일', '2026년 11월', '2025년 11월']
    expect(groupEntries(list, F('entryDate'), {}, { today: TODAY }).map((g) => g.label)).toEqual(labels)
    expect(groupEntries(list, F('entryDate'), {}, { today: TODAY, ascending: true }).map((g) => g.label)).toEqual([...labels].reverse())
    expect(groupEntries(list, F('entryDate'), {}, { today: TODAY, unit: 'month' }).map((g) => g.key)).toEqual(['2026-12', '2026-11', '2025-11'])
  })
  it('묶음 이동은 그 속성만 바꾼다', () => {
    const e = entry({ id: 'm', tags: [tag('업무'), tag('개인')] })
    expect(moveChange(e, F('status'), {}, 'Active', 'Done')).toEqual({ patch: { status: 'Done' } })
    expect(moveChange(e, F('project'), {}, 'p1', '')).toEqual({ patch: { projectId: null } })
    expect(moveChange(e, F('tags'), {}, '업무', '업무/개발')).toEqual({ patch: { tags: ['개인', '업무/개발'] } })
    expect(moveChange(e, F('prop:sel'), {}, '', 'b')).toEqual({ prop: { id: 'sel', value: 'b' } })
    expect(moveChange(e, F('prop:multi'), { m: { multi: ['x', 'y'] } }, 'x', '')).toEqual({ prop: { id: 'multi', value: null } })
    expect(moveChange(e, F('status'), {}, 'Done', 'Done')).toBeNull()
    expect(moveChange(e, F('wordCount'), {}, '1', '2')).toBeNull()
    expect(groupValue(F('entryDate'), 'past7', TODAY)).toBeUndefined()
  })
})

describe('속성 값', () => {
  it('종류를 바꾼 뒤 남은 옛 값을 새 종류로 읽는다', () => {
    const opts = defs[1]!.options
    expect(coerce('12', 'number', [])).toBe(12)
    expect(coerce('열둘', 'number', [])).toBeNull()
    expect(coerce(['a', 'zzz'], 'select', opts)).toBe('a')
    expect(coerce('a', 'multi', opts)).toEqual(['a'])
    expect(coerce(['a', 'b'], 'text', opts)).toBe('가, 나')
    expect(coerce('2026-12-22', 'date', [])).toBe('2026-12-22')
    expect(coerce(undefined, 'bool', [])).toBe(false)
  })
  it('잘못된 날짜와 읽기 전용 속성은 쓰지 않는다', () => {
    expect(changeFor(F('entryDate'), '2026-1-1')).toBeNull()
    expect(changeFor(F('entryDate'), null)).toBeNull()
    expect(changeFor(F('updatedAt'), TODAY)).toBeNull()
  })
})

describe('새 기록 초기값', () => {
  it('범위와 조건에서 정할 수 있는 값을 채운다', () => {
    const r = createFrom({ tags: ['개인'] }, { conditions: [{ field: 'status', op: 'is', value: ['Waiting'] }, { field: 'tags', op: 'contains', value: ['업무'] }, { field: 'prop:sel', op: 'is', value: ['b'] }, { field: 'entryDate', op: 'within', value: 'thisWeek' }] }, fields, [changeFor(F('project'), 'p1')], TODAY)
    expect(r.data).toEqual({ tags: ['개인', '업무'], status: 'Waiting', entryDate: TODAY, projectId: 'p1' })
    expect(r.props).toEqual([{ id: 'sel', value: 'b' }])
    expect(createFrom({}, { match: 'or', conditions: [{ field: 'status', op: 'is', value: ['Done'] }] }, fields).data).toEqual({ tags: undefined })
  })
  it('범위 해석', () => {
    expect(scopeFilter('project:p1')).toEqual({ projectId: 'p1', includeSubprojects: true })
    expect(scopeFilter('tag:업무:외부')).toEqual({ tag: '업무:외부' })
    expect(scopeFilter('smart:x')).toBeNull()
    expect(scopeTitle('project:p2', new Map(projects.map((p) => [p.id, p])), [])).toBe('회의')
    expect(scopeCreate('favorites')).toEqual({ isFavorite: true })
  })
})
