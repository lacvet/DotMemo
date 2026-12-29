import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { toAccelerator } from '../../../src/main/platform/accelerator'
import { fitBounds, placed } from '../../../src/main/platform/bounds'
import { THEME_BG, themeSource } from '../../../src/main/platform/theme'
import { COMMANDS } from '../../../src/shared/commands'
import { THEMES } from '../../../src/shared/settings'

const primary = { x: 0, y: 25, width: 1440, height: 875 }
const right = { x: 1440, y: 0, width: 1920, height: 1080 }
const size = { width: 1280, height: 820 }
const min = { width: 720, height: 480 }

describe('창 위치', () => {
  it('저장된 위치가 화면 안이면 그대로 쓴다', () => {
    const saved = { x: 1500, y: 100, width: 1000, height: 700 }
    expect(fitBounds(saved, [primary, right], size, min)).toEqual(saved)
  })
  it('저장값이 없거나 깨졌으면 주 모니터 가운데', () => {
    const c = { x: 80, y: 53, width: 1280, height: 820 }
    expect(fitBounds(undefined, [primary], size, min)).toEqual(c)
    expect(fitBounds({ x: Number.NaN, y: 0, width: 100, height: 100 }, [primary], size, min)).toEqual(c)
  })
  it('모니터를 떼어 화면 밖이 되면 주 모니터로 옮긴다', () => {
    const r = fitBounds({ x: 2000, y: 100, width: 1000, height: 700 }, [primary], size, min)
    expect(r).toEqual({ x: 220, y: 113, width: 1000, height: 700 })
  })
  it('제목 줄이 위로 가려지거나 조금만 걸친 경우도 옮긴다', () => {
    expect(fitBounds({ x: 100, y: -200, width: 1000, height: 700 }, [primary], size, min).y).toBeGreaterThanOrEqual(25)
    expect(fitBounds({ x: 1400, y: 100, width: 1000, height: 700 }, [primary], size, min).x).toBe(220)
  })
  it('작아진 화면에 맞춰 줄이고 최소 크기를 지킨다', () => {
    expect(fitBounds({ x: 0, y: 25, width: 3000, height: 2000 }, [primary], size, min)).toEqual({ x: 0, y: 25, width: 1440, height: 875 })
    expect(fitBounds({ x: 10, y: 30, width: 10, height: 10 }, [primary], size, min)).toMatchObject({ width: 720, height: 480 })
  })
})

describe('단축키 변환', () => {
  it('운영체제에 맞는 수식키를 쓴다', () => {
    expect(toAccelerator('Ctrl+Alt+N', 'darwin')).toBe('Command+Alt+N')
    expect(toAccelerator('Ctrl+Alt+N', 'win32')).toBe('Control+Alt+N')
    expect(toAccelerator('Ctrl+Tab', 'darwin')).toBe('Control+Tab')
    expect(toAccelerator('Ctrl+OemComma', 'win32')).toBe('Control+,')
    expect(toAccelerator('ctrl+shift+D1', 'win32')).toBe('Control+Shift+1')
    expect(toAccelerator('', 'win32')).toBeNull()
    expect(toAccelerator('Ctrl+가', 'win32')).toBeNull()
  })
  it('기본 단축키를 모두 변환할 수 있다', () => {
    for (const c of COMMANDS) if (c.shortcut) expect(toAccelerator(c.shortcut), c.id).not.toBeNull()
  })
})

describe('테마', () => {
  it('창 바탕색이 themes.css의 --bg와 같다', () => {
    const css = readFileSync(new URL('../../../src/renderer/src/styles/themes.css', import.meta.url), 'utf8')
    for (const t of THEMES) expect(THEME_BG[t.id], t.id).toBe(new RegExp(`\\[data-theme='${t.id}'\\]\\s*\\{[^}]*?--bg:\\s*(#\\w+)`).exec(css)![1])
  })
  it('고정 테마의 밝기를 시스템 화면에도 적용한다', () => {
    expect([themeSource('Nord'), themeSource('GitHub'), themeSource('SystemAuto'), themeSource('')]).toEqual(['dark', 'light', 'system', 'system'])
  })
})

describe('도구의 편집 창이 처음 뜨는 모니터', () => {
  // 주 화면이 낮고(720) 옆이 큰(1080) 배치
  const low = { x: 0, y: 0, width: 1280, height: 680 }
  const tall = { x: 1280, y: 0, width: 1920, height: 1040 }
  const areas = [low, low, tall]
  const editor = { width: 1200, height: 800 }
  const least = { width: 720, height: 560 }
  const onTall = { x: 1500, y: 100, width: 1200, height: 800 }

  it('적어 둔 자리가 없으면 기록 창이 있는 모니터의 가운데에 둔다', () => {
    expect(placed(undefined, areas, onTall, editor, least)).toEqual({ x: 1640, y: 120, width: 1200, height: 800 })
  })
  it('두 모니터에 걸쳤으면 더 많이 걸친 쪽이다', () => {
    expect(placed(undefined, areas, { x: 1000, y: 0, width: 1200, height: 600 }, editor, least).x).toBe(1640)
    expect(placed(undefined, areas, { x: 200, y: 0, width: 1200, height: 600 }, editor, least)).toEqual({ x: 40, y: 0, width: 1200, height: 680 })
  })
  it('기록 창이 없거나 어느 화면에도 없으면 주 화면이다', () => {
    const home = { x: 40, y: 0, width: 1200, height: 680 }
    expect(placed(undefined, areas, null, editor, least)).toEqual(home)
    expect(placed(undefined, areas, { x: 9000, y: 9000, width: 800, height: 600 }, editor, least)).toEqual(home)
  })
  it('적어 둔 자리가 있으면 기록 창이 어디에 있든 그대로다', () => {
    const saved = { x: 100, y: 40, width: 900, height: 600 }
    expect(placed(saved, areas, onTall, editor, least)).toEqual(saved)
    // 떼어 낸 모니터에 적어 둔 것은 지금처럼 주 화면으로 온다
    expect(placed({ x: 5000, y: 100, width: 900, height: 600 }, areas, onTall, editor, least)).toEqual({ x: 190, y: 40, width: 900, height: 600 })
  })
})
