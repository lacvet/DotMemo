// 그림을 읽는 창의 셈: 띠 나누기, 여백, 행 묶기, 모델의 답을 글로, 버리는 줄
import { describe, expect, it } from 'vitest'
import { bands, CFG, decode, fitSize, lineSize, padded, permille, planes, type Quad, readable, rows, doubtful, eastern } from '../../../src/renderer/src/ocr/layout'

/** 모든 높이의 줄이 띠 하나의 것인지: 가운데가 [from, to)에 든 띠의 수 */
const owners = (list: ReturnType<typeof bands>, mid: number): number => list.filter((b) => mid >= b.from && mid < b.to).length

describe('띠 나누기', () => {
  it('넓은 그림만 줄인다', () => {
    expect(fitSize(1920, 1080)).toEqual({ w: 1920, h: 1080 })
    expect(fitSize(5120, 2880)).toEqual({ w: 2560, h: 1440 })
    expect(fitSize(1000, 20_000)).toEqual({ w: 1000, h: 20_000 })
    expect(fitSize(20_000, 1)).toEqual({ w: 2560, h: 1 })
  })
  it('낮은 그림은 하나로 읽고, 큰 그림은 겹쳐 나눈다. 높이 1px과 20,000px', () => {
    expect(bands(1000, 1)).toEqual([{ y: 0, h: 1, from: -Infinity, to: Infinity }])
    expect(bands(1000, 1250)).toHaveLength(1)
    for (const [w, h] of [[1000, 1251], [1000, 20_000], [2560, 1440], [300, 4000]] as const) {
      const list = bands(w, h)
      expect(list.length).toBeGreaterThan(1)
      expect(list.at(-1)!.y + list.at(-1)!.h).toBe(h)
      // 앞 띠의 끝이 다음 띠의 처음보다 겹침만큼 뒤에 있다
      for (let i = 1; i < list.length; i++) expect(list[i - 1]!.y + list[i - 1]!.h - list[i]!.y).toBe(CFG.over)
      // 겹친 곳의 줄은 꼭 한 띠에만 든다
      for (let mid = 0; mid < h; mid += 7) expect(owners(list, mid)).toBe(1)
    }
    expect(bands(1000, 4000)[0]!.h).toBe(1000)
    expect(bands(300, 4000)[0]!.h).toBe(1024)
    expect(bands(2560, 4000)[0]!.h).toBe(391)
  })
  it('여백은 왼쪽과 위 16, 전체가 32의 배수가 되게 16에서 47', () => {
    for (let n = 1; n < 200; n++) {
      expect(padded(n) % 32).toBe(0)
      expect(padded(n) - n - CFG.pad).toBeGreaterThanOrEqual(16)
      expect(padded(n) - n - CFG.pad).toBeLessThanOrEqual(47)
    }
  })
})

const box = (x: number, y: number, w = 100, h = 20): Quad => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]

describe('행 묶기', () => {
  it('높이의 가운데가 겹치면 한 행이고 왼쪽부터 놓는다', () => {
    const out = rows([{ id: 'c', box: box(10, 60) }, { id: 'b', box: box(200, 13) }, { id: 'a', box: box(10, 10) }])
    expect(out.map((r) => [r.id, r.first])).toEqual([['a', true], ['b', false], ['c', true]])
  })
})

describe('줄 읽기', () => {
  it('높이 48, 폭은 0.8배이고 16에서 3200. 세로로 긴 조각은 눕힌다', () => {
    expect(lineSize(200, 20)).toEqual({ w: 384, turned: false })
    expect(lineSize(20, 200)).toEqual({ w: 384, turned: true })
    expect(lineSize(10, 100)).toEqual({ w: 384, turned: true })
    expect(lineSize(20, 20)).toEqual({ w: 38, turned: false })
    expect(lineSize(10_000, 10).w).toBe(3200)
  })
  it('평면은 B, G, R 차례다', () => {
    expect([...planes(new Uint8ClampedArray([255, 0, 127.5, 255]), 1)]).toEqual([expect.closeTo(0, 2), -1, 1])
  })
  const keys = ['가', '나', ' ']
  /** 시간마다 [없음, 가, 나, 빈칸]의 확률 */
  const run = (...steps: number[][]) => decode(Float32Array.from(steps.flat()), steps.length, 4, keys)
  it('같은 글자가 이어지면 한 번만 적고 확신의 평균을 낸다', () => {
    const read = run([0.05, 0.9, 0.05, 0], [0.05, 0.9, 0.05, 0], [0.9, 0.05, 0.05, 0], [0.1, 0.1, 0.8, 0])
    expect(read.text).toBe('가나')
    expect(read.mean).toBeCloseTo(0.85)
  })
  it('없음 다음으로 빈칸이 그럴듯하면 넣고, 이어진 빈칸은 하나다', () => {
    const gap = [0.99, 0.002, 0.001, 0.007]
    expect(run([0.05, 0.9, 0.05, 0], gap, gap, [0.1, 0.1, 0.8, 0]).text).toBe('가 나')
    expect(run([0.05, 0.9, 0.05, 0], [0.9, 0.08, 0.01, 0.01], [0.1, 0.1, 0.8, 0]).text).toBe('가나')
  })
  it('확신이 0.8보다 낮거나 글자와 숫자가 둘보다 적으면 버린다', () => {
    expect(readable({ text: '견적', mean: 0.8 })).toBe(true)
    expect(readable({ text: '견적', mean: 0.79 })).toBe(false)
    expect(readable({ text: 'a', mean: 0.99 })).toBe(false)
    expect(readable({ text: '- ||: 1', mean: 0.99 })).toBe(false)
    expect(readable({ text: '12', mean: 0.99 })).toBe(true)
    expect(readable({ text: '', mean: 0 })).toBe(false)
  })
  it('자리는 천분율이고 그림 밖으로 나가지 않는다', () => {
    expect(permille(box(100, 50, 200, 25), 1000, 500)).toEqual([100, 100, 200, 50])
    expect(permille(box(-10, -10, 2000, 2000), 1000, 500)).toEqual([0, 0, 1000, 1000])
  })
})

describe('일본어·중국어 모델로 다시 읽을 줄', () => {
  const line = (text: string, wide: number, mean = 0.97): boolean => doubtful({ text, mean }, wide * 20, 20)
  it('확신이 낮거나, 줄 길이에 견주어 글자가 너무 적은 줄이다', () => {
    expect(line('담당: 사토, 내선 4821', 10, 0.89)).toBe(true)
    // '仓库A'를 'A'로, '不良率比上个月下降了0.4%。'를 '0.4%'로 읽은 것
    expect(line('A', 2.3)).toBe(true)
    expect(line('0.4%', 11)).toBe(true)
  })
  it('제대로 읽은 한국어와 영어 줄은 다시 읽지 않는다', () => {
    expect(line('견적서를 확인했고 다음 주에 답한다고 합니다.', 20)).toBe(false)
    expect(line('Weekly production plan update', 14)).toBe(false)
    expect(line('12,500', 3)).toBe(false)
  })
  it('한자와 가나를 알아본다', () => expect(['倉庫A', 'ご確認', '창고 A', 'Stock 118'].map(eastern)).toEqual([true, true, false, false]))
})
