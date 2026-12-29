/** 엔진의 계산: 어느 시각에 무엇이 보이고 들리는지. 그림을 그리는 쪽은 화면 시험에서 본다 */
import { describe, expect, it } from 'vitest'
import type { SoundBlock } from '../../../../src/renderer/src/features/tools/common/media/reader'
import { sizeOf } from '../../../../src/renderer/src/features/tools/video/engine/size'
import { finishOf, shadeOf } from '../../../../src/renderer/src/features/tools/video/engine/draw/shade'
import { Duck, Mixer, RATE, sampleOf } from '../../../../src/renderer/src/features/tools/video/engine/mix'
import { back, fit, sceneAt, soonOf, takesOf, through, viewAt, wholeOf } from '../../../../src/renderer/src/features/tools/video/engine/scene'
import { voicesOf } from '../../../../src/renderer/src/features/tools/video/engine/sounds'
import { addItem, addMedia, change, cutOut, setEnter, setTrack, speedUp, split } from '../../../../src/renderer/src/features/tools/video/project/edits'
import { mainClips, type Project } from '../../../../src/renderer/src/features/tools/video/project/model'
import { typedOf } from '../../../../src/renderer/src/features/tools/video/engine/draw/art'
import { caption, cover, F, film, having, on, piece, S, title, video } from './kit'

describe('장면', () => {
  it('들어낸 자리에서는 바로 다음 장면이 보인다', () => {
    const p = cutOut(film(10), 2 * S, 5 * S)
    expect(sceneAt(p, 2 * S - F).stage.take!.at).toBe(2 * S - F)
    expect(sceneAt(p, 2 * S).stage.take!.at).toBe(5 * S)
    expect(sceneAt(p, 7 * S).stage.take).toBeNull()
  })
  it('가리기는 첫 장부터 마지막 장까지 다 가리고, 단색이 먼저다', () => {
    const p = having(film(10), { ...cover(2, 3), kind: 'blur' } as ReturnType<typeof cover>, cover(2, 3))
    const at = (t: number) => sceneAt(p, t).stage.covers.map((c) => [c.clip.kind, c.alpha])
    expect(at(2 * S - F)).toEqual([])
    expect(at(2 * S)).toEqual([['hide', 1], ['blur', 1]])
    expect(at(5 * S - F)).toEqual([['hide', 1], ['blur', 1]])
    expect(at(5 * S)).toEqual([])
  })
  it('전환하는 동안 앞 장면은 가려진 채 멈춰 있고, 잘라 낸 장면은 나오지 않는다', () => {
    // 앞 조각의 끝을 가리고, 그 뒤를 잘라 냈다
    const cut = cutOut(having(film(10), cover(3, 1)), 4 * S, 6 * S)
    const p = setEnter(cut, mainClips(cut)[1]!.id, { kind: 'fade', long: S })
    for (let t = 4 * S; t < 5 * S; t += F) {
      const s = sceneAt(p, t)
      expect(s.before!.take!.at).toBe(4 * S - F)
      expect(s.before!.covers).toHaveLength(1)
      expect(s.stage.covers).toHaveLength(0)
      expect(s.turn!.k).toBeCloseTo((t - 4 * S) / S)
    }
    expect(sceneAt(p, 5 * S)).toMatchObject({ before: null, turn: null })
    expect(takesOf(sceneAt(p, 4 * S))).toHaveLength(2)
  })
  it('확대는 서서히 들어가고 화면 밖을 비추지 않는다', () => {
    const p = addItem(film(10), { kind: 'zoom', at: 2 * S, long: 4 * S, x: 0, y: 0, scale: 2 }).project
    expect(viewAt(p, 2 * S - F).scale).toBe(1)
    expect(viewAt(p, 4 * S)).toEqual({ x: p.w / 4, y: p.h / 4, scale: 2 })
    const v = viewAt(p, 2.3 * S)
    expect(v.scale).toBeGreaterThan(1)
    expect(v.scale).toBeLessThan(2)
    const r = through(p, viewAt(p, 4 * S), { x: 100, y: 50, w: 10, h: 20 })
    expect(r).toEqual({ x: 200, y: 100, w: 20, h: 40 })
    expect(back(p, viewAt(p, 4 * S), r.x, r.y)).toEqual({ x: 100, y: 50 })
  })
  it('멈춰서 고르면 다 나타난 모습이고, 자리와 때는 그대로다', () => {
    const made = addItem(having(film(10), title(5, 2)), { kind: 'zoom', at: 2 * S, long: 4 * S, x: 0, y: 0, scale: 2 })
    const p = made.project
    const [zoom] = made.ids
    expect(viewAt(p, 2 * S).scale).toBe(1)
    expect(viewAt(wholeOf(p, zoom!, 2 * S), 2 * S).scale).toBe(2)
    const words = p.tracks.find((x) => x.kind === 'text')!.clips[0]!
    expect(sceneAt(p, 5 * S).words[0]!.show).toBeLessThan(0.3)
    expect(sceneAt(wholeOf(p, words.id, 5 * S), 5 * S).words[0]).toMatchObject({ show: 1, alpha: 1 })
    // 그 시각에 없는 것을 골랐으면 아무것도 바뀌지 않는다
    expect(wholeOf(p, words.id, 5 * S - F)).toBe(p)
    expect(wholeOf(p, null, 5 * S)).toBe(p)
  })
  it('끈 줄은 보이지 않는다', () => {
    const p = having(film(10), title(1, 2), caption(1, 2))
    expect(sceneAt(p, 1.5 * S)).toMatchObject({ caption: { clip: { text: '자막' }, alpha: 1, grow: 1, typed: null }, words: [{ clip: { text: '제목' } }] })
    expect(sceneAt(setTrack(p, 'caption', { off: true }), 1.5 * S).caption).toBeNull()
    expect(sceneAt(setTrack(p, 'main', { off: true }), 1.5 * S).stage.take).toBeNull()
  })
  it('서서히 나타나는 영상은 검은 데서 밝아지고, 정하지 않은 쪽은 그대로다', () => {
    const p = film(4)
    const dark = (q: Project, t: number): number => sceneAt(q, t).stage.dark
    const q = change(p, mainClips(p)[0]!.id, { rise: S })
    expect([0, 2 * S, 4 * S - F].map((t) => dark(p, t))).toEqual([0, 0, 0])
    expect(dark(q, 0)).toBeGreaterThan(0.98)
    expect(dark(q, 0.5 * S)).toBeCloseTo(0.5, 1)
    expect([dark(q, S), dark(q, 4 * S - F)]).toEqual([0, 0])
  })
  it('얹은 것은 정한 길이만큼 걸려 나타나고, 얹은 것까지 가리는 것은 주 영상도 함께 가린다', () => {
    const over = addMedia(film(6), 'over', { ...piece('s0', 0, 4 * S), at: S }).project
    const id = over.tracks.find((t) => t.kind === 'over')!.clips[0]!.id
    expect(sceneAt(over, 1.5 * S).overs[0]!.alpha).toBe(1)
    expect(sceneAt(change(over, id, { rise: 2 * S }), 1.5 * S).overs[0]!.alpha).toBeLessThan(0.3)
    const p = having(over, cover(1, 2), { ...cover(1, 2), top: true } as ReturnType<typeof cover>)
    const s = sceneAt(p, 2 * S)
    expect(s.stage.covers).toHaveLength(2)
    expect(s.tops.map((x) => x.clip.id)).toEqual([on(p, 'mark')[1]!.id])
  })
  it('글은 한 글자씩 나오고, 짧은 조각에서도 앞쪽에서 다 나온다', () => {
    const say = (long: number, text: string): Project => having(film(10), { ...title(1, long, text), motion: 'type' } as ReturnType<typeof title>)
    const typed = (p: Project, t: number): number | null => sceneAt(p, t).words[0]!.typed
    const p = say(4, '비품 신청하는 법')
    expect(typed(p, S)).toBe(0)
    expect(typed(p, 1.3 * S)).toBeGreaterThan(2)
    expect(typed(p, 2 * S)).toBeNull()
    expect(typed(say(1, '가'.repeat(200)), S + 0.65 * S)).toBeNull()
    expect(typedOf(['가나다', '라마'], 4)).toEqual(['가나다', '라'])
    expect(typedOf(['가나다', '라마'], null)).toEqual(['가나다', '라마'])
    // 고른 글은 다 나온 모습으로 보인다
    const id = on(p, 'text')[0]!.id
    expect(sceneAt(wholeOf(p, id, S), S).words[0]).toMatchObject({ show: 1, typed: null })
  })
  it('효과가 없으면 거는 것이 없고, 흔들려도 가장자리가 비지 않는다', () => {
    const size = { w: 1920, h: 1080 }
    expect(shadeOf({})).toBeNull()
    expect(shadeOf({ fx: { shake: 10 } })).toBeNull()
    expect(shadeOf({ fx: { warm: 100 } })!.warm[0]).toBe(1)
    expect(shadeOf({ fx: { warm: -100 } })!.warm[2]).toBe(1)
    expect(finishOf({ fx: { warm: 10 } }, 0, size)).toBeNull()
    for (let t = 0; t < 20 * S; t += F) {
      const f = finishOf({ fx: { shake: 100, split: 100 } }, t, size)!
      expect(Math.abs(f.x) + f.split).toBeLessThanOrEqual((1920 * (f.zoom - 1)) / 2)
      expect(Math.abs(f.y)).toBeLessThanOrEqual((1080 * (f.zoom - 1)) / 2)
    }
  })
  it('곧 나올 조각을 미리 안다', () => {
    const p = film(2, 3)
    expect(soonOf(p, 0, S)).toHaveLength(0)
    expect(soonOf(p, 1.5 * S, S).map((c) => c.source)).toEqual(['s1'])
  })
  it('비율을 지켜 담고, 크기는 짝수로 줄인다', () => {
    expect(fit(100, 100, { x: 0, y: 0, w: 200, h: 100 })).toEqual({ x: 50, y: 0, w: 100, h: 100 })
    expect(sizeOf({ w: 1920, h: 1080 }, 720)).toEqual({ w: 1280, h: 720 })
    expect(sizeOf({ w: 1280, h: 720 }, 1080)).toEqual({ w: 1280, h: 720 })
    expect(sizeOf({ w: 1366, h: 768 }, 540)).toEqual({ w: 960, h: 540 })
  })
})

/** 표본의 값이 곧 원본의 초인 소리. block씩 나누어 준다 */
const ramp = (rate = RATE, block = 1024, hole?: [number, number]) => async function* (_s: string, from: number, to: number): AsyncGenerator<SoundBlock, void> {
  for (let n = Math.floor((from * rate) / block) * block; n < to * rate; n += block) {
    if (hole && n / rate >= hole[0] && n / rate < hole[1]) continue
    yield { time: n / rate, rate, channels: [Float32Array.from({ length: block }, (_, i) => (n + i) / rate / 100)] }
  }
}
async function heard(p: Project, from: number, to: number, hear = ramp(), step = 7000): Promise<Float32Array> {
  const m = new Mixer(voicesOf(p), hear, from)
  const out: number[] = []
  while (m.at < sampleOf(to)) out.push(...(await m.next(Math.min(step, sampleOf(to) - m.at))).left)
  m.stop()
  return Float32Array.from(out)
}
/** 그 시각(초)에 들리는 원본의 초 */
const second = (a: Float32Array, t: number): number => a[Math.round(t * RATE)]! * 100

describe('소리', () => {
  it('자른 자리에서 원본의 소리도 함께 건너뛴다', async () => {
    const p = cutOut(film(10), 2 * S, 5 * S)
    const a = await heard(p, 0, 7 * S)
    expect(a).toHaveLength(7 * RATE)
    expect(second(a, 1.5)).toBeCloseTo(1.5, 3)
    expect(second(a, 2.5)).toBeCloseTo(5.5, 3)
    expect(second(a, 6.5)).toBeCloseTo(9.5, 3)
  })
  it('가운데서 틀어도, 잘게 섞어도 같은 소리다', async () => {
    const p = cutOut(film(10), 2 * S, 5 * S)
    const whole = await heard(p, 0, 7 * S)
    const part = await heard(p, 3.1 * S, 5 * S, ramp(), 333)
    for (const k of [0, 1, 5000, 90_000]) expect(part[k]).toBeCloseTo(whole[sampleOf(3.1 * S) + k]!, 5)
  })
  it('표본 수가 다른 소리도 밀리지 않는다', async () => {
    const a = await heard(film(10), 0, 10 * S, ramp(44_100))
    for (const t of [0.5, 3, 9.5]) expect(second(a, t)).toBeCloseTo(t, 3)
    const b = await heard(film(10), 0, 10 * S, ramp(16_000, 512), 4801)
    expect(second(b, 9.5)).toBeCloseTo(9.5, 3)
  })
  it('원본의 소리가 끊긴 곳은 조용하고 뒤가 당겨지지 않는다', async () => {
    const a = await heard(film(10), 0, 10 * S, ramp(RATE, 1000, [3, 4]))
    expect(second(a, 3.5)).toBe(0)
    expect(second(a, 6)).toBeCloseTo(6, 3)
  })
  it('나누기만 한 곳은 이어지고, 자른 곳은 짧게 줄인다', async () => {
    const one = await heard(split(film(10), 4 * S, null), 0, 6 * S)
    expect(second(one, 4)).toBeCloseTo(4, 3)
    const two = await heard(cutOut(film(10), 4 * S, 6 * S), 0, 6 * S)
    expect(two[4 * RATE]).toBeCloseTo(0, 3)
    expect(second(two, 4.01)).toBeCloseTo(6.01, 2)
  })
  it('빠르기를 바꾼 조각과 끈 줄은 소리를 내지 않는다', async () => {
    const p = film(4, 4)
    expect(voicesOf(speedUp(p, mainClips(p)[0]!.id, 2))).toHaveLength(1)
    expect(voicesOf(setTrack(p, 'main', { off: true }))).toHaveLength(0)
    expect(voicesOf({ ...p, sources: [video('s0', 4 * S, { sound: false }), video('s1', 4 * S)] })).toHaveLength(1)
  })
  it('배경음은 영상의 끝에서 그치고, 크기와 앞뒤를 따른다', async () => {
    const p: Project = { ...film(4), sources: [video('s0', 4 * S, { sound: false }), video('m', 60 * S)] }
    const music = { ...piece('m', 0, 30 * S), id: 'x', at: 0, gain: 0.5, fadeIn: S, fadeOut: 0 }
    const q = { ...p, tracks: p.tracks.map((t) => (t.id === 'music' ? { ...t, clips: [music] } : t)) }
    expect(voicesOf(q)).toMatchObject([{ long: 4 * S }])
    const a = await heard(q, 0, 4 * S)
    expect(second(a, 0.5)).toBeCloseTo(0.5 * 0.5 * 0.5, 3)
    expect(second(a, 2)).toBeCloseTo(1, 3)
  })
  it('말소리가 나는 동안만 배경음을 줄인다', async () => {
    // 말은 1초에서 2초까지, 배경음은 늘 같은 크기로 난다
    const hear = async function* (s: string, from: number, to: number): AsyncGenerator<SoundBlock, void> {
      for (let n = Math.floor(from * 100); n < to * 100; n++) {
        yield { time: n / 100, rate: RATE, channels: [new Float32Array(RATE / 100).fill(s === 'm' ? 0.2 : n >= 100 && n < 200 ? 0.3 : 0)] }
      }
    }
    const p: Project = { ...film(6), sources: [video('s0', 6 * S), video('m', 60 * S)] }
    const music = { ...piece('m', 0, 30 * S), id: 'x', at: 0 }
    const q: Project = { ...p, tracks: p.tracks.map((t) => (t.id === 'music' ? { ...t, duck: true, clips: [music] } : t)) }
    const at = (a: Float32Array, t: number): number => a[Math.round(t * RATE)]!
    const a = await heard(q, 0, 6 * S, hear)
    expect(at(a, 0.8)).toBeCloseTo(0.2, 3)
    expect(at(a, 1.8)).toBeCloseTo(0.35, 2)
    expect(at(a, 2.3)).toBeLessThan(0.07)
    expect(at(a, 5.5)).toBeCloseTo(0.2, 2)
    // 잘게 섞어도 같다
    const b = await heard(q, 0, 6 * S, hear, 777)
    for (const t of [1.02, 1.5, 2.9]) expect(at(b, t)).toBeCloseTo(at(a, t), 5)
    const d = new Duck()
    expect(d.next(0)).toBe(1)
  })
  it('여럿이 겹쳐 커져도 1을 넘지 않는다', async () => {
    const loud = async function* (): AsyncGenerator<SoundBlock, void> { yield { time: 0, rate: RATE, channels: [new Float32Array(RATE).fill(0.9)] } }
    const p = film(1)
    const id = mainClips(p)[0]!.id
    const a = await heard(change(p, id, { gain: 2 }), 0.2 * S, 0.5 * S, loud)
    expect(Math.max(...a)).toBeLessThan(1)
    expect(Math.max(...a)).toBeGreaterThan(0.9)
  })
})
