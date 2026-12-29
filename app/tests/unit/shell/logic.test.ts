// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Tag } from '../../../src/shared/types'
import { diffVersions } from '../../../src/renderer/src/features/shell/diff'
import { cleanTag, parseDateInput, suggestTags } from '../../../src/renderer/src/features/shell/input'
import { highlight, rank, scoreText } from '../../../src/renderer/src/features/shell/match'

// 공통 스토어가 불러올 때 window.snotion을 참조한다
let persist: typeof import('../../../src/renderer/src/features/shell/persist')
beforeAll(async () => {
  vi.stubGlobal('snotion', new Proxy({}, { get: () => new Proxy({}, { get: () => () => Promise.resolve(null) }) }))
  persist = await import('../../../src/renderer/src/features/shell/persist')
})

describe('검색 점수', () => {
  it('완전, 접두, 포함, 여러 낱말, 순서 일치 순으로 높다', () => {
    const scores = [scoreText('주간 회의', '주간 회의'), scoreText('주간 회의', '주간'), scoreText('주간 회의', '회의'), scoreText('주간 업무 회의', '회의 주간'), scoreText('Release note', 'rnt')]
    expect(scores).toEqual([120, 100, 85, 65, 50])
  })
  it('초성으로 찾는다', () => {
    expect(scoreText('주간 회의', 'ㅈㄱㅎㅇ')).toBe(74)
    expect(scoreText('주간 회의', 'ㅎㅇ')).toBe(70)
    expect(scoreText('주간 회의', 'ㅁ')).toBe(0)
  })
  it('빈 검색어와 정규식 특수문자를 안전하게 다룬다', () => {
    expect(scoreText('a', '')).toBe(0)
    expect(scoreText('C++ (정리)', 'c++ (')).toBe(100)
    expect(scoreText('abc', '.*')).toBe(0)
  })
  it('동점이면 원래 순서를 지킨다', () => {
    expect(rank(['회의 b', '회의 a', '회의', '기타'], (t) => scoreText(t, '회의'), 3).map((r) => r.item)).toEqual(['회의', '회의 b', '회의 a'])
  })
  it('강조 조각을 이어 붙이면 원문과 같다', () => {
    const parts = highlight('회의록과 회의 준비', ['회의', '회의록'])
    expect(parts.map((p) => p.text).join('')).toBe('회의록과 회의 준비')
    expect(parts.filter((p) => p.hit).map((p) => p.text)).toEqual(['회의록', '회의'])
    expect(highlight('İstanbul', ['stan'])).toEqual([{ text: 'İstanbul', hit: false }])
  })
})

describe('입력 정리', () => {
  it('여러 날짜 형식을 받고 없는 날짜는 거른다', () => {
    for (const v of ['2026-4-8', '2026.04.08', '20260408', '2026. 4. 8.', '4/8']) expect(parseDateInput(v, '2026-12-01')).toBe('2026-04-08')
    for (const v of ['2026-02-30', '2026-13-01', '언젠가', '']) expect(parseDateInput(v)).toBeNull()
  })
  it('태그를 저장 형식으로 맞춘다', () => {
    expect(cleanTag(' #업무 / 회의/ ')).toBe('업무/회의')
    expect(cleanTag('Dev,')).toBe('dev')
    expect(cleanTag('#')).toBe('')
  })
  it('이미 붙은 태그를 빼고 하위 태그를 제안한다', () => {
    const all = [['업무', 1], ['업무/회의', 5], ['업무/개발', 2], ['개인', 9]].map(([name, entryCount]) => ({ id: name, name, entryCount }) as Tag)
    expect(suggestTags(all, '', ['개인']).map((t) => t.name)).toEqual(['업무/회의', '업무/개발', '업무'])
    expect(suggestTags(all, '업무/', []).map((t) => t.name)).toEqual(['업무/회의', '업무/개발'])
    expect(suggestTags(all, '회의', []).map((t) => t.name)).toEqual(['업무/회의'])
    expect(suggestTags(all, 'ㄱㅇ', []).map((t) => t.name)).toEqual(['개인'])
  })
})

describe('버전 비교', () => {
  it('바뀐 줄 수와 낱말을 찾는다', () => {
    const r = diffVersions('첫 줄\n가격은 100원\n끝', '첫 줄\n가격은 200원\n끝\n추가')
    expect(r).toMatchObject({ added: 3, removed: 2 })
    const del = r.rows.find((x) => x.kind === 'del')
    expect(del && 'parts' in del && del.parts.filter((p) => p.hit).map((p) => p.text).join('')).toContain('100')
  })
  it('줄바꿈 방식만 다르면 같다고 본다', () => {
    expect(diffVersions('a\r\nb\r\n', 'a\nb\n')).toMatchObject({ added: 0, removed: 0 })
  })
  it('길게 같은 부분은 접는다', () => {
    const same = Array.from({ length: 30 }, (_, i) => `줄 ${i}`).join('\n')
    const r = diffVersions(`${same}\n끝 a\n`, `${same}\n끝 b\n`)
    expect(r.rows[0]).toEqual({ kind: 'gap', count: 27 })
    expect(r.rows).toHaveLength(6)
  })
})

describe('저장 형식', () => {
  it('깨진 사이드바 값은 기본값으로 시작하고 폭을 범위 안에 둔다', () => {
    const base = persist.parseSidebar(undefined)
    expect(base).toMatchObject({ open: true, width: 260, right: null, closed: ['calendar'] })
    expect(persist.parseSidebar('{oops')).toEqual(base)
    expect(persist.parseSidebar('[1]')).toEqual(base)
    expect(persist.parseSidebar(JSON.stringify({ open: false, width: 9999, right: 'x', rightWidth: 1, expanded: ['project:a', 3], closed: [] })))
      .toMatchObject({ open: false, width: 420, right: null, rightWidth: 240, expanded: ['project:a'], closed: [] })
  })
  it('탭을 저장했다가 그대로 되살린다', () => {
    const state = {
      tabs: [{ id: 't1', history: [{ type: 'home' as const }, { type: 'entry' as const, id: 'e1' }], index: 1, pinned: true }, { id: 't2', history: [{ type: 'collection' as const, scope: 'project:p' }], index: 0, pinned: false }],
      activeTab: 't2', split: 'e1'
    }
    expect(persist.parseTabs(persist.serializeTabs(state))).toEqual(state)
    expect(persist.entryIdsOf(state.tabs)).toEqual(['e1'])
  })
  it('알 수 없는 화면이 든 탭만 버리고 위치를 맞춘다', () => {
    const raw = JSON.stringify({ tabs: [{ id: 'a', history: [{ type: 'nope' }, { type: 'home' }, { type: 'entry' }], index: 1 }, { id: 'b', history: [{ type: 'nope' }], index: 0 }], activeTab: 'a' })
    expect(persist.parseTabs(raw)).toEqual({ tabs: [{ id: 'a', history: [{ type: 'home' }], index: 0, pinned: false }], activeTab: 'a', split: null })
    for (const bad of [undefined, '', '{', '{"tabs":[]}', '{"tabs":[null]}']) expect(persist.parseTabs(bad)).toBeNull()
  })
  it('이동 기록이 길어도 현재 위치 앞뒤 20개만 남긴다', () => {
    const history = Array.from({ length: 100 }, (_, i) => ({ type: 'entry' as const, id: `e${i}` }))
    const t = persist.parseTabs(persist.serializeTabs({ tabs: [{ id: 't', history, index: 50, pinned: false }], activeTab: 't', split: null }))!.tabs[0]!
    expect(t.history.length).toBeLessThanOrEqual(40)
    expect(t.history[t.index]).toEqual({ type: 'entry', id: 'e50' })
  })
  it('최근 기록과 검색 기록은 중복 없이 앞에 쌓는다', () => {
    expect(persist.pushRecent('a,b,c', 'b', 2)).toBe('b,a')
    expect(persist.parseHistory(persist.pushHistory(persist.pushHistory('', 'x'), ' y '))).toEqual(['y', 'x'])
    let h = ''
    for (let i = 0; i < 30; i++) h = persist.pushHistory(h, `q${i}`)
    expect(persist.parseHistory(h)).toHaveLength(20)
  })
})
