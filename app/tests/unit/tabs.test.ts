/** 탭: 이미 열린 곳은 그 탭으로 가고, 되살릴 때 고정하지 않은 같은 탭은 하나로 줄인다 */
import { beforeEach, describe, expect, it } from 'vitest'
import { mergeSameTabs, parseTabs, serializeTabs } from '../../src/renderer/src/features/shell/persist'
import { type Route, routeOf, type Tab, useUi } from '../../src/renderer/src/lib/store'

const home: Route = { type: 'home' }
const note = (id: string): Route => ({ type: 'entry', id })
const tab = (id: string, route: Route, pinned = false): Tab => ({ id, history: [route], index: 0, pinned })
const set = (tabs: Tab[], activeTab: string): void => useUi.getState().restoreTabs(tabs, activeTab)
/** 탭마다 지금 보는 곳. 앞의 *는 보고 있는 탭 */
const shown = (): string[] => {
  const { tabs, activeTab } = useUi.getState()
  return tabs.map((t) => {
    const r = routeOf(t)
    return `${t.id === activeTab ? '*' : ''}${r.type === 'entry' ? r.id : r.type}${t.pinned ? '!' : ''}`
  })
}

describe('이미 열린 곳 열기', () => {
  beforeEach(() => set([tab('1', note('a')), tab('2', home)], '2'))

  it('다른 탭에 열려 있으면 그 탭으로 가고 지금 탭은 그대로다', () => {
    useUi.getState().openEntry('a')
    expect(shown()).toEqual(['*a', 'home'])
    useUi.getState().open(home)
    expect(shown()).toEqual(['a', '*home'])
  })

  it('지금 탭이 그곳이면 앞의 같은 탭으로 옮기지 않는다', () => {
    set([tab('1', note('a')), tab('2', note('a'))], '2')
    useUi.getState().openEntry('a')
    expect(useUi.getState().activeTab).toBe('2')
  })

  it('뒤에 열 때는 옮기지 않고, 없는 곳은 지금 탭에 연다', () => {
    useUi.getState().openEntry('a', { newTab: true, background: true })
    expect(shown()).toEqual(['a', '*home'])
    useUi.getState().openEntry('b')
    expect(shown()).toEqual(['a', '*b'])
    useUi.getState().back()
    expect(shown()).toEqual(['a', '*home'])
  })

  it('고정한 탭에 있어도 열려 있는 곳은 그 탭으로 간다', () => {
    set([tab('1', home, true), tab('2', note('a'))], '1')
    useUi.getState().openEntry('a')
    expect(shown()).toEqual(['home!', '*a'])
  })
})

describe('되살릴 때 줄이기', () => {
  const merged = (tabs: Tab[], active: string): string[] => mergeSameTabs(tabs, active).map((t) => t.id)

  it('고정하지 않은 같은 탭은 첫 것만 남기고, 보던 탭이 있으면 그것을 남긴다', () => {
    const tabs = [tab('1', note('a')), tab('2', home), tab('3', note('a')), tab('4', note('a')), tab('5', note('b'))]
    expect(merged(tabs, '2')).toEqual(['1', '2', '5'])
    expect(merged(tabs, '4')).toEqual(['2', '4', '5'])
  })

  it('고정한 탭은 줄이지 않고, 고정하지 않은 것과 견주지도 않는다', () => {
    const tabs = [tab('1', note('a'), true), tab('2', note('a'), true), tab('3', note('a')), tab('4', note('a'))]
    expect(merged(tabs, '1')).toEqual(['1', '2', '3'])
    expect(merged(tabs, '4')).toEqual(['1', '2', '4'])
  })

  it('지금 보는 곳이 같으면 뒤로 가기 기록이 달라도 같은 탭이다', () => {
    const long: Tab = { id: '2', history: [home, note('a')], index: 1, pinned: false }
    expect(merged([tab('1', note('a')), long], '2')).toEqual(['2'])
    expect(mergeSameTabs([tab('1', note('a')), long], '2')[0]!.history).toEqual([home, note('a')])
  })

  it('5.27.0이 저장한 탭은 그대로 읽히고, 줄여 저장한 것도 같은 모양이다', () => {
    const saved = serializeTabs({ tabs: [tab('1', note('a')), tab('2', home), tab('3', note('a'))], activeTab: '2', split: null })
    const read = parseTabs(saved)!
    const again = serializeTabs({ ...read, tabs: mergeSameTabs(read.tabs, read.activeTab) })
    expect(JSON.parse(again)).toEqual({ v: 1, tabs: [tab('1', note('a')), tab('2', home)], activeTab: '2', split: null })
  })
})
