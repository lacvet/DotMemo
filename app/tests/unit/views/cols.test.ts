import { describe, expect, it } from 'vitest'
import { colsWidth, colWidth, fitCols, MIN_TITLE, sideRoom } from '../../../src/renderer/src/features/views/model/cols'

const ALL = ['tasks', 'tags', 'status', 'project', 'entryDate']
describe('목록의 칸 맞추기', () => {
  it('어떤 폭에서도 오른쪽 칸이 제목 자리를 넘지 않는다', () => {
    for (const keys of [ALL, [...ALL, 'priority', 'prop:a', 'prop:b', 'updatedAt'], ['pinned', 'tags', 'prop:a', 'entryDate']])
      for (let w = 480; w <= 1400; w += 20) {
        const got = fitCols(w, keys)
        expect(colsWidth(got), `${w}px ${got}`).toBeLessThanOrEqual(sideRoom(w))
        expect(w - 128 - colsWidth(got)).toBeGreaterThanOrEqual(MIN_TITLE)
        expect(got).toContain('entryDate')
        expect(got).toEqual(keys.filter((k) => got.includes(k)))
      }
  })
  it('태그, 할 일 진행, 상태, 프로젝트 순서로 빼고 넓으면 모두 보인다', () => {
    const steps = new Set<string>()
    for (let w = 1400; w >= 300; w -= 4) steps.add(fitCols(w, ALL).join())
    expect([...steps]).toEqual(['tasks,tags,status,project,entryDate', 'tasks,status,project,entryDate', 'status,project,entryDate', 'project,entryDate', 'entryDate'])
  })
  it('넘치지 않던 폭에서는 칸을 빼지 않는다', () => expect(fitCols(985, ALL)).toEqual(ALL))
  it('사용자 속성은 태그와 진행률 다음에 뒤에서부터 뺀다', () => {
    expect(fitCols(730, ['prop:a', 'prop:b', 'tasks', 'entryDate'])).toEqual(['prop:a', 'prop:b', 'entryDate'])
    expect(fitCols(600, ['prop:a', 'prop:b', 'tasks', 'entryDate'])).toEqual(['prop:a', 'entryDate'])
  })
  it('다른 해의 날짜가 있을 때만 날짜 칸을 넓히고, 그때도 제목 자리를 남긴다', () => {
    expect([colWidth('entryDate'), colWidth('entryDate', true), colWidth('project', true)]).toEqual([76, 98, colWidth('project')])
    for (let w = 1400; w >= 700; w -= 20) expect(w - 128 - colsWidth(fitCols(w, ALL, true), true), `${w}px`).toBeGreaterThanOrEqual(MIN_TITLE)
  })
})
