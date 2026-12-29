import { describe, expect, it } from 'vitest'
import type { EntrySummary, Project, SmartFolder, Tag } from '../../../src/shared/types'
import { ALL_TAGS, ENTRY_LIMIT, buildProjectTree, buildTagTree, canExpand, canNest, flattenTree, moveProject, parentIndex, shiftProject, topTags, type ProjectNode, type TreeInput } from '../../../src/renderer/src/features/shell/tree'

const project = (id: string, parentId: string | null = null, more: Partial<Project> = {}): Project =>
  ({ id, name: id, parentId, color: '#000000', icon: null, status: 'active', isPinned: false, sortOrder: 0, ...more }) as Project
const entry = (id: string, more: Partial<EntrySummary> = {}): EntrySummary => ({ id, title: id, projectId: null, parentId: null, tags: [], ...more }) as EntrySummary
const tag = (name: string): Tag => ({ id: name, name, color: '#000000', createdAt: '' })
const shape = (nodes: ProjectNode[]): unknown[] => nodes.map((n) => (n.children.length ? [n.project.id, shape(n.children)] : n.project.id))
const input = (more: Partial<TreeInput> = {}): TreeInput => ({
  expanded: new Set(), closed: new Set(), showArchived: false, unassigned: 0, children: new Map(),
  favorites: { data: [] }, projects: { data: [] }, smart: { data: [] }, tags: { data: [] }, ...more
})

describe('프로젝트 계층', () => {
  const all = [project('a'), project('b', 'a'), project('c', 'b'), project('d')]

  it('부모 아래로 묶는다', () => {
    expect(shape(buildProjectTree(all))).toEqual([['a', [['b', ['c']]]], 'd'])
  })
  it('부모가 보관되면 하위 프로젝트를 가장 가까운 조상 아래에 보인다', () => {
    const list = [project('a'), project('b', 'a', { status: 'archive' }), project('c', 'b')]
    expect(shape(buildProjectTree(list))).toEqual([['a', ['c']]])
    expect(shape(buildProjectTree(list, true))).toEqual([['a', [['b', ['c']]]]])
  })
  it('없는 부모와 순환 참조가 있어도 모두 보인다', () => {
    const flat = JSON.stringify(shape(buildProjectTree([project('x', 'gone'), project('p', 'q'), project('q', 'p')])))
    for (const id of ['x', 'p', 'q']) expect(flat).toContain(`"${id}"`)
  })
  it('3단계를 넘기거나 자기 하위로 옮기지 못한다', () => {
    expect(canNest(all, 'd', 'b')).toBe(true)
    expect(canNest(all, 'd', 'c')).toBe(false)
    expect(canNest(all, 'a', 'd')).toBe(false)
    expect(canNest(all, 'a', 'c')).toBe(false)
    expect(canNest(all, 'a', 'a')).toBe(false)
    expect(canNest(all, null, 'c')).toBe(false)
    expect(canNest(all, null, 'b')).toBe(true)
    expect(canNest(all, 'c', null)).toBe(true)
  })
  it('놓은 자리에 맞춰 형제 순서를 다시 매긴다', () => {
    const list = [project('a'), project('b'), project('c'), project('in', 'a')]
    expect(moveProject(list, 'c', 'a', 'before')?.map((p) => p.id)).toEqual(['c', 'a', 'b'])
    expect(moveProject(list, 'a', 'b', 'after')?.map((p) => p.id)).toEqual(['b', 'a', 'c'])
    expect(moveProject(list, 'c', 'a', 'inside')).toEqual([{ id: 'in', parentId: 'a', sortOrder: 0 }, { id: 'c', parentId: 'a', sortOrder: 1 }])
    expect(moveProject(list, 'a', 'a', 'inside')).toBeNull()
    expect(moveProject(all, 'a', 'd', 'inside')).toBeNull()
  })
  it('키보드로 한 칸씩 옮기고 끝에서는 멈춘다', () => {
    const list = [project('a'), project('b')]
    expect(shiftProject(list, 'b', -1)?.map((p) => p.id)).toEqual(['b', 'a'])
    expect(shiftProject(list, 'b', 1)).toBeNull()
    expect(shiftProject(list, 'a', -1)).toBeNull()
  })
})

describe('태그 계층', () => {
  it('상위 태그가 없어도 경로로 묶고, 빈 단계가 있는 이름은 그대로 둔다', () => {
    const tree = buildTagTree([tag('업무/회의'), tag('개인'), tag('업무/개발/웹'), tag('a//b')])
    expect(tree.map((n) => n.name)).toEqual(expect.arrayContaining(['업무', '개인', 'a//b']))
    const work = tree.find((n) => n.name === '업무')!
    expect(work.tag).toBeNull()
    expect(work.children.map((n) => n.label)).toEqual(['개발', '회의'])
    expect(work.children[0]!.children[0]!.name).toBe('업무/개발/웹')
  })
})

describe('줄 목록', () => {
  const kinds = (i: TreeInput): string[] => flattenTree(i).map((r) => r.key)

  it('비어 있으면 만들기 안내만 보인다', () => {
    expect(kinds(input())).toEqual(['section:projects', 'projects:empty'])
  })
  it('펼친 프로젝트의 기록과 하위 기록을 깊이에 맞게 늘어놓는다', () => {
    const rows = flattenTree(input({
      projects: { data: [project('a'), project('b', 'a')] },
      expanded: new Set(['project:a', 'entry:e1']),
      children: new Map([['project:a', { data: [entry('e1'), entry('e2')] }], ['entry:e1', { data: [entry('e3')] }]])
    }))
    expect(rows.slice(1, 6).map((r) => [r.key, 'depth' in r ? r.depth : -1])).toEqual([
      ['project:a', 0], ['project:b', 1], ['project:a/entry:e1', 1], ['project:a/entry:e1/entry:e3', 2], ['project:a/entry:e2', 1]
    ])
    expect(parentIndex(rows, 4)).toBe(3)
    expect(parentIndex(rows, 3)).toBe(1)
  })
  it('서로를 부모로 둔 기록에서 끝없이 돌지 않는다', () => {
    const rows = flattenTree(input({
      projects: { data: [project('a')] }, expanded: new Set(['project:a', 'entry:x', 'entry:y']),
      children: new Map([['project:a', { data: [entry('x')] }], ['entry:x', { data: [entry('y')] }], ['entry:y', { data: [entry('x')] }]])
    }))
    const last = rows.find((r) => r.key === 'project:a/entry:x/entry:y/entry:x')!
    expect(canExpand(last)).toBe(false)
    expect(rows.length).toBeLessThan(10)
  })
  it('기록이 많으면 잘라서 모두 보기로 잇는다', () => {
    const many = Array.from({ length: ENTRY_LIMIT + 1 }, (_, n) => entry(`e${n}`))
    const rows = flattenTree(input({ projects: { data: [project('a')] }, expanded: new Set(['project:a']), children: new Map([['project:a', { data: many }]]) }))
    expect(rows.filter((r) => r.kind === 'entry')).toHaveLength(ENTRY_LIMIT)
    expect(rows.find((r) => r.kind === 'more')).toMatchObject({ scope: 'project:a' })
  })
  it('불러오기에 실패한 구역만 다시 시도를 보인다', () => {
    const rows = flattenTree(input({ smart: { error: true }, projects: { data: [project('a')] } }))
    expect(rows.filter((r) => r.kind === 'hint')).toEqual([expect.objectContaining({ key: 'smart:error', retry: true })])
    expect(rows.some((r) => r.kind === 'project')).toBe(true)
  })
  it('접은 구역의 내용은 넣지 않는다', () => {
    expect(kinds(input({ projects: { data: [project('a')] }, smart: { data: [{ id: 's' } as SmartFolder] }, closed: new Set(['projects', 'smart']) }))).toEqual(['section:projects', 'section:smart'])
  })
  it('태그는 모두 보기를 골랐을 때만 트리에 넣는다', () => {
    const tags = { data: [tag('업무/회의'), tag('개인')] }
    expect(kinds(input({ tags }))).not.toContain('section:tags')
    expect(kinds(input({ tags, expanded: new Set([ALL_TAGS]) }))).toEqual(expect.arrayContaining(['section:tags', 'tag:개인', 'tag:업무']))
  })
  it('자주 쓰는 태그는 많이 쓴 순서로 여섯 개까지, 쓰지 않는 태그는 뺀다', () => {
    const list = Array.from({ length: 9 }, (_, i) => ({ ...tag(`t${i}`), entryCount: i }))
    expect(topTags(list).map((t) => t.name)).toEqual(['t8', 't7', 't6', 't5', 't4', 't3'])
  })
})
