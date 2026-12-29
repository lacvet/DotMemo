import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  addItem, addMedia, bare, captionsOf, change, cutOut, double, hold, insertMain, move, paste, remove, reorder, setCaptions, setEnter, setEnters, setFx, setLook, setTrack, speedUp, split, trim, turnInto
} from '../../../../src/renderer/src/features/tools/video/project/edits'
import { begin, push, redo, undo } from '../../../../src/renderer/src/features/tools/video/project/history'
import {
  clipOf, faults, longOf, mainClips, type MediaClip, type Project, readProject, stageOf, VERSION, writeProject
} from '../../../../src/renderer/src/features/tools/video/project/model'
import { clock, fine, spoken } from '../../../../src/renderer/src/features/tools/video/project/time'
import { caption, cover, dice, F, film, having, on, piece, S, type Shown, shown, spans, title, video } from './kit'

const froms = (p: Project): number[] => mainClips(p).map((c) => c.from / S)

describe('영상 고치기', () => {
  it('들어내면 모든 줄이 함께 당겨지고, 걸친 가리기와 글은 줄어든다', () => {
    const p = having(film(10, 5), cover(1, 6), title(2, 1), caption(6, 3), caption(10, 2))
    const q = cutOut(p, 3 * S, 5 * S)
    expect(spans(q, 'main')).toEqual([[0, 3], [3, 8], [8, 13]])
    expect(froms(q)).toEqual([0, 5, 0])
    expect(spans(q, 'mark')).toEqual([[1, 5]])
    expect(spans(q, 'text')).toEqual([[2, 3]])
    expect(spans(q, 'caption')).toEqual([[4, 7], [8, 10]])
    expect(faults(q)).toEqual([])
  })
  it('거꾸로 끌거나 끝을 넘겨 끌어도 있는 데까지만 들어낸다', () => {
    const p = film(10)
    expect(spans(cutOut(p, 99 * S, 8 * S), 'main')).toEqual([[0, 8]])
    expect(cutOut(p, 12 * S, 15 * S)).toBe(p)
    expect(cutOut(p, 3 * S, 3 * S + 10)).toBe(p)
  })
  it('배경음은 영상을 잘라도 그대로이고, 설명은 함께 잘린다', () => {
    let p = { ...film(10), sources: [video('s0', 10 * S), video('v', 60 * S, { kind: 'sound' })] }
    p = addMedia(p, 'sound', { ...piece('v', 0, 10 * S), at: 0 }).project
    p = addMedia(p, 'sound', { ...piece('v', 0, 10 * S), at: 0 }, true).project
    const q = cutOut(p, 2 * S, 4 * S)
    expect(spans(q, 'voice')).toEqual([[0, 2], [2, 8]])
    expect((on(q, 'voice')[1] as MediaClip).from).toBe(4 * S)
    expect(spans(q, 'music')).toEqual([[0, 10]])
    expect(longOf(q)).toBe(8 * S)
  })
  it('나누면 두 조각이 이어지고, 이어 붙인 자리의 원본도 이어진다', () => {
    const q = split(having(film(10), cover(2, 6)), 4 * S, null)
    expect(spans(q, 'main')).toEqual([[0, 4], [4, 10]])
    expect(froms(q)).toEqual([0, 4])
    expect(spans(q, 'mark')).toEqual([[2, 8]])
    expect(split(q, 4 * S, null)).toBe(q)
    const c = on(q, 'mark')[0]!.id
    expect(spans(split(q, 5 * S, c), 'mark')).toEqual([[2, 5], [5, 8]])
    expect(spans(split(q, 5 * S, c), 'main')).toEqual([[0, 4], [4, 10]])
  })
  it('차례를 바꾸면 위에 얹은 것이 그 장면을 따라간다', () => {
    const p = having(film(4, 6), cover(1, 2), title(5, 2), caption(3, 3))
    const q = reorder(p, mainClips(p)[0]!.id, 1)
    expect(froms(q)).toEqual([0, 0])
    expect(mainClips(q).map((c) => c.source)).toEqual(['s1', 's0'])
    expect(spans(q, 'mark')).toEqual([[7, 9]])
    expect(spans(q, 'text')).toEqual([[1, 3]])
    expect(spans(q, 'caption')).toEqual([[0, 2], [9, 10]])
    expect(faults(q)).toEqual([])
  })
  it('가운데에 끼워 넣으면 가리기는 나뉘고 새 영상에는 걸리지 않는다', () => {
    const p = { ...having(film(10), cover(2, 6)), sources: [video('s0', 10 * S), video('n', 3 * S)] }
    const q = insertMain(p, [piece('n', 0, 3 * S)], 5 * S)
    expect(mainClips(q).map((c) => c.source)).toEqual(['s0', 'n', 's0'])
    expect(spans(q, 'mark')).toEqual([[2, 5], [8, 11]])
    expect(faults(q)).toEqual([])
  })
  it('줄였다가 다시 늘이면 가장자리의 가리기도 함께 늘어난다', () => {
    const p = having(film(10), cover(0, 10))
    const id = mainClips(p)[0]!.id
    const short = trim(trim(p, id, 'tail', 6 * S), id, 'head', 2 * S)
    expect(spans(short, 'mark')).toEqual([[0, 4]])
    const back = trim(trim(short, id, 'tail', 7 * S), id, 'head', -2 * S)
    expect(spans(back, 'main')).toEqual([[0, 9]])
    expect(froms(back)).toEqual([0])
    expect(spans(back, 'mark')).toEqual([[0, 9]])
    // 원본보다 길어질 수 없다
    expect(spans(trim(back, id, 'tail', 99 * S), 'main')).toEqual([[0, 10]])
    expect(trim(back, id, 'head', -5 * S)).toBe(back)
  })
  it('나눈 앞 조각을 늘여 뒷조각의 가려 둔 장면이 다시 나오면 거기서도 가린다', () => {
    const p = split(having(film(10), cover(5, 2)), 4 * S, null)
    const q = trim(p, mainClips(p)[0]!.id, 'tail', 8 * S)
    expect(spans(q, 'main')).toEqual([[0, 8], [8, 14]])
    expect(spans(q, 'mark')).toEqual([[5, 7], [9, 11]])
  })
  it('늘여도 닿지 않은 가리기는 그대로다', () => {
    const p = cutOut(having(film(10), cover(1, 3)), 8 * S, 10 * S)
    const id = mainClips(p)[0]!.id
    expect(spans(trim(p, id, 'tail', 10 * S), 'mark')).toEqual([[1, 4]])
  })
  it('빠르게 하면 위에 얹은 것도 줄고, 걸친 장은 모두 가린다', () => {
    const p = having(film(4, 4), title(5, 2))
    const mark = addItem(p, { ...cover(0, 1), at: F * 5, long: F * 6 }).project
    const id = mainClips(p)[0]!.id
    const q = speedUp(mark, id, 2)
    expect(spans(q, 'main')).toEqual([[0, 2], [2, 6]])
    expect(on(q, 'mark')[0]).toMatchObject({ at: F * 2, long: F * 4 })
    expect(spans(q, 'text')).toEqual([[3, 5]])
    expect(speedUp(q, id, 2)).toBe(q)
  })
  it('첫 조각에는 전환이 없고, 앞이 바뀌면 전환이 사라진다', () => {
    const p = film(4, 4, 4)
    const [a, b] = mainClips(p)
    expect(setEnter(p, a!.id, { kind: 'fade', long: S })).toBe(p)
    const q = setEnter(p, b!.id, { kind: 'fade', long: S })
    expect(mainClips(q)[1]!.enter).toEqual({ kind: 'fade', long: S })
    expect(mainClips(remove(q, a!.id))[0]!.enter).toBeUndefined()
    // 앞을 조금 줄여도 이어지는 전환은 남는다
    expect(mainClips(trim(q, b!.id, 'head', 5 * S))[1]!.enter).toBeDefined()
    // 전환보다 짧아지면 전환도 짧아진다
    expect(mainClips(trim(q, b!.id, 'tail', 4 * S + F * 10))[1]!.enter!.long).toBe(F * 10)
  })
})
describe('다른 줄 고치기', () => {
  it('자막은 겹치지 않는 자리에 놓는다', () => {
    const p = having(film(20), caption(1, 3), caption(2, 3), caption(4.5, 3), caption(0, 3))
    expect(faults(p)).toEqual([])
    expect(spans(p, 'caption')).toEqual([[0, 1], [1, 4], [4, 7], [7, 10]])
  })
  it('옮기면 가까운 빈자리로 가고, 글과 강조는 겹쳐도 된다', () => {
    const p = having(film(20), caption(0, 2), caption(5, 2), title(0, 3), title(1, 3))
    const [a, b] = on(p, 'caption')
    expect(spans(move(p, a!.id, 4.5 * S), 'caption')).toEqual([[3, 5], [5, 7]])
    expect(spans(move(p, a!.id, 6.2 * S), 'caption')).toEqual([[5, 7], [7, 9]])
    expect(spans(move(p, b!.id, -5 * S), 'caption')).toEqual([[0, 2], [2, 4]])
    expect(spans(move(p, on(p, 'text')[0]!.id, 2 * S), 'text')).toEqual([[1, 4], [2, 5]])
  })
  it('이웃을 넘어 늘어나지 않는다', () => {
    const p = having(film(20), caption(1, 2), caption(5, 2))
    const [a, b] = on(p, 'caption')
    expect(spans(trim(p, a!.id, 'tail', 9 * S), 'caption')).toEqual([[1, 5], [5, 7]])
    expect(spans(trim(p, b!.id, 'head', 0), 'caption')).toEqual([[1, 3], [3, 7]])
    expect(spans(trim(p, b!.id, 'head', 30 * S), 'caption')[1]![0]).toBeCloseTo(7 - 1 / 30)
  })
  it('얹은 영상이 겹치면 새 줄이 생기고, 뒤에 넣은 것이 위에 온다', () => {
    let p = { ...film(10), sources: [video('s0', 10 * S), video('o', 9 * S)] }
    for (const at of [0, 1, 8]) p = addMedia(p, 'over', { ...piece('o', 0, 2 * S), at: at * S }).project
    const over = p.tracks.filter((t) => t.kind === 'over')
    expect(over.map((t) => [t.name, t.clips.length])).toEqual([['영상 3', 2], ['영상 2', 1]])
    expect(p.tracks.map((t) => t.kind)).toEqual(['caption', 'text', 'mark', 'over', 'over', 'main', 'sound', 'sound'])
    expect(faults(p)).toEqual([])
  })
  it('지우고 당기면 그 줄의 뒤만 온다', () => {
    const p = having(film(20), caption(1, 2), caption(5, 2), title(8, 2))
    const q = remove(p, on(p, 'caption')[0]!.id, true)
    expect(spans(q, 'caption')).toEqual([[3, 5]])
    expect(spans(q, 'text')).toEqual([[8, 10]])
  })
  it('같은 값으로 바꾸면 바뀌지 않은 것이다', () => {
    const p = having(film(5), title(1, 2, '가'))
    const id = on(p, 'text')[0]!.id
    expect(change(p, id, { text: '가' })).toBe(p)
    expect(clipOf(change(p, id, { text: '나' }), id)).toMatchObject({ text: '나' })
    expect(on(p, 'text')[0]).toMatchObject({ text: '가' })
  })
  it('오려 둔 것을 붙이고, 하나 더 둔다', () => {
    const p = having(film(6), cover(1, 2))
    const main = mainClips(p)[0]!
    const { project, ids } = paste(p, hold(p, main.id)!, 3 * S)
    expect(spans(project, 'main')).toEqual([[0, 3], [3, 9], [9, 12]])
    expect(clipOf(project, ids[0]!)).toMatchObject({ at: 3 * S, from: 0 })
    expect(faults(project)).toEqual([])
    // 붙인 장면에도 가리기가 따라온다
    expect(spans(project, 'mark')).toEqual([[1, 3], [4, 6]])
    expect(spans(double(p, on(p, 'mark')[0]!.id).project, 'mark')).toEqual([[1, 3], [3, 5]])
  })
  it('자막을 읽어 오면 있던 것을 바꾸고, 걸친 것은 다음 것이 나올 때 끝낸다', () => {
    const p = setCaptions(having(film(9), caption(0, 1)), [{ from: 3 * S, to: 5 * S, text: '둘' }, { from: S, to: 4 * S, text: '하나' }, { from: 6 * S, to: 7 * S, text: ' ' }])
    expect(on(p, 'caption').map((c) => ('text' in c ? c.text : ''))).toEqual(['하나', '둘'])
    expect(spans(p, 'caption')).toEqual([[1, 3], [3, 5]])
    expect(faults(p)).toEqual([])
  })
  it('함께 나오는 자막은 하나로 모으고, 영상이 끝난 뒤의 것은 빼고, 쓸 수 있는 길이를 넘지 않는다', () => {
    const p = setCaptions(having(film(4)), [
      { from: S, to: 2 * S, text: '가' }, { from: S + 90, to: 3 * S, text: '나' }, { from: 3 * S, to: 9 * S, text: '끝'.repeat(3000) }, { from: 4 * S, to: 5 * S, text: '뒤' }
    ])
    expect(captionsOf(p).map((c) => c.text.slice(0, 4))).toEqual(['가\n나', '끝끝끝끝'])
    expect(spans(p, 'caption')).toEqual([[1, 3], [3, 4]])
    expect(readProject(writeProject(p))).toEqual(p)
  })
})
describe('색, 효과, 전환', () => {
  const p = having(film(4, 3, 3), cover(1, 1))
  const [a, b] = mainClips(p)
  const fx = (q: Project): unknown => (clipOf(q, a!.id) as MediaClip).fx
  it('0으로 돌린 것은 칸도 남지 않고, 같은 값이면 그대로다', () => {
    const q = setFx(setFx(p, a!.id, { warm: 30, glow: 20 }), a!.id, { warm: 0 })
    expect(fx(q)).toEqual({ glow: 20 })
    expect(setFx(q, a!.id, { glow: 20 })).toBe(q)
    expect(clipOf(setFx(q, a!.id, { glow: 0 }), a!.id)).toEqual(a)
    expect(clipOf(setLook(setLook(p, a!.id, { light: 5 }), a!.id, { light: 0 }), a!.id)).toEqual(a)
    expect(clipOf(bare(setLook(q, a!.id, { color: 5 }), a!.id), a!.id)).toEqual(a)
    // 글과 가리기에는 걸리지 않는다
    expect(setFx(p, on(p, 'mark')[0]!.id, { warm: 10 })).toBe(p)
  })
  it('자르면 양쪽에 남고, 서서히 나타나는 것은 앞에, 사라지는 것은 뒤에만 남는다', () => {
    const q = split(change(setFx(p, a!.id, { gray: 40 }), a!.id, { rise: S, fall: S / 2 }), 2 * S, null)
    const [x, y] = mainClips(q)
    expect([x!.fx, x!.rise, x!.fall]).toEqual([{ gray: 40 }, S, undefined])
    expect([y!.fx, y!.rise, y!.fall]).toEqual([{ gray: 40 }, undefined, S / 2])
  })
  it('조각보다 길어지지 않는다', () => {
    const q = change(p, a!.id, { rise: 3 * S, fall: 3 * S })
    expect(clipOf(q, a!.id)).toMatchObject({ rise: 3 * S, fall: S })
    expect(faults(q)).toEqual([])
    const r = trim(q, a!.id, 'tail', S)
    expect(clipOf(r, a!.id)).toMatchObject({ long: S, rise: S })
    expect(faults(r)).toEqual([])
  })
  it('이음매마다 한꺼번에 넣고 뺀다', () => {
    const q = setEnters(p, { kind: 'grid', long: 9 * S })
    expect(mainClips(q).map((c) => c.enter)).toEqual([undefined, { kind: 'grid', long: 3 * S }, { kind: 'grid', long: 3 * S }])
    expect(setEnter(q, b!.id, null).tracks.flatMap((t) => t.clips).filter((c) => 'enter' in c)).toHaveLength(1)
    expect(mainClips(setEnters(q, null))).toEqual(mainClips(p))
  })
  it('가리는 방법을 바꿔도 얹은 것까지 가리는 것은 남는다', () => {
    const id = on(p, 'mark')[0]!.id
    expect(clipOf(turnInto(change(p, id, { top: true }), id, 'mosaic'), id)).toMatchObject({ kind: 'mosaic', top: true })
  })
})
describe('되돌리기와 파일', () => {
  it('되돌리고 다시 하면 같은 객체가 돌아온다', () => {
    const [a, b, c] = [film(3), film(4), film(5)]
    let h = push(push(begin(a), b, '하나'), c, '둘')
    expect(push(h, c, '그대로')).toBe(h)
    h = undo(undo(undo(h)))
    expect(h.now.project).toBe(a)
    h = redo(h)
    expect([h.now.project, h.now.what]).toEqual([b, '하나'])
    expect(push(h, a, '새로').next).toEqual([])
  })
  it('5.18.0이 쓴 1판은 모든 칸과 갈래가 그대로 읽힌다', () => {
    // 견본은 고치지 않는다. 읽지 못하게 되었으면 판을 올리고 앞 판을 고쳐 읽는 길을 둔다
    const old = readFileSync(join(import.meta.dirname, 'project-v1.json'), 'utf8')
    const p = readProject(old)
    expect(p).toEqual(JSON.parse(old))
    expect(faults(p)).toEqual([])
  })
  it('5.18.1이 쓴 2판도 모든 칸이 그대로 읽히고, 다시 적어도 2판이다', () => {
    const old = readFileSync(join(import.meta.dirname, 'project-v2.json'), 'utf8')
    const p = readProject(old)
    expect(p).toEqual(JSON.parse(old))
    expect(faults(p)).toEqual([])
    expect(readProject(writeProject(p))).toEqual(p)
  })
  it('5.19.0이 쓴 3판도 모든 칸이 그대로 읽히고, 다시 적어도 3판이다', () => {
    const old = readFileSync(join(import.meta.dirname, 'project-v3.json'), 'utf8')
    const p = readProject(old)
    expect(p).toEqual(JSON.parse(old))
    expect(faults(p)).toEqual([])
    expect(readProject(writeProject(p))).toEqual(p)
  })
  it('새로 더한 것을 쓰지 않았으면 1판으로 적어 5.18.0에서도 열리고, 하나라도 쓰면 2판이다', () => {
    const v = (p: Project): unknown => (JSON.parse(writeProject(p)) as { v: unknown }).v
    const p = having(film(3, 4), cover(1, 1), title(0, 1))
    const [a, b] = mainClips(p)
    // 간단 모드와, 5.18.0이 이미 그리던 것
    const old = [p, setEnter(p, b!.id, { kind: 'circle', long: S }), setLook(p, a!.id, { light: 30 }), speedUp(p, a!.id, 2), addMedia(p, 'over', { ...piece('s0', 0, S), at: 0, box: { x: 0, y: 0, w: 10, h: 10 } }).project]
    for (const q of old) expect(v(q)).toBe(1)
    const fresh = [
      setEnter(p, b!.id, { kind: 'ripple', long: S }), setFx(p, a!.id, { warm: 10 }), change(p, a!.id, { rise: S }), change(p, on(p, 'text')[0]!.id, { motion: 'type' }),
      change(p, on(p, 'mark')[0]!.id, { top: true }), setTrack(p, 'music', { duck: true })
    ]
    for (const q of fresh) {
      expect(v(q)).toBe(2)
      expect(readProject(writeProject(q))).toEqual({ ...q, v: 2 })
      // 5.18.0은 1판의 칸만 안다. 2판의 칸이 1판으로 적힌 파일은 읽지 않고 새 버전의 것이라고 알린다
      expect(() => readProject(JSON.stringify({ ...q, v: 1 }))).toThrow('더 새로운 버전')
    }
    // 원래대로 돌리면 다시 1판이다
    expect(v(bare(fresh[1]!, a!.id))).toBe(1)
    expect(v(setFx(fresh[1]!, a!.id, { warm: 0 }))).toBe(1)
    expect(v(setTrack(fresh[5]!, 'music', { duck: false }))).toBe(1)
    expect(v(change(fresh[2]!, a!.id, { rise: undefined }))).toBe(1)
  })
  it('적었다 읽으면 같고, 상했거나 새 판이면 까닭을 말한다', () => {
    const p = having(film(3, 4), cover(1, 1), title(0, 1), caption(2, 1))
    expect(readProject(writeProject(p))).toEqual(p)
    expect(() => readProject('{"v":1')).toThrow('상했습니다')
    expect(() => readProject(JSON.stringify({ ...p, w: 'x' }))).toThrow('상했습니다')
    expect(() => readProject(JSON.stringify({ ...p, v: 0 }))).toThrow('상했습니다')
    expect(() => readProject(JSON.stringify({ ...p, v: VERSION + 1 }))).toThrow('더 새로운 버전')
  })
  it('화면의 크기는 짝수이고 1080p를 넘지 않는다', () => {
    expect(stageOf(3840, 2160)).toEqual({ w: 1920, h: 1080 })
    expect(stageOf(1080, 1920)).toEqual({ w: 1080, h: 1920 })
    expect(stageOf(801, 333)).toEqual({ w: 802, h: 334 })
    expect(stageOf(3440, 1440)).toEqual({ w: 1920, h: 804 })
  })
  it('시각을 읽기 쉽게 적는다', () => {
    expect([clock(0), clock(65 * S), clock(3725 * S), fine(65.5 * S), spoken(2.34 * S), spoken(125 * S), spoken(3600 * S)])
      .toEqual(['00:00', '01:05', '1:02:05', '01:05.15', '2.3초', '2분 5초', '1시간'])
  })
})

// ── 무작위로 고치기 ──
type Step = (p: Project, n: (most: number) => number) => Project
const at = (p: Project, n: (most: number) => number): number => n(longOf(p) + 2 * S)
const any = <T,>(xs: readonly T[], n: (most: number) => number): T | undefined => xs[n(xs.length)]
let fresh = 0
/** 주 트랙을 자르고 옮기는 것. 가린 장면은 이 가운데 무엇을 해도 가려져 있어야 한다 */
const CUTS: readonly Step[] = [
  (p, n) => { const a = at(p, n); return cutOut(p, a, a + n(2 * S)) },
  (p, n) => split(p, at(p, n), null),
  (p, n) => { const c = any(mainClips(p), n); return c ? reorder(p, c.id, n(mainClips(p).length)) : p },
  (p, n) => { const c = any(mainClips(p), n); return c ? trim(p, c.id, n(2) ? 'head' : 'tail', c.at + n(c.long + 4 * S) - 2 * S) : p },
  (p, n) => { const c = any(mainClips(p), n); return c && n(4) === 0 ? remove(p, c.id) : p },
  (p, n) => { const c = any(mainClips(p), n); return c && mainClips(p).length < 10 ? paste(p, hold(p, c.id)!, at(p, n)).project : p },
  (p, n) => { const c = any(mainClips(p), n); return c ? speedUp(p, c.id, any([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4], n)!) : p },
  (p, n) => {
    if (mainClips(p).length > 12) return p
    const id = `n${fresh++}`
    const long = S + n(6 * S)
    return insertMain({ ...p, sources: [...p.sources, video(id, long)] }, [piece(id, 0, Math.floor(long / F) * F)], n(5) ? at(p, n) : null)
  }
]
const OTHERS: readonly Step[] = [
  (p, n) => (on(p, 'mark').length < 12 ? addItem(p, { ...cover(0, 0), at: at(p, n), long: F + n(3 * S) }).project : p),
  (p, n) => (on(p, 'caption').length < 12 ? addItem(p, { ...caption(0, 0), at: at(p, n), long: F + n(3 * S) }).project : p),
  (p, n) => addMedia(p, n(2) ? 'over' : 'sound', { ...piece('s0', 0, F * (1 + n(60)), { fadeIn: F, fadeOut: 0 }), at: at(p, n) }, n(3) === 0).project,
  (p, n) => { const c = any(p.tracks.flatMap((t) => t.clips), n); return c ? move(p, c.id, at(p, n)) : p },
  (p, n) => { const c = any(p.tracks.filter((t) => t.kind !== 'main').flatMap((t) => t.clips), n); return c ? trim(p, c.id, n(2) ? 'head' : 'tail', at(p, n)) : p },
  (p, n) => { const c = any(p.tracks.filter((t) => t.kind !== 'main').flatMap((t) => t.clips), n); return c ? remove(p, c.id, n(2) === 0) : p },
  (p, n) => { const c = any(mainClips(p), n); return c ? setEnter(p, c.id, n(3) ? { kind: n(2) ? 'fade' : 'flip', long: F * (1 + n(40)) } : null) : p },
  (p, n) => { const c = any(mainClips(p), n); return c ? change(p, c.id, { rise: n(3) ? F * (1 + n(40)) : undefined, fall: n(3) ? F * (1 + n(40)) : undefined }) : p },
  (p, n) => { const c = any(p.tracks.flatMap((t) => t.clips), n); return c ? setFx(p, c.id, { warm: n(3) * 20 - 20, shake: n(2) * 50 }) : p },
  (p, n) => { const c = any(p.tracks.flatMap((t) => t.clips), n); return c ? double(p, c.id).project : p }
]
const LIMIT = 40 * S
describe('무작위로 고치기', () => {
  it('1만 번 고쳐도 어긋난 곳이 없고, 모두 되돌리면 처음과 같다', () => {
    const n = dice(7)
    const first = having(film(6, 5), cover(1, 2))
    let done = 0
    for (let round = 0; round < 50; round++) {
      const before = JSON.stringify(first)
      const all = [first]
      let p = first
      for (let i = 0; i < 200; i++, done++) {
        const q = any([...CUTS, ...OTHERS], n)!(p, n)
        // 늘어나기만 하면 느려진다
        p = longOf(q) > LIMIT ? cutOut(q, 0, longOf(q) - LIMIT / 2) : q
        const bad = faults(p)
        if (bad.length) expect(bad, `${round}/${i}`).toEqual([])
        all.push(p)
      }
      let h = begin(first)
      for (const q of all.slice(1)) h = push(h, q, '고치기')
      while (h.past.length) h = undo(h)
      expect(h.now.project).toBe(first)
      expect(JSON.stringify(first)).toBe(before)
      expect({ ...readProject(writeProject(p)), v: 1 }).toEqual(p)
    }
    expect(done).toBe(10_000)
  }, 60_000)

  it('가렸던 장면은 자르고 옮기고 빠르게 해도 가려져 있다', () => {
    const n = dice(23)
    for (let round = 0; round < 60; round++) {
      let p = film(4, 3)
      for (let i = 0; i < 25; i++) {
        if (n(3) === 0) p = OTHERS[0]!(p, n)
        const was = shown(p)
        const step = n(CUTS.length)
        const q = CUTS[step]!(p, n)
        for (const x of shown(q)) if (!x.hidden && mustHide(was, x)) expect.fail(`${round}/${i}: ${step}번 고치기 뒤에 ${x.source}의 ${x.s / F}번째 장이 드러남`)
        p = longOf(q) > LIMIT ? cutOut(q, 0, longOf(q) - LIMIT / 2) : q
      }
    }
  }, 60_000)
})
/** 고치기 전에 그 장면이 나오던 조각마다 가려져 있었는지. 빠른 조각은 장을 건너뛰므로 앞뒤의 장이 모두 가려져 있었을 때만 따진다 */
function mustHide(was: readonly Shown[], { source, s }: Shown): boolean {
  const clips = Map.groupBy(was.filter((x) => x.source === source), (x) => x.clip)
  const told = [...clips.values()].flatMap((all) => {
    const exact = all.filter((x) => Math.abs(x.s - s) <= 2)
    if (exact.length) return [exact.every((x) => x.hidden)]
    const [before, after] = [all.findLast((x) => x.s < s), all.find((x) => x.s > s)]
    // 빠른 조각의 마지막 장은 원본의 여러 장에 걸친다
    const last = before && !after && s - before.s < before.step
    return before && (after || last) ? [before.hidden && (after?.hidden ?? true)] : []
  })
  return told.length > 0 && told.every(Boolean)
}
