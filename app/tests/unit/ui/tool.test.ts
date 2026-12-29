// 편집기가 함께 쓰는 부품의 계산: 색, 숫자, 화살표로 옮기기
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { follow, readHex, SWATCHES, toHex, toHsv } from '../../../src/renderer/src/ui/tool/hex'
import { fit, pace, readNumber, scrub } from '../../../src/renderer/src/ui/tool/number'
import { nextIn, type Box } from '../../../src/renderer/src/ui/tool/rove'

describe('색', () => {
  test('색 번호와 색조·채도·밝기를 오가도 같은 색이다', () => {
    expect(toHsv('#ff0000')).toEqual([0, 1, 1])
    expect(toHsv('#0000ff')).toEqual([240, 1, 1])
    for (let i = 0; i < 4096; i += 7) {
      const hex = `#${(i * 4099 % 0x1000000).toString(16).padStart(6, '0')}`
      expect(toHex(toHsv(hex))).toBe(hex)
    }
    for (const c of SWATCHES) expect(toHex(toHsv(c.value))).toBe(c.value)
  })
  test('적은 글을 색으로 읽고, 색이 아니면 null', () => {
    expect(['#fff', ' E5484D ', '#0090FF'].map(readHex)).toEqual(['#ffffff', '#e5484d', '#0090ff'])
    expect(['', '#12', 'red', '#12345g', '#1234567'].map(readHex)).toEqual([null, null, null, null, null])
  })
  test('회색이나 검정을 받아도 고르던 색조를 잊지 않는다', () => {
    expect(follow([210, 0.5, 0.5], '#808080')).toEqual([210, 0, 128 / 255])
    expect(follow([210, 0.5, 0.5], '#000000')).toEqual([210, 0.5, 0])
    expect(follow([210, 0.5, 0.5], '#ff0000')).toEqual([0, 1, 1])
    // 스스로 내보낸 색이 되돌아오면 끝자리도 그대로 둔다
    const keep = [213.7, 0.514, 0.803] as const
    expect(follow(keep, toHex(keep).toUpperCase())).toBe(keep)
  })
})
describe('숫자', () => {
  test('끝을 넘지 않고 step의 배수가 된다', () => {
    expect(fit(0.1 + 0.2, { step: 0.1 })).toBe(0.3)
    expect(fit(130, { min: 0, max: 100 })).toBe(100)
    expect(fit(-7, { min: 1, max: 9 })).toBe(1)
    expect(fit(12.4, { min: 0, max: 100, step: 5 })).toBe(10)
    expect(fit(-20.6, {})).toBe(-21)
    // 처음 값이 step의 배수가 아니면 처음 값에서부터 센다
    expect(fit(4, { min: 1, max: 9, step: 2 })).toBe(5)
  })
  test('단위와 쉼표가 붙은 글도 읽는다', () => {
    expect(['30%', '1,560 px', '−20', '.5초', '+3', '1.', '', 'abc', '-'].map(readNumber)).toEqual([30, 1560, -20, 0.5, 3, 1, null, null, null])
  })
  test('끌면 폭에 맞춰 바뀌고 Shift는 열 배, Alt는 십 분의 일이다', () => {
    const [plain, shift, alt] = [{ shiftKey: false, altKey: false }, { shiftKey: true, altKey: false }, { shiftKey: false, altKey: true }]
    expect([plain, shift, alt].map(pace)).toEqual([1, 10, 0.1])
    expect(scrub(0, 240, { min: 0, max: 100 }, plain)).toBe(100)
    expect(scrub(0, 24, { min: 0, max: 100 }, plain)).toBe(10)
    expect(scrub(50, 24, { min: 0, max: 100 }, alt)).toBe(51)
    // 끝이 없는 칸은 1px에 한 칸
    expect(scrub(1560, -10, {}, plain)).toBe(1550)
    expect(scrub(1560, 10, {}, shift)).toBe(1660)
    // 폭이 좁은 값도 너무 느리지 않다
    expect(scrub(1, 8, { min: 1, max: 5 }, plain)).toBe(3)
  })
})
describe('화살표로 옮기기', () => {
  const at = (x: number, y: number, w = 34, h = 34): Box => ({ x, y, w, h })
  test('두 칸 격자에서 옆과 위아래로 간다', () => {
    const grid = [at(0, 0), at(36, 0), at(0, 36), at(36, 36), at(0, 90)]
    expect(nextIn(grid, 0, 'ArrowRight')).toBe(1)
    expect(nextIn(grid, 0, 'ArrowDown')).toBe(2)
    expect(nextIn(grid, 1, 'ArrowDown')).toBe(3)
    // 홀수로 끝난 줄에서는 가장 가까운 것으로
    expect(nextIn(grid, 3, 'ArrowDown')).toBe(4)
    expect(nextIn(grid, 3, 'ArrowLeft')).toBe(2)
    expect(nextIn(grid, 0, 'ArrowUp')).toBe(-1)
    expect(nextIn(grid, 9, 'ArrowUp')).toBe(-1)
  })
  test('폭이 다른 한 줄에서도 차례로 간다', () => {
    const row = [at(0, 0, 120), at(122, 0, 60), at(190, 0, 90)]
    expect(nextIn(row, 0, 'ArrowRight')).toBe(1)
    expect(nextIn(row, 1, 'ArrowRight')).toBe(2)
    expect(nextIn(row, 2, 'ArrowLeft')).toBe(1)
    expect(nextIn(row, 1, 'ArrowDown')).toBe(-1)
  })
})
describe('막대의 색', () => {
  const css = readFileSync(new URL('../../../src/renderer/src/styles/themes.css', import.meta.url), 'utf8')
  const themes = [...css.matchAll(/\[data-theme='([\w-]+)'\] \{(.*?)\n\}/gs)].map((m) => ({ name: m[1]!, css: m[2]! }))
  const lum = (hex: string): number => [1, 3, 5].reduce((sum, i, n) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return sum + [0.2126, 0.7152, 0.0722][n]! * (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  }, 0)
  test('테마 10개를 모두 읽는다', () => expect(themes).toHaveLength(10))
  test.each(themes)('$name: 채운 색은 판 위에서 3:1 이상', ({ css: c }) => {
    const color = (name: string): number => lum(new RegExp(`--${name}: (#[0-9a-f]{6});`, 'i').exec(c)![1]!)
    for (const bg of ['bg', 'bg-elev']) {
      const [a, b] = [color('accent'), color(bg)]
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), bg).toBeGreaterThanOrEqual(3)
    }
  })
})
