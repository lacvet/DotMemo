/** 찍는 방식. 어느 방식이든 그림 한 장과 찍은 자리를 준다 */
import { describe, expect, it, vi } from 'vitest'
import type { RawPicture } from '../../../../src/shared/tools/capture'
import { choiceOf, FIRST_PLAN, type LastPlace, MODES, planOf } from '../../../../src/shared/tools/capture-modes'
import type { Monitor } from '../../../../src/main/tools/capture/adapter'
import { boundsOf, cutOut, layout } from '../../../../src/main/tools/capture/geometry'
import { isFrozen, take } from '../../../../src/main/tools/capture/modes'
import { monitorOf } from '../../../../src/main/tools/capture/modes/last'
import type { Field } from '../../../../src/main/tools/capture/modes/types'
import { patternAt } from '../../../../src/main/tools/common/pattern'
import { boxAt, ratioArea } from '../../../../src/renderer/src/features/tools/capture/model'
import { darkness } from '../../../../src/renderer/src/features/tools/common/raw'

// 크기를 바꾸는 것만 운영체제의 것이다. 시험에서는 가까운 점을 고른다
vi.mock('electron', () => ({
  nativeImage: {
    createFromBitmap: (data: Buffer, from: { width: number; height: number }) => ({
      resize: (to: { width: number; height: number }) => ({
        toBitmap: () => {
          const out = Buffer.alloc(to.width * to.height * 4)
          for (let y = 0; y < to.height; y++) {
            for (let x = 0; x < to.width; x++) {
              const i = (Math.floor((y * from.height) / to.height) * from.width + Math.floor((x * from.width) / to.width)) * 4
              data.copy(out, (y * to.width + x) * 4, i, i + 4)
            }
          }
          return out
        }
      })
    })
  }
}))

const monitor = (id: string, x: number, y: number, w: number, h: number, scale = 1): Monitor => {
  const bounds = { x, y, width: w, height: h }
  return { id, bounds, workArea: bounds, width: w * scale, height: h * scale }
}
function pattern(m: Monitor): RawPicture {
  const data = new Uint8Array(m.width * m.height * 4)
  for (let y = 0, i = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++, i += 4) {
      const [r, g, b] = patternAt(x, y, Number(m.id))
      data.set([b, g, r, 255], i)
    }
  }
  return { data, width: m.width, height: m.height }
}
const A = monitor('0', 0, 0, 40, 30)
const B = monitor('1', 50, 10, 20, 10, 2)
const field = (last: LastPlace | null = null, here = A): Field => ({ here, monitors: [A, B], picture: async (m) => pattern(m), last })
const at = (p: RawPicture, x: number, y: number): number[] => {
  const i = (y * p.width + x) * 4
  return [p.data[i + 2]!, p.data[i + 1]!, p.data[i]!, p.data[i + 3]!]
}

describe('영역과 모니터', () => {
  it('영역은 고른 네모와 그 자리를 준다', async () => {
    const t = await take({ mode: 'region', area: { x: 5, y: 6, w: 10, h: 8 } }, field())
    expect([t.picture.width, t.picture.height, t.area]).toEqual([10, 8, { x: 5, y: 6, w: 10, h: 8 }])
    expect(at(t.picture, 0, 0)).toEqual([...patternAt(5, 6, 0), 255])
    expect(t.clear).toBeUndefined()
  })
  it('화면 밖으로 나간 자리는 다시 찍을 때도 화면 안의 자리다', async () => {
    const t = await take({ mode: 'region', area: { x: 35.4, y: 25.6, w: 100, h: 100 } }, field())
    expect(t.area).toEqual({ x: 35, y: 26, w: 5, h: 4 })
  })
  it('모니터 하나는 통째로 주고, 지난 자리로 기억하지 않는다', async () => {
    const t = await take({ mode: 'screen' }, field(null, B))
    expect([t.picture.width, t.picture.height, t.area, t.monitor.id]).toEqual([40, 20, undefined, '1'])
  })
})

describe('지난 자리', () => {
  const last: LastPlace = { monitor: '1', width: 40, height: 20, area: { x: 3, y: 4, w: 6, h: 5 } }
  it('커서가 다른 모니터에 있어도 그때의 모니터에서 찍는다', async () => {
    const t = await take({ mode: 'last' }, field(last, A))
    expect([t.monitor.id, t.picture.width, t.picture.height]).toEqual(['1', 6, 5])
    expect(at(t.picture, 0, 0)).toEqual([...patternAt(3, 4, 1), 255])
  })
  it('모니터가 없거나 크기가 달라졌으면 엉뚱한 곳을 찍지 않고 알린다', async () => {
    expect(monitorOf({ ...last, width: 41 }, [A, B])).toBeNull()
    expect(monitorOf(last, [A])).toBeNull()
    await expect(take({ mode: 'last' }, field({ ...last, monitor: '9' }))).rejects.toThrow('지난번에 찍은 자리가 없습니다')
    await expect(take({ mode: 'last' }, field())).rejects.toThrow('지난번에 찍은 자리가 없습니다')
  })
})

describe('자유형', () => {
  const triangle = [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 10, y: 20 }]
  it('바깥의 점은 색까지 지운다', async () => {
    const t = await take({ mode: 'free', points: triangle }, field())
    expect([t.picture.width, t.picture.height, t.clear]).toEqual([10, 10, true])
    expect(at(t.picture, 0, 0)).toEqual([...patternAt(10, 10, 0), 255])
    expect(at(t.picture, 9, 9)).toEqual([0, 0, 0, 0])
    let inside = 0
    for (let i = 0; i < t.picture.data.length; i += 4) {
      const four = [...t.picture.data.slice(i, i + 4)]
      if (four[3]) inside++
      else expect(four).toEqual([0, 0, 0, 0])
    }
    expect(inside).toBeGreaterThan(40)
    expect(inside).toBeLessThan(60)
  })
  it('선이 겹친 별 모양의 가운데도 안쪽이다', () => {
    const star = [0, 2, 4, 1, 3].map((i) => ({ x: 20 + 20 * Math.sin((i * 2 * Math.PI) / 5), y: 20 - 20 * Math.cos((i * 2 * Math.PI) / 5) }))
    const p = { data: new Uint8Array(40 * 40 * 4).fill(255), width: 40, height: 40 }
    cutOut(p, star)
    expect(at(p, 20, 20)[3]).toBe(255)
    expect(at(p, 1, 1)[3]).toBe(0)
    expect(at(p, 38, 38)[3]).toBe(0)
  })
  it('둘러싼 네모', () => expect(boundsOf(triangle)).toEqual({ x: 10, y: 10, w: 10, h: 10 }))
  it('비치는 바깥은 캡처를 막은 화면으로 세지 않는다', () => {
    const data = new Uint8ClampedArray(400)
    data.set([200, 200, 200, 255], 0)
    expect(darkness({ data })).toBeNull()
  })
})

describe('모니터 모두', () => {
  it('놓인 자리대로 펼치고 가장 촘촘한 배율에 맞춘다', () => {
    const { width, height, parts } = layout([A, B])
    expect([width, height]).toEqual([140, 60])
    expect(parts.map(({ x, y, w, h }) => [x, y, w, h])).toEqual([[0, 0, 80, 60], [100, 20, 40, 20]])
  })
  it('왼쪽과 위에 놓인 모니터도 그림 안에 들어온다', () => {
    const { width, height, parts } = layout([A, monitor('2', -40, -20, 40, 30)])
    expect([width, height, parts[0]!.x, parts[0]!.y, parts[1]!.x, parts[1]!.y]).toEqual([80, 50, 40, 20, 0, 0])
  })
  it('사이의 빈 곳은 비치고, 커서는 늘어난 자리에 놓인다', async () => {
    const t = await take({ mode: 'all' }, field())
    expect(at(t.picture, 90, 30)).toEqual([0, 0, 0, 0])
    expect(at(t.picture, 100, 20)).toEqual([...patternAt(0, 0, 1), 255])
    expect(t.mark(A, { x: 10, y: 5 })).toEqual({ x: 20, y: 10, scale: 2 })
    expect(t.mark(B, { x: 10, y: 5 })).toEqual({ x: 110, y: 25, scale: 2 })
  })
  it('너무 크면 한 장에 담길 만큼 줄인다', () => {
    const { width, height } = layout([monitor('0', 0, 0, 7680, 4320, 2), monitor('1', 7680, 0, 7680, 4320, 2)])
    expect(width * height).toBeLessThanOrEqual(48_100_000)
    expect(width / height).toBeCloseTo(15360 / 4320, 2)
  })
})

describe('커서 넣기', () => {
  it('잘라 낸 그림 안에 있을 때만 그 자리를 준다', async () => {
    const t = await take({ mode: 'region', area: { x: 5, y: 6, w: 10, h: 8 } }, field(null, B))
    expect(t.mark(B, { x: 7, y: 9 })).toEqual({ x: 2, y: 3, scale: 2 })
    expect(t.mark(B, { x: 4, y: 9 })).toBeNull()
    expect(t.mark(A, { x: 7, y: 9 })).toBeNull()
  })
  it('자유형에서 오려 낸 바깥이면 그리지 않는다', async () => {
    const t = await take({ mode: 'free', points: [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 10, y: 20 }] }, field())
    expect(t.mark(A, { x: 11, y: 11 })).toEqual({ x: 1, y: 1, scale: 1 })
    expect(t.mark(A, { x: 19, y: 19 })).toBeNull()
  })
})

describe('화면이 보낸 것과 적어 둔 것', () => {
  it('모르는 방식과 값은 받지 않는다', () => {
    for (const x of [null, 'region', {}, { mode: 'toString' }, { mode: 'region' }, { mode: 'region', area: { x: 0, y: 0, w: 0, h: 5 } },
      { mode: 'free', points: [{ x: 1, y: 1 }] }, { mode: 'free', points: Array(20_001).fill({ x: 1, y: 1 }) }, { mode: 'free', points: [1, 2, 3] },
      { mode: 'delay', seconds: 4 }, { mode: 'window', id: 3 }, { mode: 'scroll' }, { mode: 'scroll', area: { x: 0, y: 0, w: 0, h: 9 } }]) {
      expect(() => choiceOf(x)).toThrow('고른 곳을 알 수 없습니다')
    }
    expect(choiceOf({ mode: 'region', area: { x: 1, y: 2, w: 3, h: 4, z: 5 }, more: 1 })).toEqual({ mode: 'region', area: { x: 1, y: 2, w: 3, h: 4 } })
    expect(choiceOf({ mode: 'delay', seconds: 10 })).toEqual({ mode: 'delay', seconds: 10 })
  })
  it('깨진 설정은 처음 값으로 읽는다', () => {
    for (const x of ['', '{', 'null', '[]', '{"mode":"nothing","seconds":7,"bar":3,"frame":{"type":"size","w":-1,"h":2},"last":{"area":{}}}']) {
      expect(planOf(x)).toEqual(FIRST_PLAN)
    }
  })
  it('바꾼 것만 바뀐다', () => {
    const plan = planOf({ mode: 'free', cursor: true, bar: { x: 0.2, y: 1.4 } })
    expect(plan).toEqual({ ...FIRST_PLAN, mode: 'free', cursor: true, bar: { x: 0.2, y: 1 } })
    expect(planOf({ seconds: 10 }, plan)).toEqual({ ...plan, seconds: 10 })
    expect(planOf({ bar: null }, plan).bar).toBeNull()
    expect(planOf(JSON.stringify(plan))).toEqual(plan)
  })
  it('창과 스크롤과 기다리기는 얼린 화면에서 끝나지 않는다', () => {
    expect(isFrozen({ mode: 'scroll', area: { x: 0, y: 0, w: 1, h: 1 } })).toBe(false)
    expect(isFrozen({ mode: 'window', id: 'window:1:0' })).toBe(false)
    expect(isFrozen({ mode: 'delay', seconds: 3 })).toBe(false)
    expect(MODES.filter((m) => m.id !== 'window' && m.id !== 'scroll').every((m) => isFrozen({ mode: m.id } as never))).toBe(true)
  })
})

describe('크기와 비율을 정한 영역', () => {
  const size = { width: 1000, height: 600 }
  it('정한 크기의 상자는 화면 안에 머문다', () => {
    expect(boxAt({ x: 500, y: 300 }, { w: 200, h: 100 }, size)).toEqual({ x: 400, y: 250, w: 200, h: 100 })
    expect(boxAt({ x: 5, y: 595 }, { w: 200, h: 100 }, size)).toEqual({ x: 0, y: 500, w: 200, h: 100 })
    expect(boxAt({ x: 5, y: 5 }, { w: 1920, h: 1080 }, size)).toEqual({ x: 0, y: 0, w: 1000, h: 600 })
  })
  it('비율은 어느 쪽으로 끌어도, 끝에 닿아도 지킨다', () => {
    const r = { w: 16, h: 9 }
    expect(ratioArea({ x: 100, y: 100 }, { x: 260, y: 110 }, r, size)).toEqual({ x: 100, y: 100, w: 160, h: 90 })
    expect(ratioArea({ x: 500, y: 300 }, { x: 340, y: 290 }, r, size)).toEqual({ x: 340, y: 210, w: 160, h: 90 })
    const edge = ratioArea({ x: 900, y: 100 }, { x: 1000, y: 600 }, r, size)
    expect(edge).toEqual({ x: 900, y: 100, w: 100, h: 56 })
  })
})
