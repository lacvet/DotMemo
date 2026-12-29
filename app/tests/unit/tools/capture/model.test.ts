/** 고르기의 계산과 찍은 점의 확인 */
import { describe, expect, it } from 'vitest'
import { corner, crop, middle } from '../../../../src/main/tools/capture/geometry'
import { patternAt } from '../../../../src/main/tools/common/pattern'
import { areaOf, beside, fitOf, isClick, step, toPicture, toView } from '../../../../src/renderer/src/features/tools/capture/model'
import { blackShare, darkness, toPixels } from '../../../../src/renderer/src/features/tools/common/raw'

/** 파랑, 초록, 빨강 차례의 무늬 */
function raw(width: number, height: number): { data: Uint8Array<ArrayBuffer>; width: number; height: number } {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = patternAt(x, y, 0)
      data.set([b, g, r, 255], (y * width + x) * 4)
    }
  }
  return { data, width, height }
}
const solid = (n: number, black: number): { data: Uint8ClampedArray<ArrayBuffer> } => {
  const data = new Uint8ClampedArray(n * 4).fill(255)
  for (let i = 0; i < black; i++) data.set([0, 0, 0], i * 4)
  return { data }
}

describe('화면의 자리와 그림의 점', () => {
  // 1920×1080 모니터를 배율 1.25로 쓰면 화면은 1536×864다
  const fit = fitOf({ width: 1920, height: 1080 }, { width: 1536, height: 864 })
  it('배율이 정수가 아니어도 끝에서 끝까지 맞는다', () => {
    expect(toPicture({ x: 0, y: 0 }, fit)).toEqual({ x: 0, y: 0 })
    expect(toPicture({ x: 1536, y: 864 }, fit)).toEqual({ x: 1920, y: 1080 })
    expect(toPicture({ x: 101, y: 33 }, fit)).toEqual({ x: 126, y: 41 })
    expect(toView({ x: 1920, y: 1080 }, fit)).toEqual({ x: 1536, y: 864 })
  })
  it('화면 밖으로 끌면 가장자리에서 멈춘다', () => {
    expect(toPicture({ x: -40, y: 9999 }, fit)).toEqual({ x: 0, y: 1080 })
  })
  it('어느 쪽으로 끌어도 같은 자리다', () => {
    expect(areaOf({ x: 50, y: 60 }, { x: 10, y: 20 })).toEqual({ x: 10, y: 20, w: 40, h: 40 })
  })
  it('눌렀다 뗀 것은 고른 것이 아니다', () => {
    expect(isClick({ x: 0, y: 0, w: 3, h: 2 }, fit)).toBe(true)
    expect(isClick({ x: 0, y: 0, w: 200, h: 2 }, fit)).toBe(false)
  })
  it('화살표는 한 점, Shift와 함께는 열 점 움직이고 화면 안에 머문다', () => {
    expect(step({ x: 5, y: 5 }, 'ArrowLeft', false, fit)).toEqual({ x: 4, y: 5 })
    expect(step({ x: 5, y: 5 }, 'ArrowLeft', true, fit)).toEqual({ x: 0, y: 5 })
    expect(step({ x: 1915, y: 5 }, 'ArrowRight', true, fit)).toEqual({ x: 1920, y: 5 })
    expect(step({ x: 5, y: 5 }, 'a', false, fit)).toBeNull()
  })
  it('확대경은 가장자리에서 반대쪽으로 간다', () => {
    const view = { width: 800, height: 600 }
    expect(beside({ x: 100, y: 100 }, 132, view)).toEqual({ x: 120, y: 120 })
    expect(beside({ x: 790, y: 590 }, 132, view)).toEqual({ x: 638, y: 438 })
  })
})

describe('자르기', () => {
  it('고른 점만 남고 색의 차례가 바로잡힌다', () => {
    const cut = crop(raw(40, 30), { x: 7, y: 11, w: 5, h: 4 })
    expect([cut.width, cut.height, cut.data.length]).toEqual([5, 4, 80])
    const p = toPixels(cut)
    expect([...p.data.slice(0, 4)]).toEqual([...patternAt(7, 11, 0), 255])
    expect([...p.data.slice(-4)]).toEqual([...patternAt(11, 14, 0), 255])
  })
  it('잘라 낸 그림에 나머지 화면이 딸려 오지 않는다', () => {
    expect(crop(raw(40, 30), { x: 7, y: 11, w: 5, h: 4 }).data.buffer.byteLength).toBe(80)
  })
  it('화면을 넘은 자리는 화면 안으로 줄인다', () => {
    const cut = crop(raw(40, 30), { x: 38, y: 28, w: 100, h: 100 })
    expect([cut.width, cut.height]).toEqual([2, 2])
  })
  it('비치는 점은 불투명해진다', () => {
    const p = toPixels({ data: new Uint8Array([1, 2, 3, 0]), width: 1, height: 1 })
    expect([...p.data]).toEqual([3, 2, 1, 255])
  })
})

describe('캡처를 막은 화면', () => {
  it('온통 검으면 막힌 것으로 본다', () => {
    expect(darkness(solid(1000, 1000))).toBe('blocked')
    expect(blackShare(solid(0, 0))).toBe(0)
  })
  it('검은 바탕에 글이 있는 터미널은 막지 않고 살펴보라고 한다', () => {
    expect(darkness(solid(1000, 990))).toBe('partly')
  })
  it('검은 곳이 적으면 말하지 않는다', () => {
    expect(darkness(solid(1000, 300))).toBeNull()
  })
})

describe('작은 창의 자리', () => {
  const area = { x: 1920, y: 30, width: 1000, height: 700 }
  it('그 모니터의 오른쪽 아래와 가운데', () => {
    expect(corner({ width: 460, height: 420 }, area)).toEqual({ x: 2444, y: 294, width: 460, height: 420 })
    expect(middle({ width: 600, height: 500 }, area)).toEqual({ x: 2120, y: 130, width: 600, height: 500 })
  })
  it('모니터보다 크면 줄인다', () => {
    expect(middle({ width: 1180, height: 780 }, area)).toEqual({ x: 1936, y: 46, width: 968, height: 668 })
  })
})
