/** 단축키의 표: 겹치지 않고, 화면에 보일 이름이 있고, 설명서와 맞는지 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { findKeys, plainKey } from '../../../../src/renderer/src/features/tools/common/keys/model'
import { tr } from '../../../../src/shared/i18n'

vi.mock('../../../../src/renderer/src/lib/api', () => ({ api: { on: () => () => {}, video: {} }, isMac: false }))
vi.mock('../../../../src/renderer/src/ui', () => ({ confirm: async () => true }))
const { canDo, COMMANDS, commandFor, GROUPS, INSERTS, keyOf, tip, videoKeys } = await import('../../../../src/renderer/src/features/tools/video/commands')
type Command = NonNullable<ReturnType<typeof commandFor>>
const all = Object.entries<Command>(COMMANDS)

describe('단축키의 표', () => {
  it('한 글쇠는 한 가지 일만 한다', () => {
    const keys = all.flatMap(([, c]) => c.keys)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
    for (const [id, c] of all) for (const k of c.keys) expect(commandFor(k), id).toBe(c)
  })
  it('이름이 서로 다르고 묶음마다 하나는 있다', () => {
    expect(new Set(all.map(([, c]) => c.label)).size).toBe(all.length)
    expect(new Set(all.map(([, c]) => c.group))).toEqual(new Set(Object.keys(GROUPS)))
  })
  it('누르는 차례는 Ctrl, Alt, Shift, 글쇠다. 다르게 적으면 듣지 못한다', () => {
    for (const [id, c] of all) for (const k of c.keys) expect(k, id).toMatch(/^(Ctrl\+)?(Alt\+)?(Shift\+)?[A-Za-z]+\d?$/)
  })
  it('나누기는 S와 Ctrl+B가 모두 듣는다', () => {
    expect([commandFor('KeyS'), commandFor('Ctrl+KeyB')]).toEqual([COMMANDS.cut, COMMANDS.cut])
  })
  it('화면에 보일 글쇠로 바꾼다', () => {
    expect(['Ctrl+Shift+KeyN', 'Digit1', 'ArrowLeft', 'Ctrl+Minus', 'Escape', 'Space'].map(plainKey)).toEqual(['Ctrl+Shift+N', '1', '←', 'Ctrl+-', 'Esc', 'Space'])
    expect(tip('cut')).toEqual({ label: '나누기', shortcut: 'S' })
    expect(INSERTS.map(keyOf)).toEqual(['1', '2', '3', '4', '5'])
  })
  it('프로젝트를 열지 않았을 때는 여는 것만 듣는다', () => {
    expect(all.filter(([, c]) => canDo(c)).map(([id]) => id)).toEqual(['open', 'create', 'help'])
  })
  it("'?'와 설정의 표에 모든 일이 있고, 전문가 모드에서만 듣는 것은 그렇다고 적는다", () => {
    const rows = videoKeys().flatMap((g) => g.rows)
    for (const [id, c] of all) expect(rows.find((r) => r.label === tr(c.label)), id).toMatchObject({ keys: expect.arrayContaining([plainKey(c.keys[0]!)]), ...(c.expert && { expert: true }) })
    expect(rows.filter((r) => r.expert).map((r) => r.label)).toEqual(['누른 채 영상 위를 끌어 구간 고르기', ...all.filter(([, c]) => c.expert).map(([, c]) => c.label)])
    // 같은 이름이 둘 있으면 표의 줄이 섞인다
    expect(new Set(rows.map((r) => r.label)).size).toBe(rows.length)
    expect(findKeys(videoKeys(), '나누기').flatMap((g) => g.rows.map((r) => r.label))).toEqual(['나누기'])
  })
  it('설명서의 동영상 편집에 적은 글쇠는 표에 있다', () => {
    const guide = readFileSync(resolve(import.meta.dirname, '../../../../src/renderer/src/features/settings/guide.ts'), 'utf8')
    const part = guide.slice(guide.indexOf("id: 'video'"), guide.indexOf("id: 'video'") + 9000).split(/\n {2}\},?\n/)[0]!
    const said = [...part.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]!)
    expect(said.length).toBeGreaterThan(8)
    const known = new Set([...all.flatMap(([, c]) => c.keys.map(plainKey)), 'Enter', 'Shift', 'Alt', 'Shift+Enter', 'Tab'])
    expect(said.filter((k) => !known.has(k))).toEqual([])
  })
})
