/** 단축키 표: 보이는 글, 찾기, 하는 일이 함께 든 표도 그대로 읽는지 */
import { expect, test, vi } from 'vitest'
import { same, tr } from '../../../src/shared/i18n'

vi.stubGlobal('window', { snotion: { platform: 'darwin' } })
const { findKeys, keyGroups, plainKey } = await import('../../../src/renderer/src/features/tools/common/keys/model')
const { GROUPS, paintKeys, SHORTCUTS, TOOL_KEYS } = await import('../../../src/renderer/src/features/tools/paint/shortcuts')

test('자판의 자리를 읽는 글로 바꾼다', () => {
  expect(['Ctrl+Shift+KeyN', 'Ctrl+Digit0', 'Ctrl+Equal', 'BracketLeft', 'Alt+ArrowLeft', 'Shift+Slash', 'Escape', 'Space', 'Home'].map(plainKey))
    .toEqual(['Ctrl+Shift+N', 'Ctrl+0', 'Ctrl+=', '[', 'Alt+←', '?', 'Esc', 'Space', 'Home'])
})
// 동영상 편집의 commands.ts와 같은 모양: 하는 일과 전문가 표시가 함께 있다
const VIDEO = {
  toggle: { label: same('재생과 멈춤'), group: 'play', keys: ['Space', 'KeyK'], run: () => {} },
  larger: { label: same('넓게 보기'), group: 'view', keys: ['Ctrl+Equal', 'Ctrl+Shift+Equal'], repeat: true, run: () => {} },
  turn: { label: same('전환 넣기'), group: 'put', keys: ['KeyT'], expert: true, run: () => {} },
  open: { label: same('영상 열기…'), group: 'file', run: () => {} }
} as const
const groups = keyGroups({ play: same('재생'), put: same('넣기'), view: same('시간 줄'), file: same('파일') }, VIDEO)
test('묶음의 차례대로 놓고, 글쇠가 없는 일과 빈 묶음은 뺀다', () => {
  expect(groups).toEqual([
    { id: 'play', title: '재생', rows: [{ label: '재생과 멈춤', keys: ['Space', 'K'] }] },
    { id: 'put', title: '넣기', rows: [{ label: '전환 넣기', keys: ['T'], expert: true }] },
    { id: 'view', title: '시간 줄', rows: [{ label: '넓게 보기', keys: ['Ctrl+='] }] }
  ])
})
test('이름으로도 키로도 찾는다. 맥의 ⌘로도 찾는다', () => {
  const find = (q: string): string[] => findKeys(paintKeys(), q).flatMap((g) => g.rows.map((r) => r.label))
  expect(find('레이어 복제')).toEqual(['레이어 복제'])
  expect(find('ctrl shift n')).toEqual(['새 레이어'])
  expect(find('⌘')).toContain('저장')
  // 여러 도구가 한 줄에 있어도 도구의 이름으로 찾는다
  expect(find('다각형으로 고르기')).toHaveLength(1)
  expect(find('없는 말')).toEqual([])
  expect(findKeys(groups, '  ')).toEqual(groups)
})
test('그림 편집의 표에는 모든 명령과 모든 도구의 글쇠가 있다', () => {
  const rows = paintKeys().flatMap((g) => g.rows)
  for (const c of Object.values(SHORTCUTS)) expect(rows.find((r) => r.label === tr(c.label).replace('…', ''))?.keys[0], tr(c.label)).toBe(plainKey(c.keys[0]))
  const tools = paintKeys().find((g) => g.id === 'tool')!.rows
  for (const t of Object.values(TOOL_KEYS)) expect(tools.some((r) => r.keys.includes(t.key) && r.words!.includes(tr(t.label))), tr(t.label)).toBe(true)
  expect(paintKeys().map((g) => g.title)).toEqual(Object.values(GROUPS))
  // 같은 이름이 둘 있으면 표의 줄이 섞인다
  expect(new Set(rows.map((r) => r.label)).size).toBe(rows.length)
})
test('한 글쇠가 두 가지 일을 하지 않는다', () => {
  const keys = Object.values(SHORTCUTS).flatMap((c) => [...c.keys] as string[])
  expect(new Set(keys).size).toBe(keys.length)
  // 도구의 글쇠와도 겹치지 않는다
  for (const t of Object.values(TOOL_KEYS)) expect(keys).not.toContain(`Key${t.key}`)
})
