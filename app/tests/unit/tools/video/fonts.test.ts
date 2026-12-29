/** 이 PC의 글꼴 목록 읽기 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryLocalFonts = vi.fn<() => Promise<{ family: string }[]>>()
vi.stubGlobal('window', { queryLocalFonts, setTimeout, clearTimeout })
vi.mock('../../../../src/renderer/src/lib/toast', () => ({ toast: () => {} }))

describe('이 PC의 글꼴', () => {
  beforeEach(() => { vi.resetModules(); queryLocalFonts.mockReset() })
  const load = () => import('../../../../src/renderer/src/features/tools/video/state/fonts')

  it('한 번 읽으면 다시 읽지 않는다. 숨은 글꼴은 빼고 차례로 준다', async () => {
    const { askFonts, useFonts } = await load()
    queryLocalFonts.mockResolvedValue([{ family: '바탕' }, { family: '.숨은 글꼴' }, { family: '돋움' }, { family: '바탕' }])
    await askFonts()
    await askFonts()
    expect(useFonts.getState().names).toEqual(['돋움', '바탕'])
    expect(queryLocalFonts).toHaveBeenCalledTimes(1)
  })
  it('읽지 못했으면 다음에 고를 때 다시 읽는다', async () => {
    const { askFonts, useFonts } = await load()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    queryLocalFonts.mockRejectedValueOnce(new DOMException('The page needs to be visible.', 'SecurityError')).mockResolvedValue([{ family: '바탕' }])
    await askFonts()
    expect(useFonts.getState().names).toEqual([])
    await askFonts()
    expect(useFonts.getState().names).toEqual(['바탕'])
    warn.mockRestore()
  })
})
