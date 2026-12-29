// @vitest-environment happy-dom
import { beforeAll, expect, it, vi } from 'vitest'

// 화면 모듈은 불러올 때 window.snotion을 참조한다
let stateText: typeof import('../../../src/renderer/src/features/settings/PickEntries').stateText
let interruptedReplace: typeof import('../../../src/renderer/src/features/shell/many').interruptedReplace
beforeAll(async () => {
  vi.stubGlobal('snotion', new Proxy({}, { get: () => new Proxy({}, { get: () => () => Promise.resolve(null) }) }))
  stateText = (await import('../../../src/renderer/src/features/settings/PickEntries')).stateText
  interruptedReplace = (await import('../../../src/renderer/src/features/shell/many')).interruptedReplace
}, 30_000)

it('무엇이 다른지 짧게 적는다', () => {
  expect(stateText({ state: 'changed', differs: ['content'] })).toBe('내용이 다름')
  expect(stateText({ state: 'changed', differs: ['tags', 'properties'] })).toBe('태그, 속성이 다름')
  expect(stateText({ state: 'changed', differs: ['status', 'priority'] })).toBe('상태, 우선순위가 다름')
  expect(stateText({ state: 'changed', differs: ['content', 'tags', 'icon'] }, 2)).toBe('내용, 태그 외 1개가 다름')
  expect([stateText({ state: 'same' }), stateText({ state: 'missing' })]).toEqual(['같음', '지금 없음'])
})
it('끝내지 못한 바꾸기를 되돌렸다고 알린다', () => {
  expect(interruptedReplace({})).toBeNull()
  expect(interruptedReplace({ v5_replace_note: '' })).toBeNull()
  expect(interruptedReplace({ v5_replace_note: '{"kept":[]}' })).toBe('앱이 꺼져 끝내지 못한 바꾸기를 처음으로 되돌렸습니다.')
  expect(interruptedReplace({ v5_replace_note: '{"kept":["가","","나","다"]}' })).toBe('앱이 꺼져 끝내지 못한 바꾸기를 처음으로 되돌렸습니다. 그 뒤에 고친 기록은 바뀐 채로 두었습니다: 가, 제목 없음, 나 외 1개')
})
