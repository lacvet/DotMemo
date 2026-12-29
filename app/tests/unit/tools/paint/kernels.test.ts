import { describe, expect, it } from 'vitest'
import { firstOf, KERNELS, sampleOf } from '../../../../src/renderer/src/features/tools/paint/kernels'
import { brightTable } from '../../../../src/renderer/src/features/tools/paint/kernels/bright'
import { curveTable } from '../../../../src/renderer/src/features/tools/paint/kernels/curves'
import { endsOf, levelTable } from '../../../../src/renderer/src/features/tools/paint/kernels/levels'
import { sharpen } from '../../../../src/renderer/src/features/tools/paint/kernels/sharp'
import { byTable } from '../../../../src/renderer/src/features/tools/paint/kernels/sheet'
import { whiten } from '../../../../src/renderer/src/features/tools/paint/kernels/tone'
import { moved, without } from '../../../../src/renderer/src/features/tools/paint/view/curve'

const same = Array.from({ length: 256 }, (_, i) => i)
const dots = (...v: number[]): Uint8ClampedArray<ArrayBuffer> => new Uint8ClampedArray(v)

describe('효과의 표', () => {
  it('이름과 번호가 겹치지 않고, 처음 값이 범위 안이다', () => {
    expect(new Set(KERNELS.map((k) => k.id)).size).toBe(KERNELS.length)
    expect(new Set(KERNELS.map((k) => k.name)).size).toBe(KERNELS.length)
    for (const k of KERNELS) {
      for (const p of k.params) {
        for (const v of [firstOf(k).n[p.key]!, sampleOf(k).n[p.key]!]) {
          expect(v, `${k.id} ${p.key}`).toBeGreaterThanOrEqual(p.min)
          expect(v, `${k.id} ${p.key}`).toBeLessThanOrEqual(p.max)
        }
      }
    }
  })
})
describe('색을 바꾸는 표', () => {
  it('처음 값은 아무것도 바꾸지 않는다', () => {
    expect([...brightTable(0, 0)]).toEqual(same)
    expect([...levelTable(0, 100, 255)]).toEqual(same)
    expect([...curveTable([[0, 0], [255, 255]])]).toEqual(same)
  })
  it('곡선은 점을 지나고, 점 사이에서 넘치지 않는다', () => {
    const points = [[0, 10], [60, 60], [70, 200], [180, 205], [255, 240]] as const
    const t = curveTable(points)
    for (const [x, y] of points) expect(t[x]).toBe(y)
    for (let i = 1; i < 256; i++) expect(t[i]!).toBeGreaterThanOrEqual(t[i - 1]!)
  })
  it('점을 어떤 차례로 주어도 같다', () => {
    expect(curveTable([[255, 255], [0, 0], [100, 40]])).toEqual(curveTable([[0, 0], [100, 40], [255, 255]]))
  })
  it('레벨은 검정과 흰색의 바깥을 자르고, 가운데가 크면 밝아진다', () => {
    const t = levelTable(50, 100, 200)
    expect([t[0], t[50], t[200], t[255]]).toEqual([0, 0, 255, 255])
    expect(levelTable(0, 200, 255)[128]!).toBeGreaterThan(128)
    expect(levelTable(200, 100, 100)[100]).toBe(0)
  })
  it('비치는 점의 불투명도는 바꾸지 않는다', () => {
    const [from, to] = [dots(10, 20, 30, 7), dots(10, 20, 30, 7)]
    byTable(brightTable(50, 0))(from, to)
    expect([...to]).toEqual([60, 70, 80, 7])
  })
})
describe('밝기의 끝 찾기', () => {
  const histogram = (at: Record<number, number>): number[] => same.map((i) => at[i] ?? 0)
  it('몇 안 되는 점은 버린다', () => {
    expect(endsOf(histogram({ 0: 1, 40: 500, 200: 500, 255: 1 }))).toEqual({ black: 40, white: 200 })
  })
  it('한 가지 색이거나 비었으면 그대로 둔다', () => {
    expect(endsOf(histogram({ 90: 100 }))).toEqual({ black: 0, white: 255 })
    expect(endsOf(histogram({}))).toEqual({ black: 0, white: 255 })
  })
})
describe('점을 견주는 계산', () => {
  it('선명하게는 둘레와 다른 만큼을 더한다', () => {
    const to = dots(0, 0, 0, 255)
    sharpen(dots(100, 120, 250, 255), dots(90, 130, 200, 255), to, 1)
    expect([...to]).toEqual([110, 110, 255, 255])
  })
  it('문서 또렷하게는 그늘진 종이도 희게 하고 글자는 남긴다', () => {
    const to = dots(0, 0, 0, 255, 0, 0, 0, 255)
    whiten(dots(120, 120, 120, 255, 30, 30, 30, 255), dots(120, 120, 120, 255, 120, 120, 120, 255), to, 1)
    expect(to[0]).toBe(250)
    expect(to[4]!).toBeLessThan(70)
  })
})
describe('곡선의 점 옮기기', () => {
  const p = [[0, 0], [100, 100], [255, 255]] as const
  it('이웃한 점과 끝을 넘지 않는다', () => {
    expect(moved(p, 1, 300, -5)[1]).toEqual([254, 0])
    expect(moved(p, 0, 120, 20)[0]).toEqual([99, 20])
  })
  it('양 끝은 지우지 않는다', () => {
    expect(without(p, 1)).toEqual([[0, 0], [255, 255]])
    expect(without(p, 0)).toBe(p)
  })
})
