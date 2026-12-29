/** 트레이와 메뉴 막대에 내는 줄. 글쇠나 창을 열지 않고 멈출 수 있어야 한다 */
import { describe, expect, it, vi } from 'vitest'
import { clipsTray, type TrayStatus } from '../../../../src/main/tools/clips/tray'

const act = () => ({ open: vi.fn(), pause: vi.fn(), restart: vi.fn() })
const at = (s: Partial<TrayStatus>, a = act()) => clipsTray({ mode: 'on', until: null, once: false, ...s }, 1_000_000, a)
const labels = (items: ReturnType<typeof at>): string[] => (items ?? []).map((i) => `${i.label}${i.enabled === false ? ' (못 누름)' : ''}`)

describe('트레이의 줄', () => {
  it('꺼져 있으면 제 줄을 내지 않아, 늘 두는 한 줄만 남는다', () => {
    expect(at({ mode: 'off' })).toBeNull()
  })
  it('모으는 중이면 알리고, 열기와 멈추기를 둔다', () => {
    const a = act()
    const items = at({}, a)!
    expect(labels(items)).toEqual(['클립보드 모으는 중 (못 누름)', '클립보드 모음 열기', '다음 한 번만 빼기', '멈추기'])
    const sub = items[3]!.submenu as { label: string; click: () => void }[]
    expect(sub.map((i) => i.label)).toEqual(['10분', '1시간', '앱을 다시 켤 때까지'])
    for (const i of [items[1]!, items[2]!, ...sub]) (i.click as () => void)()
    expect([a.open.mock.calls.length, a.pause.mock.calls.flat()]).toEqual([1, ['once', '10', '60', 'restart']])
  })
  it('다음 한 번을 빼기로 했으면 다시 누르지 못한다', () => {
    expect(labels(at({ once: true }))).toContain('다음 한 번만 빼기 (못 누름)')
  })
  it('멈췄으면 남은 분을 올려 적고 다시 모으기를 둔다', () => {
    const a = act()
    const items = at({ mode: 'paused', until: 1_000_000 + 7.2 * 60_000 }, a)!
    expect(labels(items)).toEqual(['클립보드 모으기 멈춤 · 8분 남음 (못 누름)', '클립보드 모음 열기', '다시 모으기'])
    ;(items[2]!.click as () => void)()
    expect(a.pause).toHaveBeenCalledWith('none')
    expect(labels(at({ mode: 'paused', until: null }))[0]).toBe('클립보드 모으기 멈춤 (못 누름)')
  })
  it('알림이 끊겼거나 읽기가 막혀 멈췄으면 다시 모으기가 다시 시작한다', () => {
    const a = act()
    const items = at({ mode: 'stopped' }, a)!
    expect(labels(items)[0]).toBe('클립보드 모으기 멈춤 (못 누름)')
    ;(items[2]!.click as () => void)()
    expect(a.restart).toHaveBeenCalled()
  })
})
