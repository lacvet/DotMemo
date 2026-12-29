import { describe, expect, it } from 'vitest'
import {
  addText, coverTargets, covered, merge, move, moveTo, nextBlank, pointerAt, remove, shrunk, viewAll, viewOf, withCover, withoutRing
} from '../../../../src/renderer/src/features/tools/steps/model'
import { blank, type Doc, type Layer } from '../../../../src/renderer/src/features/tools/common/annotate/model'
import type { Step, StepDoc } from '../../../../src/shared/tools/steps'
import { viewBox } from '../../../../src/shared/tools/steps'

const shot = (width = 2880, height = 1800) => ({ id: 's', width, height, scale: 2, at: { x: 500, y: 400 } })
const step = (id: string, more: Partial<Step> = {}): Step => ({ id, text: '', shot: shot(), view: 'wide', crop: null, marks: 'ring', ...more })
const doc = (...steps: Step[]): StepDoc => ({ v: 1, id: 'd', title: '', made: '2026-12-26T00:00:00Z', from: null, steps })
const ids = (d: StepDoc): string => d.steps.map((s) => s.id).join('')

describe('단계 옮기기', () => {
  const d = doc(step('a'), step('b'), step('c'), step('d'))
  it('고른 것들을 한 칸 옮기고, 끝에 닿으면 그대로다', () => {
    expect(ids(move(d, ['b', 'd'], -1))).toBe('badc')
    expect(move(d, ['a', 'b'], -1)).toBe(d)
    expect(ids(move(d, ['c', 'd'], 1))).toBe('abcd')
  })
  it('끌어 놓은 자리로 모아 옮긴다', () => {
    expect(ids(moveTo(d, ['a', 'c'], 4))).toBe('bdac')
    expect(ids(moveTo(d, ['d'], 0))).toBe('dabc')
    expect(moveTo(d, ['b'], 1)).toBe(d)
    expect(moveTo(d, ['b'], 2)).toBe(d)
  })
})

describe('지우기와 합치기', () => {
  const d = doc(step('a', { text: '하나' }), step('b', { text: '둘', shot: null }), step('c', { text: '셋' }))
  it('지운다', () => expect(ids(remove(d, ['b']))).toBe('ac'))
  it('남길 그림의 단계가 앞자리에 오고 글은 줄로 잇는다', () => {
    const m = merge(d, ['a', 'b', 'c'], 'c')
    expect(ids(m)).toBe('c')
    expect(m.steps[0]!.text).toBe('하나\n둘\n셋')
  })
  it('하나만 고르거나 남길 것이 없으면 그대로다', () => {
    expect(merge(d, ['a'], 'a')).toBe(d)
    expect(merge(d, ['a', 'b'], 'c')).toBe(d)
  })
  it('글만 있는 단계를 뒤에 둔다', () => {
    const x = addText(d, 'a', 'z')
    expect(ids(x)).toBe('azbc')
    expect(x.steps[1]!.shot).toBeNull()
  })
  it('다음 빈 단계는 끝에서 처음으로 돈다', () => {
    const d2 = doc(step('a'), step('b', { text: '씀' }), step('c'))
    expect(nextBlank(d2, 'a')).toBe('c')
    expect(nextBlank(d2, 'c')).toBe('a')
  })
})

describe('보이는 곳', () => {
  it("'직접'은 지금 보이는 자리에서 시작한다", () => {
    const s = step('a')
    expect(viewOf(s, 'own')).toEqual({ view: 'own', crop: viewBox(s) })
    expect(viewOf(s, 'all')).toEqual({ view: 'all', crop: null })
  })
  it("'직접'은 크기가 같은 화면에만 퍼진다", () => {
    const own = step('a', { view: 'own', crop: { x: 1, y: 2, w: 3, h: 4 } })
    const d = doc(own, step('b'), step('c', { shot: shot(1000, 800) }), step('t', { shot: null }))
    const r = viewAll(d, 'a')
    expect(r.changed).toBe(1)
    expect(r.doc.steps[1]).toMatchObject({ view: 'own', crop: { x: 1, y: 2, w: 3, h: 4 } })
    expect(r.doc.steps[2]!.view).toBe('wide')
  })
})

describe('가리기', () => {
  const cover = { id: 9, kind: 'cover' as const, x: 1, y: 1, w: 10, h: 10, ink: '#111113', size: 1 as const }
  it('크기가 같은 화면만 대상이다', () => {
    const d = doc(step('a'), step('b', { shot: shot(1000, 800) }), step('c', { shot: null }), step('d'))
    expect(coverTargets(d, shot())).toEqual({ ids: ['a', 'd'], other: 1 })
  })
  it('같은 자리에 두 번 넣지 않고, 번호는 겹치지 않는다', () => {
    const marks = blank(1920)
    const once = withCover(marks, cover)
    expect(once.layers.map((l) => l.id)).toEqual([1])
    expect(withCover(once, cover)).toBe(once)
    expect(covered(once)).toBe(true)
    expect(covered(marks)).toBe(false)
  })
  it('마우스가 있던 자리는 지름 56의 두 배(배율 2)로 보인다', () => {
    expect(pointerAt(shot())).toEqual({ x: 444, y: 344, w: 112, h: 112 })
    expect(pointerAt({ ...shot(), at: null })).toBeNull()
  })
  it('5.31까지 앱이 넣어 둔 빨간 고리만 빼고, 옮긴 것과 직접 그린 것은 남긴다', () => {
    const ring = { id: 1, kind: 'oval' as const, x: 444, y: 344, w: 112, h: 112, ink: '#e5484d', size: 1 as const }
    const of = (...layers: Layer[]): Doc => ({ ...blank(1920), layers })
    expect(withoutRing(of(ring, cover), shot()).layers).toEqual([cover])
    for (const l of [{ ...ring, x: 450 }, { ...ring, id: 3 }, { ...ring, ink: '#0090ff' }, { ...ring, opacity: 0.5 }, { ...ring, name: '여기' }, { ...ring, locked: true }]) expect(withoutRing(of(l), shot()).layers).toEqual([l])
  })
})

describe('기록에 넣는 그림을 줄이기', () => {
  it('자리, 크기, 지난 점, 굵기의 단위를 같은 비율로 줄인다', () => {
    const doc: Doc = { ...blank(1920), layers: [{ id: 1, kind: 'oval', x: 444, y: 344, w: 112, h: 112, ink: '#e5484d', size: 1 }] }
    const pen = { id: 2, kind: 'pen' as const, ink: '#000', size: 0 as const, x: 100, y: 40, w: 20, h: -10, points: [0, 0, 20, -10] }
    const half = shrunk({ ...doc, layers: [...doc.layers, pen] }, 0.5)
    expect(half.unit).toBe(doc.unit / 2)
    expect(half.layers[1]).toMatchObject({ x: 50, y: 20, w: 10, h: -5, points: [0, 0, 10, -5], size: 0 })
    expect(half.layers[0]!.w).toBe(doc.layers[0]!.w / 2)
  })
})
