/** 스크롤 캡처의 이어 붙이기. 줄이 말없이 빠지거나 겹치지 않는지 본다 */
import { describe, expect, it } from 'vitest'
import { cutOf } from '../../../../src/renderer/src/features/tools/capture/scroll/desk'
import { type Face, faceOf, isSame } from '../../../../src/renderer/src/features/tools/capture/scroll/face'
import { type Found, match } from '../../../../src/renderer/src/features/tools/capture/scroll/match'
import { topOf } from '../../../../src/renderer/src/features/tools/capture/scroll/mini'
import type { Progress } from '../../../../src/renderer/src/features/tools/capture/scroll/port'
import { split } from '../../../../src/renderer/src/features/tools/capture/scroll/sheet'
import { notesOf, statusOf } from '../../../../src/renderer/src/features/tools/capture/scroll/status'
import { type Seen, Stitcher } from '../../../../src/renderer/src/features/tools/capture/scroll/stitch'
import { blank, fill, lay, type Picture, random, rare, ROW, table, view, write } from './page'

const H = 360
const face = (p: Picture): Face => faceOf(p.data, p.width, p.height)
const by = (f: Found): number | string => (f.type === 'moved' ? f.by : f.why)
const moved = (page: Picture, from: number, to: number): number | string => by(match(face(view(page, from, H)), face(view(page, to, H))))

describe('두 장이 얼마나 움직였는지', () => {
  const page = table({ rows: 80 })
  it('아래로 내린 것과 위로 올린 것을 점까지 맞힌다', () => {
    for (const d of [1, 7, ROW, 100, 200]) {
      expect(moved(page, 300, 300 + d)).toBe(d)
      expect(moved(page, 700, 700 - d)).toBe(-d)
    }
    expect(moved(page, 300, 300)).toBe(0)
  })
  it('한 화면을 넘게 건너뛰면 모른다고 한다', () => {
    for (const d of [H, H + 50, 900]) expect(moved(page, 100, 100 + d)).toBeTypeOf('string')
  })
  it('겹친 곳이 좁아 믿을 수 없으면 모른다고 한다', () => {
    for (const d of [H * 0.72, H - 90, H - 40, H - 8]) expect(moved(page, 100, Math.round(100 + d))).toBeTypeOf('string')
  })
  it('비슷한 줄이 이어지는 표에서도 틀린 거리를 고르지 않는다', () => {
    // 세 줄마다 같은 글이 돌아오고, 열 줄에 한 번만 다른 줄이 낀다
    const near = table({ rows: 80, seedOf: (r) => (r % 10 === 9 ? 5000 + r : r % 3) })
    for (const d of [ROW, ROW * 3, 100, 150]) expect([d, 'same', 'lost']).toContain(moved(near, 240, 240 + d))
    // 모든 줄이 같으면 어디인지 알 수 없다
    const same = table({ rows: 80, seedOf: () => 3 })
    for (const d of [5, 13, ROW + 5, 150]) expect(moved(same, 240, 240 + d)).toBeTypeOf('string')
  })
  it('번호 없는 표를 멀리 뛰면 우연히 이어 맞은 자리를 고르지 않는다', () => {
    const wrong: number[][] = []
    let [near, sure] = [0, 0]
    for (const seed of [1, 6]) {
      const p = rare(70, seed)
      const at = Array.from({ length: 27 }, (_, i) => face(view(p, i * 2 * ROW, H)))
      // 보이는 것은 열다섯 줄이다. 열두 줄 넘게 뛰면 겹친 곳이 거의 없다
      for (let i = 0; i < at.length; i++) for (let j = i + 6; j < at.length; j++) {
        const found = by(match(at[i]!, at[j]!))
        if (typeof found === 'number') wrong.push([seed, i, j, found])
      }
      // 두 줄씩 내리는 것은 대부분 이어진다
      for (let i = 1; i < at.length; i++, near++) if (by(match(at[i - 1]!, at[i]!)) === 2 * ROW) sure++
    }
    expect(wrong).toEqual([])
    expect(sure / near).toBeGreaterThan(0.6)
  }, 30_000)
  it('화면에 붙어 있는 머리글과 바닥글은 빼고 본다', () => {
    const head = table({ rows: 2, seed: 91 })
    const foot = table({ rows: 1, seed: 92 })
    const at = (y: number): Face => face(lay(lay(view(page, y, H), head, 0), foot, H - ROW))
    const found = match(at(300), at(370))
    expect(found).toMatchObject({ type: 'moved', by: 70 })
    expect(found.zone.top).toBeGreaterThanOrEqual(ROW * 2)
    expect(found.zone.bottom).toBeGreaterThanOrEqual(ROW)
  })
  it('마우스가 올라가 색이 바뀐 줄이나 움직이는 그림이 있어도 맞힌다', () => {
    const lit = (y: number, row: number): Face => {
      const p = view(page, y, H)
      for (let i = row * p.width * 4; i < (row + ROW) * p.width * 4; i++) if (p.data[i] === 255 && i % 4 === 0) p.data[i] = 190
      return face(p)
    }
    expect(by(match(lit(300, 120), lit(350, 120)))).toBe(50)
    const gif = (y: number, seed: number): Face => {
      const p = view(page, y, H)
      const next = random(seed)
      for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) fill(p, 60 + i * 8, 150 - (y - 300) + j * 8, 8, 8, next() * 255)
      return face(p)
    }
    expect(by(match(gif(300, 1), gif(340, 2)))).toBe(40)
  })
  it('빈 곳이 많은 쪽에서 빈 줄을 머리글로 보지 않는다', () => {
    const p = blank(480, 1400)
    const next = random(3)
    // 글은 드문드문 두 줄씩 있다
    for (const y of [40, 300, 420, 700, 760, 1000]) for (const x of [20, 160, 300]) for (const line of [0, 20]) write(p, x, y + line, 14, next)
    for (const d of [60, 150]) expect(moved(p, 250, 250 + d)).toBe(d)
  })
})

/** 장을 차례로 넣고 굳힌 줄을 조각마다 모은다 */
function stitch(shots: readonly Picture[]): { parts: number[][]; seen: Seen[]; end: Seen } {
  const parts: number[][] = []
  const s = new Stitcher<Picture>({
    onStrip({ image, from, to }, part) {
      const rows = (parts[part] ??= [])
      for (let y = from; y < to; y++) rows.push(hash(image, y))
    },
    onDrop(part) { parts.length = Math.min(parts.length, part) }
  })
  const seen = shots.map((image) => s.add({ face: face(image), image }))
  return { end: s.end(), parts, seen }
}
/** 한 줄의 점을 숫자 하나로 */
function hash({ data, width }: Picture, y: number): number {
  let n = 7
  for (let i = y * width * 4; i < (y + 1) * width * 4; i += 4) n = (Math.imul(n, 31) + data[i]!) | 0
  return n
}
const rowsOf = (p: Picture, from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => hash(p, from + i))

describe('이어 붙이기', () => {
  const page = table({ rows: 160 })
  const at = (y: number): Picture => view(page, y, H)

  it('내리다가 올렸다가 다시 내려도 쪽과 똑같다', () => {
    const { parts, end } = stitch([0, 40, 130, 200, 150, 90, 210, 330, 480, 620, 600, 700].map(at))
    expect(parts).toEqual([rowsOf(page, 0, 700 + H)])
    expect(end).toMatchObject({ height: 700 + H, breaks: 0, repeated: false, state: 'ok' })
  })
  it('무작위로 내려도 줄이 빠지거나 겹치지 않는다', () => {
    const next = random(11)
    for (let round = 0; round < 4; round++) {
      const ys = [0]
      while (ys.at(-1)! < 2400) ys.push(Math.max(0, ys.at(-1)! + Math.round(next() * 260 - 50)))
      const { parts, end } = stitch(ys.map(at))
      expect(end.breaks).toBe(0)
      expect(parts[0]).toEqual(rowsOf(page, 0, Math.max(...ys) + H))
    }
  })
  it('붙어 있는 머리글은 처음에 한 번만 들어간다', () => {
    const head = table({ rows: 2, seed: 77 })
    const { parts } = stitch([0, 80, 170, 300, 420].map((y) => lay(at(y), head, 0)))
    expect(parts[0]).toEqual([...rowsOf(head, 0, ROW * 2), ...rowsOf(page, ROW * 2, 420 + H)])
  })
  it('놓치면 새 조각을 시작하고, 앞 조각과 다시 맞으면 이어 간다', () => {
    const { parts, seen, end } = stitch([0, 100, 900, 950, 180, 300].map(at))
    expect(seen.map((s) => s.state)).toEqual(['ok', 'ok', 'lost', 'lost', 'ok', 'ok'])
    expect(seen[2]).toMatchObject({ breaks: 1, height: 100 + H + H, spot: { at: 100 + H, top: 0 } })
    expect(end.breaks).toBe(0)
    expect(parts).toEqual([rowsOf(page, 0, 300 + H)])
  })
  it('끝까지 이어지지 않으면 조각이 나뉜 채로 남고, 끊긴 수를 알린다', () => {
    const { parts, end } = stitch([0, 100, 900, 1000].map(at))
    expect(end).toMatchObject({ breaks: 1, height: 100 + H + 100 + H })
    expect(parts).toEqual([rowsOf(page, 0, 100 + H), rowsOf(page, 900, 1000 + H)])
  })
  it('모든 줄이 같으면 보이는 만큼만 두고, 빠졌을 수 있다고 알린다', () => {
    const same = table({ rows: 80, seedOf: () => 3 })
    const { seen, end } = stitch([0, ROW, ROW * 4].map((y) => view(same, y, H)))
    expect(seen.map((s) => [s.state, s.height])).toEqual([['same', H], ['same', H], ['same', H]])
    expect(end).toMatchObject({ repeated: true, height: H })
  })
  it('놓은 자리를 알려 미리 보기가 따라간다', () => {
    const { seen } = stitch([0, 100, 40].map(at))
    expect(seen.map((s) => s.spot?.at)).toEqual([0, 100, 40])
  })
})

describe('담기와 알리기', () => {
  it('점까지 같은 장만 같다고 한다', () => {
    const p = table({ rows: 10 })
    const q = view(p, 0, p.height)
    expect(isSame(face(p), face(q))).toBe(true)
    fill(q, 100, 100, 2, 1, 0)
    expect(isSame(face(p), face(q))).toBe(false)
  })
  it('줄을 장마다 나누어도 남거나 겹치지 않는다', () => {
    expect(split(1000, 100, 1024)).toEqual([{ at: 1000, skip: 0, rows: 24 }, { at: 0, skip: 24, rows: 76 }])
    expect(split(0, 2048, 1024)).toEqual([{ at: 0, skip: 0, rows: 1024 }, { at: 0, skip: 1024, rows: 1024 }])
    expect(split(5, 0)).toEqual([])
  })
  it('화면이 실제보다 작게 와도 같은 곳을 자른다', () => {
    const roll = { width: 3840, height: 2160, area: { x: 400, y: 200, w: 1000, h: 1960 } }
    expect(cutOf(roll, { width: 3840, height: 2160 })).toEqual({ x: 400, y: 200, w: 1000, h: 1960 })
    expect(cutOf(roll, { width: 1920, height: 1080 })).toEqual({ x: 200, y: 100, w: 500, h: 980 })
  })
  it('미리 보기는 보고 있는 곳의 아래쪽을 보인다', () => {
    expect(topOf({ at: 0, h: 300, height: 300 }, 0.5, 400)).toBe(0)
    expect(topOf({ at: 1700, h: 300, height: 2000 }, 0.5, 400)).toBe(600)
    expect(topOf({ at: 500, h: 300, height: 2000 }, 0.5, 400)).toBe(0)
  })
  it('형편과 주의를 알린다', () => {
    const p: Progress = { width: 10, height: 20, state: 'ok', breaks: 0, repeated: false, moved: true, stop: null }
    expect(statusOf(null).tone).toBe('idle')
    expect(statusOf(p).tone).toBe('good')
    expect(statusOf({ ...p, state: 'lost' }).tone).toBe('warn')
    expect(statusOf(p)).toBe(statusOf({ ...p, height: 30 }))
    expect(notesOf(p)).toEqual([])
    expect(notesOf({ ...p, breaks: 2, repeated: true, stop: 'long' })).toHaveLength(3)
  })
})
