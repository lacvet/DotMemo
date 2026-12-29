/** 다른 앱에서도 듣는 단축키. 진짜로 등록하지 않는다 */
import { describe, expect, it, vi } from 'vitest'
import { GlobalKeys } from '../../../src/main/platform/global-keys'

const A = 'v5_global_capture_shortcut'
const B = 'v5_tool_capture_key'
function keys(platform: NodeJS.Platform = 'win32', taken: string[] = []): { g: GlobalKeys; on: Set<string>; ran: string[] } {
  const on = new Set<string>()
  const ran: string[] = []
  const os = {
    registerShortcut: vi.fn((k: string) => {
      if (taken.includes(k) || on.has(k)) return false
      on.add(k)
      return true
    }),
    unregisterShortcut: (k: string) => void on.delete(k)
  }
  const jobs = [{ setting: A, name: '빠른 메모', run: () => void ran.push('memo') }, { setting: B, name: '화면 캡처', run: () => void ran.push('capture') }]
  return { g: new GlobalKeys(os, jobs, platform), on, ran }
}

describe('전역 단축키', () => {
  it('설정대로 등록하고, 비우면 뺀다', () => {
    const { g, on } = keys()
    g.apply({ [A]: 'Ctrl+Alt+N', [B]: 'Ctrl+Alt+X' })
    expect([...on]).toEqual(['Control+Alt+N', 'Control+Alt+X'])
    g.apply({ [A]: '', [B]: 'Ctrl+Alt+X' })
    expect([...on]).toEqual(['Control+Alt+X'])
    expect(g.state()).toEqual([{ setting: A, name: '빠른 메모', keys: '', error: null }, { setting: B, name: '화면 캡처', keys: 'Ctrl+Alt+X', error: null }])
  })
  it('다른 프로그램이 쓰는 것이면 알리고, 전에 쓰던 것은 그대로 듣는다', () => {
    const { g, on } = keys('win32', ['Control+Alt+Q'])
    g.apply({ [A]: '', [B]: 'Ctrl+Alt+X' })
    expect(g.set(B, 'Ctrl+Alt+Q')).toContain('다른 프로그램')
    expect([...on]).toEqual(['Control+Alt+X'])
    expect(g.state()[1]).toMatchObject({ keys: 'Ctrl+Alt+X', error: null })
  })
  it('켤 때부터 겹치면 상태에 까닭이 남는다', () => {
    const { g } = keys('win32', ['Control+Alt+X'])
    g.apply({ [A]: 'Ctrl+Alt+N', [B]: 'Ctrl+Alt+X' })
    expect(g.state()[1]).toMatchObject({ keys: '', error: expect.stringContaining('다른 프로그램') })
  })
  it('앱 안의 다른 전역 단축키와 같으면 그 이름을 알린다', () => {
    const { g } = keys()
    g.apply({ [A]: 'Ctrl+Alt+N', [B]: 'Ctrl+Alt+X' })
    expect(g.set(B, 'Ctrl+Alt+N')).toContain('빠른 메모')
  })
  it('운영체제가 화면을 찍을 때 쓰는 단축키는 받지 않는다', () => {
    for (const k of ['Ctrl+Shift+3', 'Ctrl+Shift+4', 'Ctrl+Shift+5', 'Ctrl+Shift+6']) expect(keys('darwin').g.set(B, k), k).toContain('맥이 화면을 찍을 때')
    for (const k of ['PrintScreen', 'Alt+PrintScreen', 'Shift+S']) expect(keys('win32').g.set(B, k), k).toContain('포함한 조합')
  })
  it('정책이 끈 도구의 단축키는 듣지 않고, 정책이 풀리면 다시 듣는다', () => {
    const { g, on } = keys()
    const s = { [A]: 'Ctrl+Alt+N', [B]: 'Ctrl+Alt+X' }
    g.apply(s, (x) => x === B)
    expect([...on]).toEqual(['Control+Alt+N'])
    expect(g.state()[1]).toMatchObject({ keys: '', error: null })
    g.apply(s)
    expect(on.has('Control+Alt+X')).toBe(true)
  })
})

describe('쓰는 동안에만 듣는 키', () => {
  const C = 'v5_tool_steps_shot'
  function held(taken: string[] = []): ReturnType<typeof keys> {
    const base = keys('win32', taken)
    const os = { registerShortcut: (k: string) => !taken.includes(k) && !base.on.has(k) && !!base.on.add(k), unregisterShortcut: (k: string) => void base.on.delete(k) }
    return { ...base, g: new GlobalKeys(os, [{ setting: A, name: '빠른 메모', run: () => {} }, { setting: C, name: '한 장 찍기' }], 'win32') }
  }
  it('설정만 읽어서는 등록하지 않고, 잡은 동안에만 듣고, 놓으면 바로 뺀다', () => {
    const { g, on } = held()
    g.apply({ [A]: '', [C]: 'Ctrl+Shift+X' })
    expect([...on]).toEqual([])
    expect(g.hold(C, 'Ctrl+Shift+X', () => {})).toBeNull()
    expect([...on]).toEqual(['Control+Shift+X'])
    g.release(C)
    g.release(C)
    expect([...on]).toEqual([])
    expect(g.hold(C, 'Ctrl+Shift+X', () => {})).toBeNull()
    expect([...on]).toEqual(['Control+Shift+X'])
  })
  it('다른 프로그램이 쓰는 조합이면 까닭을 알리고, 다른 단축키를 정할 때 겹치는지 본다', () => {
    expect(held(['Control+Shift+X']).g.hold(C, 'Ctrl+Shift+X', () => {})).toContain('다른 프로그램')
    const { g, on } = held()
    g.apply({ [A]: '', [C]: 'Ctrl+Shift+X' })
    expect(g.set(A, 'Ctrl+Shift+X')).toContain('한 장 찍기')
    expect(g.set(C, 'Ctrl+Alt+Y')).toBeNull()
    expect([...on]).toEqual([])
  })
  it('비운 설정은 잡을 것이 없다', () => {
    const { g, on } = held()
    expect(g.hold(C, '', () => {})).toBeNull()
    expect([...on]).toEqual([])
  })
})
