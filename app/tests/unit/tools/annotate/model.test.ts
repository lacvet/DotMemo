import { describe, expect, it } from 'vitest'
import { touchedBy } from '../../../../src/renderer/src/features/tools/common/annotate/eraser'
import { boundsOf, KINDS, titleOf } from '../../../../src/renderer/src/features/tools/common/annotate/kinds'
import { lengthOf } from '../../../../src/renderer/src/features/tools/common/annotate/kinds/lines'
import {
  add, blank, change, constrain, cropAt, inside, isBlank, type Kind, moveCrop, nextNumber, normal, onInk, put, redo, remove, start, strokeOf, undo, unitOf
} from '../../../../src/renderer/src/features/tools/common/annotate/model'
import { centred, isTiny, type Pull, pulled } from '../../../../src/renderer/src/features/tools/common/annotate/place'
import { along, rotate, type Ruler, sideNear, tickOf } from '../../../../src/renderer/src/features/tools/common/annotate/ruler'
import { fitOf, viewOf, zoomBy } from '../../../../src/renderer/src/features/tools/common/annotate/zoom'
import { docOf, ENV, layer } from './kit'

const B = { x: 10, y: 10, w: 20, h: 20 }
const brush = (kind: Kind) => ({ kind, ink: '#111113', size: 1 }) as const
const pull = (x: number, y: number, o: Partial<Pull> = {}): Pull =>
  ({ from: { x: 30, y: 40 }, to: { x, y }, path: [{ x: 30, y: 40 }, { x, y }], straight: false, side: null, ...o })

describe('주석 자료', () => {
  it('어느 쪽으로 끌어도 같은 네모가 되고 화살표는 방향을 지킨다', () => {
    expect(normal({ x: 30, y: 40, w: -20, h: -10 })).toEqual({ x: 10, y: 30, w: 20, h: 10 })
    expect(pulled(brush('box'), pull(10, 30), null, 1)).toMatchObject({ x: 10, y: 30, w: 20, h: 10 })
    expect(pulled(brush('arrow'), pull(10, 30), null, 1)).toMatchObject({ x: 30, y: 40, w: -20, h: -10 })
    expect(pulled(brush('number'), pull(35, 41), null, 1)).toMatchObject({ x: 35, y: 41, w: 0, h: 0 })
  })
  it('Shift를 누르면 선은 45도씩, 네모는 정사각형으로 맞춘다', () => {
    expect(constrain('box', -30, 10)).toEqual({ w: -30, h: 30 })
    const { w, h } = constrain('ends', 100, 8)
    expect([Math.round(w), Math.round(h)]).toEqual([100, 0])
    expect(pulled(brush('box'), pull(60, 50, { straight: true }), null, 1)).toMatchObject({ w: 30, h: 30 })
    const path = [{ x: 30, y: 40 }, { x: 0, y: 0 }, { x: 60, y: 50 }]
    expect(pulled(brush('pen'), pull(60, 50, { straight: true, path }), null, 1)).toMatchObject({ x: 30, y: 40, points: [0, 0, 30, 10], even: true })
  })
  it('그은 점은 왼쪽 위에서 잰 값으로 적는다', () => {
    expect(strokeOf([{ x: 5, y: 9 }, { x: 2, y: 4 }, { x: 8.26, y: 4 }])).toEqual({ x: 2, y: 4, w: 6.26, h: 5, points: [3, 5, 0, 0, 6.3, 0] })
    // 오래 그은 선도 견딘다
    expect(strokeOf(Array.from({ length: 200_000 }, (_, i) => ({ x: i, y: 0 }))).w).toBe(199_999)
  })
  it('번호는 지운 뒤에도 남은 가장 큰 번호의 다음이다', () => {
    let d = docOf(...[1, 2, 3].map((n) => layer('number', B, { n })))
    expect(nextNumber(d)).toBe(4)
    d = remove(d, [1])
    expect(nextNumber(d)).toBe(4)
    expect(nextNumber(remove(d, [3]))).toBe(3)
  })
  it('레이어, 자를 자리, 꾸밈이 하나도 없어야 비어 있다', () => {
    const d = blank(100)
    expect(isBlank(d)).toBe(true)
    expect(isBlank(docOf(layer('box', B)))).toBe(false)
    expect(isBlank({ ...d, look: { ...d.look, shadow: true } })).toBe(false)
  })
  it('끌지 않고 누르기만 한 것은 도형이 아니지만 펜은 점을 찍는다', () => {
    expect(isTiny(layer('box', { ...B, w: 1, h: 1 }), 1)).toBe(true)
    expect(isTiny(layer('arrow', { ...B, w: 30, h: 0 }), 1)).toBe(false)
    expect(isTiny(layer('pen', { ...B, w: 0, h: 0 }), 1)).toBe(false)
  })
  it('자를 자리는 그림 안의 점에 맞추고, 너무 작거나 밖이면 받지 않는다', () => {
    expect(cropAt({ x: 90.5, y: -10, w: 60, h: 40.2 }, 100, 100)).toEqual({ x: 91, y: 0, w: 9, h: 30 })
    for (const x of [99.6, 100, 140]) expect(cropAt({ x, y: 0, w: 50, h: 50 }, 100, 100)).toBeNull()
  })
  it('자를 자리를 화살표 키로 옮겨도 그림 밖으로 나가지 않는다', () => {
    let b = { x: 10, y: 10, w: 40, h: 40 }
    for (let i = 0; i < 30; i++) b = moveCrop(b, [10, -10], false, 100, 100)
    expect(b).toEqual({ x: 60, y: 0, w: 40, h: 40 })
    for (let i = 0; i < 30; i++) b = moveCrop(b, [10, -10], true, 100, 100)
    expect(b).toEqual({ x: 60, y: 0, w: 40, h: 8 })
  })
  it('그림 밖으로 나간 부분은 뺀다', () => {
    expect(inside({ x: -5, y: 90, w: 20, h: 20 }, 100, 100)).toEqual({ x: 0, y: 90, w: 15, h: 10 })
    expect(inside({ x: 120, y: 0, w: 5, h: 5 }, 100, 100)).toBeNull()
  })
  it('키보드로 넣은 것은 보이는 곳의 가운데에 생기고 겹치지 않는다', () => {
    const seen = { x: 0, y: 9000, w: 1000, h: 800 }
    const a = centred(brush('box'), blank(1000), seen, null)
    expect(a).toMatchObject({ x: 375, y: 9350, w: 250, h: 100 })
    expect(centred(brush('box'), docOf(layer('box', B)), seen, null).x).toBeGreaterThan(a.x)
    expect(centred(brush('marker'), blank(1000), seen, null)).toMatchObject({ x: 375, y: 9400, w: 250, h: 0, even: true })
    expect([unitOf(3840), unitOf(300)]).toEqual([3.84, 1])
  })
  it('목록의 이름은 쓴 글이나 번호이고, 바꾼 이름이 먼저다', () => {
    expect(titleOf(layer('text', B, { text: '\n여기를 누름\n둘째 줄' }))).toBe('여기를 누름')
    expect(titleOf(layer('text', B, { text: '  ' }))).toBe('글')
    expect(titleOf(layer('number', B, { n: 3 }))).toBe('번호 3')
    expect(titleOf(layer('number', B, { n: 3, name: '셋째' }))).toBe('셋째')
  })
  it('그려지는 점은 모두 bounds 안에 든다고 본다. 가는 선도 굵기만큼 넓다', () => {
    for (const kind of Object.keys(KINDS) as Kind[]) {
      const b = boundsOf(layer(kind, { x: 50, y: 40, w: -20, h: 12 }, { n: 1, text: '글', points: [0, 0, 20, 12] }), ENV)
      expect(b.w > 0 && b.h > 0, kind).toBe(true)
    }
    expect(boundsOf(layer('line', { x: 50, y: 40, w: 30, h: 0 }), ENV).h).toBeGreaterThan(4)
  })
  it('치수선은 그림의 점으로 길이를 적고, 밝은 색 위의 글자는 검다', () => {
    expect(lengthOf({ w: -30, h: 40 })).toBe('50 px')
    expect([onInk('#ffc53d'), onInk('#111113'), onInk('#ffffff')]).toEqual(['#111113', '#ffffff', '#111113'])
  })
})

describe('지우개', () => {
  const line = layer('pen', { x: 10, y: 10, w: 60, h: 0 }, { points: [0, 0, 60, 0] })
  it('점과 점 사이를 지나가도 닿은 것으로 본다', () => {
    const d = docOf(line, layer('box', { x: 0, y: 0, w: 100, h: 60 }))
    expect(touchedBy(d, { x: 40, y: 12 }, 4)).toEqual([1])
    expect(touchedBy(d, { x: 40, y: 30 }, 4)).toEqual([])
  })
  it('숨기거나 잠근 선은 두고, 점 하나도 지운다', () => {
    expect(touchedBy(docOf({ ...line, locked: true }, { ...line, hidden: true }), { x: 40, y: 10 }, 4)).toEqual([])
    expect(touchedBy(docOf(layer('pen', { x: 10, y: 10, w: 0, h: 0 }, { points: [0, 0] })), { x: 12, y: 10 }, 4)).toEqual([1])
  })
})

describe('눈금자', () => {
  const flat: Ruler = { x: 100, y: 100, angle: 0, length: 200, width: 40 }
  it('가까운 쪽 모서리를 고르고, 멀면 고르지 않는다', () => {
    expect(sideNear(flat, { x: 60, y: 125 }, 10)).toBe(1)
    expect(sideNear(flat, { x: 60, y: 75 }, 10)).toBe(-1)
    expect(sideNear(flat, { x: 60, y: 140 }, 10)).toBeNull()
    expect(sideNear(flat, { x: 260, y: 125 }, 10)).toBeNull()
    expect(sideNear({ ...flat, angle: 90 }, { x: 75, y: 150 }, 10)).toBe(1)
  })
  it('선의 가장자리가 자에 닿는 자리로 옮긴다', () => {
    expect(along(flat, 1, { x: 60, y: 133 }, 10)).toEqual({ x: 60, y: 125 })
    const p = along({ ...flat, angle: 90 }, 1, { x: 60, y: 150 }, 10)
    expect([Math.round(p.x), Math.round(p.y)]).toEqual([75, 150])
    const l = pulled(brush('marker'), pull(160, 190, { from: { x: 40, y: 124 }, side: 1 }), flat, 1)
    expect(l).toMatchObject({ x: 40, w: 120, h: 0, even: true })
  })
  it('각도는 -180에서 180 사이다', () => {
    expect(rotate({ ...flat, angle: 175 }, 15).angle).toBe(-170)
    expect(rotate(flat, -0.5).angle).toBe(-0.5)
    expect(rotate({ ...flat, angle: -170 }, -10).angle).toBe(180)
  })
  it('눈금이 화면에서 뭉개지지 않는다', () => expect([0.1, 0.5, 1, 8].map(tickOf)).toEqual([50, 10, 5, 1]))
})

describe('배율', () => {
  const room = { w: 1000, h: 600 }
  it('보통 그림은 전체가, 긴 그림은 폭이 들어온다', () => {
    expect(fitOf(2000, 1200, room, 1)).toBe(0.5)
    expect(fitOf(400, 300, room, 1)).toBe(1)
    expect(fitOf(1200, 20_000, room, 1)).toBeCloseTo(1000 / 1200)
  })
  it('긴 그림을 크게 봐도 화면만큼만 그린다', () => {
    const [w, h] = [1200 * 3, 20_000 * 3]
    for (let y = 0; y <= h - 600; y += 777) {
      const v = viewOf({ x: 0, y, w: 1000, h: 600 }, w, h)
      expect(v.w * v.h).toBeLessThan(1600 * 1400)
      expect(v.y <= y && v.y + v.h >= y + 600 && v.y + v.h <= h).toBe(true)
    }
  })
  it('조금 스크롤하면 그릴 부분이 바뀌지 않는다', () => {
    expect(viewOf({ x: 0, y: 1010, w: 100, h: 100 }, 500, 9000)).toEqual(viewOf({ x: 0, y: 1080, w: 100, h: 100 }, 500, 9000))
  })
  it('한 단계씩 바꾸고 끝에서 멈춘다', () => {
    expect([zoomBy(1, 1), zoomBy(1.5, -1), zoomBy(1, -1), zoomBy(8, 1)]).toEqual([1.5, 1, 1, 8])
  })
})

describe('되돌리기', () => {
  const EMPTY = blank(1000)
  const box = layer('box', B)
  it('되돌리고 다시 하며, 새로 고치면 다시 할 것이 없어진다', () => {
    const one = add(EMPTY, box).doc
    const two = change(one, [1], { x: 99 })
    let h = put(put(start(EMPTY), one), two)
    h = undo(h)
    expect(h.now).toBe(one)
    h = redo(h)
    expect(h.now).toBe(two)
    h = put(undo(undo(h)), add(EMPTY, layer('cover', B)).doc)
    expect(h.next).toEqual([])
    expect(undo(undo(undo(h))).now).toBe(EMPTY)
  })
  it('바뀐 것이 없으면 쌓지 않고, 쉰 번까지만 기억한다', () => {
    const h = start(EMPTY)
    expect(put(h, h.now)).toBe(h)
    let long = h
    for (let i = 0; i < 80; i++) long = put(long, add(EMPTY, { ...box, x: i }).doc)
    expect(long.past).toHaveLength(50)
  })
})
