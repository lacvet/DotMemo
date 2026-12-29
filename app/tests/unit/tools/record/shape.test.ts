/** 영상의 크기, 창의 자리, 곁들이는 글 */
import { describe, expect, it } from 'vitest'
import { barAt, besides, footOf } from '../../../../src/main/tools/common/bar-place'
import { cursorIn, edgeOf } from '../../../../src/main/tools/record/geometry'
import { boxBetween, clock, cutOf, fine, moved, nudge, shapeOf, spoken } from '../../../../src/renderer/src/features/tools/record/geometry'
import { cutNotes, Notebook, readNotes, writeNotes } from '../../../../src/renderer/src/features/tools/record/notes'

describe('영상의 크기', () => {
  it('늘 짝수이고, 고른 곳 밖으로 나가지 않는다', () => {
    for (let i = 0; i < 400; i++) {
      const frame = { width: 640 + ((i * 97) % 3300), height: 360 + ((i * 53) % 1900) }
      const x = ((i * 13) % 70) / 100
      const y = ((i * 7) % 70) / 100
      const box = { x, y, w: Math.min(1 - x, 0.05 + ((i * 11) % 90) / 100), h: Math.min(1 - y, 0.05 + ((i * 17) % 90) / 100) }
      const s = shapeOf(frame, box, i % 2 === 0)
      expect([s.width % 2, s.height % 2]).toEqual([0, 0])
      expect(s.from.x + s.from.w).toBeLessThanOrEqual(frame.width)
      expect(s.from.y + s.from.h).toBeLessThanOrEqual(frame.height)
      // 모양이 찌그러지지 않는다. 짝수로 맞추느라 한두 점만 다르다
      expect(Math.abs(s.width / s.height - s.from.w / s.from.h)).toBeLessThan((s.from.w / s.from.h) * 0.13)
    }
  })
  it('4K는 줄이고, 하드웨어 인코더가 없으면 1080p까지만 만든다', () => {
    expect(shapeOf({ width: 3840, height: 2160 }, null, true)).toMatchObject({ width: 2560, height: 1440, bitrate: 7_111_111 })
    expect(shapeOf({ width: 3840, height: 2160 }, null, false)).toMatchObject({ width: 1920, height: 1080, bitrate: 4_000_000 })
    expect(shapeOf({ width: 1920, height: 1080 }, null, false)).toMatchObject({ width: 1920, height: 1080, from: { x: 0, y: 0, w: 1920, h: 1080 } })
    expect(shapeOf({ width: 1920, height: 1080 }, { x: 0, y: 0, w: 0.1, h: 0.1 }, true).bitrate).toBe(1_200_000)
  })
  it('길이를 읽기 쉽게 적는다', () => {
    expect([clock(8.9), clock(75), clock(3723), clock(-1)]).toEqual(['00:08', '01:15', '1:02:03', '00:00'])
    expect([fine(8.96), fine(75.04), fine(0)]).toEqual(['00:09.0', '01:15.0', '00:00.0'])
    expect([spoken(8), spoken(60), spoken(75), spoken(0)]).toEqual(['8초', '1분', '1분 15초', '0초'])
  })
})

describe('영역 고르기', () => {
  const size = { width: 1000, height: 500 }
  const box = { x: 0.2, y: 0.2, w: 0.5, h: 0.5 }
  it('화살표로 옮기고 Shift로 크기를 바꾼다. 화면 밖으로 나가지 않는다', () => {
    expect(nudge(box, 'ArrowRight', false, 10, size)!.x).toBeCloseTo(0.21)
    expect(nudge(box, 'ArrowUp', false, 10, size)!.y).toBeCloseTo(0.18)
    expect(nudge(box, 'ArrowRight', true, 10, size)!.w).toBeCloseTo(0.51)
    expect(nudge(box, 'Enter', false, 10, size)).toBeNull()
    let far = box
    for (let i = 0; i < 200; i++) far = nudge(far, 'ArrowRight', false, 10, size)!
    expect(far.x + far.w).toBeCloseTo(1)
    for (let i = 0; i < 200; i++) far = nudge(far, 'ArrowLeft', true, 10, size)!
    expect(far.w * size.width).toBeCloseTo(32)
  })
  it('어느 쪽으로 끌어도 같은 자리가 되고, 옮겨도 크기가 그대로다', () => {
    const want = { x: 0.25, y: 0.5, w: 0.5, h: 0.25 }
    expect(boxBetween({ x: 0.25, y: 0.5 }, { x: 0.75, y: 0.75 })).toEqual(want)
    expect(boxBetween({ x: 0.75, y: 0.75 }, { x: 0.25, y: 0.5 })).toEqual(want)
    expect(boxBetween({ x: 0.5, y: 0.5 }, { x: 2, y: -1 })).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.5 })
    expect(moved(want, 9, -9)).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.25 })
  })
})

describe('창의 자리', () => {
  const area = { x: -1920, y: 0, width: 1920, height: 1040 }
  it('막대는 아래쪽 가운데를 지키며 커지고 작아진다', () => {
    const foot = footOf(area)
    const a = barAt(foot, { width: 600, height: 100 }, area)
    const b = barAt(foot, { width: 300, height: 200 }, area)
    expect([a.x + a.width / 2, a.y + a.height]).toEqual([b.x + b.width / 2, b.y + b.height])
    expect(barAt({ x: -1920, y: 0 }, { width: 300, height: 200 }, area)).toEqual({ x: -1920, y: 0, width: 300, height: 200 })
    expect(barAt(foot, { width: 9999, height: 9999 }, area)).toEqual(area)
  })
  it('찍는 곳과 겹치면 밖으로 비키고, 비킬 데가 없으면 그렇다고 한다', () => {
    const bar = { x: -1200, y: 900, width: 500, height: 100 }
    expect(besides(bar, { x: -1900, y: 0, width: 400, height: 300 }, area)).toBe(bar)
    const moved = besides(bar, { x: -1500, y: 300, width: 1000, height: 650 }, area)!
    expect(moved.y + moved.height).toBeLessThanOrEqual(300)
    expect(besides(bar, area, area)).toBeNull()
  })
  it('커서는 찍는 곳 안에서만 센다', () => {
    const m = { bounds: { x: -1920, y: 0, width: 1920, height: 1080 } }
    const box = { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }
    expect(cursorIn({ x: -480, y: 810 }, m, box)).toEqual({ x: 0.5, y: 0.5 })
    expect(cursorIn({ x: -1000, y: 810 }, m, box)).toBeNull()
    expect(edgeOf({ x: 10, y: 20, width: 100, height: 50 })).toEqual({ x: 4, y: 14, width: 112, height: 62 })
  })
})

describe('영상에 곁들이는 글', () => {
  it('적고 다시 읽으면 같고, 움직이지 않으면 적지 않는다', () => {
    const b = new Notebook()
    expect([b.mark(1.234), b.mark(5)]).toEqual([1, 2])
    b.cursor(0, 0.5, 0.5)
    b.cursor(0.03, 0.9, 0.9)
    b.cursor(0.2, 0.5, 0.5005)
    b.cursor(0.3, 0.25, 0.75)
    const back = readNotes(writeNotes(b.notes))
    expect(back).toEqual({ marks: [1.23, 5], cursor: [[0, 0.5, 0.5], [0.3, 0.25, 0.75]] })
    expect(cutNotes(back, 0.3, 4)).toEqual({ marks: [0.93], cursor: [[0, 0.25, 0.75]] })
  })
  it('모르는 글이면 빈 것으로 본다', () => {
    for (const t of [null, '', '{', '3', '{"marks":"x","path":3}', '{"path":"a,b 1,2"}']) expect(readNotes(t)).toEqual({ marks: [], cursor: [] })
  })
  it('한 시간을 움직여도 작다', () => {
    const b = new Notebook()
    for (let i = 0; i < 36_000; i++) b.cursor(i / 10, (i % 97) / 97, (i % 89) / 89)
    expect(writeNotes(b.notes).length).toBeLessThan(700_000)
  })
})

describe('찍는 중에 화면의 크기가 바뀔 때', () => {
  const region = shapeOf({ width: 1920, height: 1200 }, { x: 0.25, y: 0.1, w: 0.5, h: 0.4 }, true)
  it('그대로면 고른 곳을 그대로 옮긴다', () => {
    expect(cutOf(region, 1920, 1200)).toEqual({ from: region.from, to: { x: 0, y: 0, w: region.width, h: region.height } })
  })
  it('배율만 바뀌면 같은 곳을 가득 채운다. 고르지 않은 곳은 담지 않는다', () => {
    expect(cutOf(region, 960, 600)).toEqual({ from: { x: 240, y: 60, w: 480, h: 240 }, to: { x: 0, y: 0, w: 960, h: 480 } })
  })
  it('화면의 모양이 바뀌어도 고른 비율의 곳만, 비율을 지켜 안에 넣는다', () => {
    const { from, to } = cutOf(region, 2560, 720)
    expect([from.x / 2560, from.y / 720, from.w / 2560, from.h / 720].map((v) => Number(v.toFixed(6)))).toEqual([0.25, 0.1, 0.5, 0.4])
    expect(to.w / to.h).toBeCloseTo(from.w / from.h, 6)
    expect([to.w <= region.width + 1e-6, to.h <= region.height + 1e-6]).toEqual([true, true])
    expect(to.x * 2 + to.w).toBeCloseTo(region.width, 6)
  })
  it('창 전체를 찍을 때는 전처럼 바뀐 창 전체를 안에 넣는다', () => {
    const all = shapeOf({ width: 1000, height: 500 }, null, true)
    expect(cutOf(all, 500, 500)).toEqual({ from: { x: 0, y: 0, w: 500, h: 500 }, to: { x: 250, y: 0, w: 500, h: 500 } })
  })
})
