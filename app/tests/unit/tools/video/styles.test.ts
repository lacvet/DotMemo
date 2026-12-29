/** 자막과 제목의 모양: 모두에게, 하나만, 어떤 판으로 적히는지, 어떤 글꼴을 읽는지 */
import { describe, expect, it } from 'vitest'
import { sceneAt, wholeOf } from '../../../../src/renderer/src/features/tools/video/engine/scene'
import { addItem, addMedia, dress, setFx, setLook, setTrack } from '../../../../src/renderer/src/features/tools/video/project/edits'
import { type Caption, type Clip, FACES, mainClips, type Project, type Title } from '../../../../src/renderer/src/features/tools/video/project/model'
import { lookOf, PRESETS, weightsFor } from '../../../../src/renderer/src/features/tools/video/project/presets'
import { facesIn, isStyled, localsIn, restyle, setAll, setOwn, setShared, sharedStyle, styleOf } from '../../../../src/renderer/src/features/tools/video/project/styles'
import { lowestOf, readProject, writeProject } from '../../../../src/shared/tools/video-project'
import { caption, F, film, having, on, piece, S, title } from './kit'

const three = (): Project => having(film(10), caption(0, 2, '하나'), caption(3, 2, '둘'), title(0, 4), { ...title(6, 3), kind: 'end' } as ReturnType<typeof title>)
const caps = (p: Project): Caption[] => on(p, 'caption') as Caption[]
const looks = (p: Project): object[] => caps(p).map((c) => styleOf(p, c))
const same = (p: Project): Project => readProject(writeProject(p))

describe('모양을 적는 법', () => {
  it('꾸미지 않았으면 1판이고, 꾸미면 2판이고, 되돌려 놓으면 다시 1판이다', () => {
    const p = three()
    expect(lowestOf(p)).toBe(1)
    const styled = setShared(p, 'caption', { back: 'outline' })
    expect(lowestOf(styled)).toBe(2)
    expect(same(styled).styles).toEqual({ caption: { back: 'outline' } })
    const back = setShared(styled, 'caption', { back: undefined })
    expect(lowestOf(back)).toBe(1)
    expect(writeProject(back)).toBe(writeProject(p))
    const [c] = caps(p)
    const own = setOwn(p, c!.id, { color: '#ff0000' })
    expect(lowestOf(own)).toBe(2)
    expect(writeProject(setOwn(own, c!.id, null))).toBe(writeProject(p))
  })
  it('견본은 모두 적고 읽을 수 있고, 첫째는 아무것도 적지 않는다', () => {
    for (const x of PRESETS) expect(same(setShared(three(), 'caption', { ...x.style, place: 'top', motion: 'pop' })).styles!.caption).toEqual({ ...x.style, place: 'top', motion: 'pop' })
    expect(setShared(three(), 'caption', PRESETS[0]!.style)).toEqual(three())
    expect(new Set(PRESETS.map((x) => JSON.stringify(x.style))).size).toBe(PRESETS.length)
    expect(lookOf({ ...PRESETS[5]!.style, place: 'top', motion: 'type' })).toEqual(PRESETS[5]!.style)
  })
  it('바뀌지 않았으면 받은 것을 그대로 준다. 되돌리기에 빈 단계가 남지 않는다', () => {
    const p = setShared(three(), 'caption', { back: 'shadow' })
    expect(setShared(p, 'caption', { back: 'shadow', size: undefined })).toBe(p)
    expect(setOwn(p, caps(p)[0]!.id, null)).toBe(p)
    expect(setAll(p, 'caption', { back: 'shadow' })).toBe(p)
  })
})
describe('모두에게와 하나만', () => {
  it('고치면 모두가 바뀌고, 따로 정한 것은 그것만 바뀐다', () => {
    let p = restyle(three(), undefined, 'caption', { face: 'round' })
    const [a, b] = caps(p)
    p = restyle(p, a, 'caption', { size: 1.4 })
    expect(looks(p)).toEqual([{ face: 'round', size: 1.4 }, { face: 'round', size: 1.4 }])
    p = setOwn(p, b!.id, styleOf(p, b!))
    p = restyle(p, caps(p)[1], 'caption', { color: '#ffee00' })
    p = restyle(p, caps(p)[0], 'caption', { size: undefined })
    expect(looks(p)).toEqual([{ face: 'round' }, { face: 'round', size: 1.4, color: '#ffee00' }])
    // 제목은 그대로다
    expect(sharedStyle(p, 'title')).toEqual({})
    p = setAll(p, 'caption', styleOf(p, caps(p)[1]!))
    expect(looks(p)).toEqual([{ face: 'round', size: 1.4, color: '#ffee00' }, { face: 'round', size: 1.4, color: '#ffee00' }])
    expect(caps(p).some((c) => c.style)).toBe(false)
  })
  it('따로 정한 것이 기본 모양이어도 모두를 따라가지 않는다', () => {
    const p = three()
    const own = setOwn(setShared(p, 'caption', { face: 'hand' }), caps(p)[0]!.id, {})
    expect(looks(own)).toEqual([{}, { face: 'hand' }])
    expect(looks(same(own))).toEqual([{}, { face: 'hand' }])
  })
  it('제목과 마무리 글은 함께 바뀌고 자막과 따로다', () => {
    const p = setShared(three(), 'title', { color: '#00ff00', under: '#101010' })
    expect(sceneAt(p, 7 * S).words[0]!.style).toEqual({ color: '#00ff00', under: '#101010' })
    expect([isStyled(p, 'title'), isStyled(p, 'caption')]).toEqual([true, false])
  })
})
describe('글꼴', () => {
  it('쓰는 글씨체만 읽고, 꾸미지 않았으면 아무것도 읽지 않는다', () => {
    const p = three()
    expect(facesIn(p)).toEqual([])
    const [a, b] = caps(p)
    const q = setOwn(setOwn(setShared(p, 'title', { face: 'serif', weight: 'light' }), a!.id, { face: 'heavy' }), b!.id, { local: '맑은 고딕', face: 'hand' })
    expect(facesIn(q).sort()).toEqual(['heavy', 'serif', 'thin'])
    expect(localsIn(q)).toEqual(['맑은 고딕'])
  })
  it('굵기가 하나뿐인 글씨체에는 굵기를 고르게 하지 않는다', () => {
    expect(FACES.filter((face) => weightsFor({ face }, false).length > 0)).toEqual(['serif'])
    expect(weightsFor({}, false).map((w) => w.value)).toEqual(['light', 'base', 'bold'])
    expect(weightsFor({ face: 'heavy', local: '바탕' }, true)).toHaveLength(2)
  })
})
describe('나타나고 사라지는 모습', () => {
  const at = (motion: 'fade' | 'rise' | 'pop' | 'type' | undefined, t: number) => sceneAt(setShared(having(film(10), caption(1, 3, '가나다라마')), 'caption', { motion }), t).caption
  it('정하지 않으면 첫 장부터 마지막 장까지 그대로 보인다', () => {
    for (const t of [S, 2 * S, 4 * S - F]) expect(at(undefined, t)).toMatchObject({ show: 1, alpha: 1, grow: 1, typed: null })
    expect(at(undefined, 4 * S)).toBeNull()
  })
  it.each(['fade', 'rise', 'pop', 'type'] as const)('%s: 첫 장부터 조금은 보이고, 다 나타났다가 서서히 사라진다', (motion) => {
    const first = at(motion, S)!
    expect(first.alpha).toBeGreaterThan(0)
    expect(first.alpha).toBeLessThan(1)
    expect(at(motion, 3 * S)).toMatchObject({ show: 1, alpha: 1, grow: 1, typed: null })
    const last = at(motion, 4 * S - F)!
    expect(last.alpha).toBeGreaterThan(0)
    expect(last.alpha).toBeLessThan(0.6)
  })
  it('톡 튀어나오기는 제 크기를 조금 넘었다가 돌아온다', () => {
    const grows = Array.from({ length: 10 }, (_, i) => at('pop', S + i * F)!.grow)
    expect(grows[0]).toBeLessThan(1)
    expect(Math.max(...grows)).toBeGreaterThan(1.02)
    expect(Math.max(...grows)).toBeLessThan(1.2)
    expect(grows.at(-1)).toBeCloseTo(1, 2)
  })
  it('한 글자씩은 하나부터 차례로 나온다', () => {
    const typed = Array.from({ length: 20 }, (_, i) => at('type', S + i * F)!.typed)
    const seen = typed.filter((n) => n !== null)
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect(typed.at(-1)).toBeNull()
  })
  it('멈춰서 고르면 다 나타난 모습이다', () => {
    const p = setShared(having(film(10), caption(1, 3)), 'caption', { motion: 'pop', back: 'band' })
    expect(sceneAt(wholeOf(p, caps(p)[0]!.id, S), S).caption).toMatchObject({ alpha: 1, grow: 1, style: { back: 'band' } })
  })
  it('끈 줄의 자막은 모양이 있어도 보이지 않는다', () => {
    const p = setShared(having(film(10), caption(1, 3)), 'caption', { motion: 'pop' })
    expect(sceneAt(setTrack(p, 'caption', { off: true }), 2 * S).caption).toBeNull()
  })
})
describe('복사한 것의 효과와 모양만 붙이기', () => {
  const clip = (p: Project, id: string): Clip => p.tracks.flatMap((t) => t.clips).find((c) => c.id === id)!
  it('색과 효과만 옮기고 자리와 때는 그대로다. 걸 수 없는 효과는 빼고, 있던 것은 지운다', () => {
    let p = film(3, 3)
    const [a, b] = mainClips(p)
    p = setFx(setLook(p, a!.id, { light: 20 }), a!.id, { warm: 40, glow: 30 })
    p = setFx(p, b!.id, { sepia: 80 })
    const from = clip(p, a!.id)
    const next = dress(p, b!.id, from)
    expect(clip(next, b!.id)).toEqual({ ...b, look: { light: 20, contrast: 0, color: 0 }, fx: { warm: 40, glow: 30 } })
    const made = addMedia(next, 'over', { ...piece('s0', 0, S), at: 0 })
    const over = dress(made.project, made.ids[0]!, from)
    expect(clip(over, made.ids[0]!)).toMatchObject({ fx: { warm: 40 }, look: { light: 20 } })
    expect((clip(over, made.ids[0]!) as { fx: object }).fx).toEqual({ warm: 40 })
    // 아무것도 걸지 않은 것을 붙이면 칸이 남지 않는다
    expect(lowestOf(dress(dress(p, a!.id, b!), b!.id, a!))).toBe(1)
  })
  it('자막은 자막끼리, 제목은 제목끼리', () => {
    const p = three()
    const [a, b] = caps(p)
    const styled = setOwn(p, a!.id, { back: 'band' })
    const got = dress(styled, b!.id, caps(styled)[0]!)
    expect(caps(got)[1]).toEqual({ ...b, style: { back: 'band' } })
    expect(caps(dress(got, b!.id, a!))[1]).toEqual(b)
    const head = on(p, 'text')[0] as Title
    expect(dress(styled, head.id, caps(styled)[0]!)).toBe(styled)
    expect(dress(styled, mainClips(p)[0]!.id, caps(styled)[0]!)).toBe(styled)
  })
  it('소리 조각에는 효과를 걸지 않는다', () => {
    const p = setFx(film(3), mainClips(film(3))[0]!.id, { warm: 40 })
    const made = addMedia(p, 'sound', { ...piece('s0', 0, S), at: 0 })
    expect(dress(made.project, made.ids[0]!, mainClips(p)[0]!)).toBe(made.project)
  })
})
it('새로 넣는 자막은 모두의 모양을 따른다', () => {
  const p = addItem(setShared(three(), 'caption', { face: 'round' }), caption(8, 1)).project
  expect(looks(p)).toEqual([{ face: 'round' }, { face: 'round' }, { face: 'round' }])
})
