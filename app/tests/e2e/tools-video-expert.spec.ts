/**
 * 동영상 편집의 전문가 모드: 전환과 효과, 여러 줄.
 *
 * 가린 것이 새지 않는지는 이렇게 본다. secret-a와 secret-b는 가운데 왼쪽 네모 안(208, 136에서 128×64)만 다르고 나머지는 같다.
 * 그 네모를 가린 채 둘로 그린 장이 모두 같으면, 무엇을 걸어도 가린 것이 한 점도 나오지 않은 것이다. 효과를 걸 때는 그림(PNG)으로 견준다:
 * 영상은 압축이 네모 밖에도 한두 단계의 차이를 남기고, '선명하게'가 그것을 키운다
 */
import { expect, test } from '@playwright/test'
import type { NewClip } from '../../src/renderer/src/features/tools/video/project/edits'
import type { Clip, Fx, MediaClip, Project, TurnKind } from '../../src/renderer/src/features/tools/video/project/model'
import { app, lay, open, openClip, S, start, state, videoTests, win } from './video-rig'

videoTests()
const F = S / 30
const KINDS: readonly TurnKind[] = ['fade', 'black', 'push', 'zoom', 'wipe', 'circle', 'flip', 'soft', 'grid', 'fold', 'flash', 'ripple']
const FX: Fx = { warm: 60, gray: 20, sepia: 20, sharp: 100, glow: 100, edge: 60, split: 100, shake: 100 }
const BOX = { x: 180, y: 108, w: 184, h: 120 }
/** 연 세 영상: 가린 자리가 다른 a와 b, 가운데에 둘 다른 영상 */
let [A, B, C] = ['', '', '']
/** 같은 것의 그림 */
let [PA, PB] = ['', '']
const lay3 = async (): Promise<void> => {
  await openClip(lay('secret-a'), lay('secret-b'), lay('clip'), lay('secret-a', 'a.png', 'secret-a.png'), lay('secret-b', 'b.png', 'secret-b.png'))
  const { w, h, sources } = await state((x) => x.history!.now.project)
  expect([w, h, sources.map((s) => s.name)]).toEqual([640, 360, ['secret-a.mp4', 'secret-b.mp4', 'clip.mp4', 'a.png', 'b.png']])
  ;[A, B, C, PA, PB] = sources.map((s) => s.id) as [string, string, string, string, string]
}
interface Plan {
  /** 가운데에 둔 다른 영상의 앞뒤 이음매에 거는 전환 */
  turn: TurnKind
  fx?: Fx
  more?: Partial<MediaClip>
  marks: NewClip[]
  over?: Omit<MediaClip, 'id'>
  /** 영상 대신 그림으로 */
  exact?: boolean
}
const plan = async ({ turn, fx, more, marks, over, exact }: Plan): Promise<Project> => {
  const was = await state((x) => x.history!.now.project)
  const clip = (id: string, source: string, at: number, on: boolean): MediaClip =>
    ({ kind: 'media', id, source, at, from: 0, long: S, speed: 1, gain: 1, fadeIn: 0, fadeOut: 0, ...(fx && { fx }), ...more, ...(on && { enter: { kind: turn, long: S / 2 } }) })
  return {
    ...was, seq: 100,
    tracks: was.tracks.map((t) => {
      if (t.kind === 'main') return { ...t, clips: [clip('m1', exact ? PA : A, 0, false), clip('m2', C, S, true), clip('m3', exact ? PA : A, 2 * S, true)] }
      if (t.kind === 'mark') return { ...t, clips: marks.map((c, i) => ({ ...c, id: `k${i}` })) } as typeof t
      if (t.kind === 'over') return { ...t, clips: over ? [{ ...over, id: 'o1' }] : [] }
      return { ...t, clips: [] }
    })
  }
}
/** 이 시각들의 장을 둘로 그려, 다르게 나온 장의 번호를 준다. 그림으로 견줄 때는 한 점의 한 단계도 달라서는 안 된다 */
const leaks = (p: Project, from: number, to: number): Promise<number[]> => win.evaluate(async ([project, a, b, frame, pairs, near]) => {
  const { edit, screen } = window.videoRig
  const canvas = document.querySelector<HTMLCanvasElement>('[data-painter] canvas')!
  const g = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })!
  const shoot = async (q: Project, list: readonly number[], wait = 0): Promise<Map<number, Uint8ClampedArray>> => {
    edit('시험', () => q)
    await new Promise((r) => setTimeout(r, 60))
    const all = new Map<number, Uint8ClampedArray>()
    for (const n of list) {
      if (!(await screen.engine().ask('seek', n * frame))) throw new Error('다른 자리를 그렸습니다')
      if (wait) await new Promise((r) => setTimeout(r, wait))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      g.drawImage(canvas, 0, 0)
      all.set(n, g.getImageData(0, 0, canvas.width, canvas.height).data)
    }
    return all
  }
  const swap = (c: Clip): Clip => ('source' in c && c.source in pairs ? { ...c, source: pairs[c.source]! } : c)
  const other = { ...project, tracks: project.tracks.map((t) => ({ ...t, clips: t.clips.map(swap) })) as Project['tracks'] }
  const differ = async (list: readonly number[], wait?: number): Promise<number[]> => {
    const one = await shoot(project, list, wait)
    const two = await shoot(other, list, wait)
    return list.filter((n) => {
      const [x, y] = [one.get(n)!, two.get(n)!]
      for (let k = 0; k < x.length; k++) if (Math.abs(x[k]! - y[k]!) > near) return true
      return false
    })
  }
  const got = await differ(Array.from({ length: b - a }, (_, i) => a + i))
  // 그린 것이 화면에 걸리기 전에 떠 왔을 수 있다. 다르게 나온 장은 천천히 다시 본다. 새는 것이면 다시 봐도 다르다
  return got.length ? differ(got, 120) : got
}, [p, from, to, F, { [A]: B, [PA]: PB }, p.tracks.some((t) => t.clips.some((c) => 'source' in c && c.source === PA)) ? 0 : 6] as const)
const hide = (at: number, long: number, o: object = {}): NewClip => ({ kind: 'hide', at, long, ...BOX, ...o }) as NewClip
/** 가린 영상이 나오는 앞뒤 1초를 끝까지 가린다. 가운데 영상은 가리지 않는다 */
const BOTH = [hide(0, S), hide(2 * S, S)]
/** 앞의 이음매 바로 앞에서 끝까지 */
const [FROM, TO] = [26, 80]

for (const [name, args] of [['그래픽 카드', []], ['2D', ['--disable-gpu']]] as const) {
  test(`전환과 효과를 모두 걸어도 가린 것이 한 장도 새지 않는다 (${name})`, async () => {
    test.setTimeout(400_000)
    if (args.length) {
      await app.close()
      await open(args)
    }
    await start()
    await lay3()
    await win.evaluate(() => window.videoRig.screen.resize(640, 360))
    expect(await win.locator('[data-painter]').getAttribute('data-painter')).toBe(args.length ? '2d' : 'webgl2')
    // 가리지 않으면 이 방법으로 드러난다. 앞 장면이 멈춰 있는 전환의 앞쪽에서도
    const bare = await leaks(await plan({ turn: 'fade', marks: [] }), FROM, TO)
    for (let n = FROM; n < TO; n++) if (n <= 43 || n >= 61) expect(bare).toContain(n)
    // 한 장만 덜 가려도 그 장과, 그것이 멈춰 있는 전환 열다섯 장에서 드러난다
    expect(await leaks(await plan({ turn: 'fade', marks: [hide(0, S - F), hide(2 * S, S)] }), FROM, TO)).toEqual(Array.from({ length: 16 }, (_, i) => 29 + i))
    for (const turn of KINDS) {
      expect([turn, await leaks(await plan({ turn, marks: BOTH }), FROM, TO)]).toEqual([turn, []])
      expect([turn, '효과', await leaks(await plan({ turn, fx: FX, more: { rise: S / 3, fall: S / 3 }, marks: BOTH, exact: true }), FROM, TO)]).toEqual([turn, '효과', []])
    }
    // 확대한 채로 전환해도
    const zoom = { kind: 'zoom', at: S / 2, long: 2 * S, x: 160, y: 90, scale: 2 } as NewClip
    for (const turn of ['circle', 'soft', 'flip'] as const) {
      expect([turn, '확대', await leaks(await plan({ turn, fx: FX, marks: [...BOTH, zoom], exact: true }), FROM, TO)]).toEqual([turn, '확대', []])
    }
  })
}
/** 화면 아래로 걸치게 확대한 흐림이나 모자이크 */
const OVER = (kind: 'blur' | 'mosaic'): NewClip[] => [{ ...hide(0, S, { x: 100, y: 40, w: 200, h: 200 }), kind } as NewClip, { kind: 'zoom', at: 0, long: S, x: 160, y: 90, scale: 2 } as NewClip]

test('화면 밖으로 걸친 흐림과 모자이크의 끝에 원래 그림이 비치지 않는다', async () => {
  await start()
  await lay3()
  await win.evaluate(() => window.videoRig.screen.resize(640, 360))
  /** 화면의 맨 아랫줄에서, 가린 자리 안의 이웃한 두 점이 얼마나 다른지 */
  const steps = async (marks: NewClip[]): Promise<number[][]> => win.evaluate(async ([p, t]) => {
    const { edit, screen } = window.videoRig
    edit('시험', () => p)
    screen.seek(t)
    await new Promise((r) => setTimeout(r, 400))
    const shown = document.querySelector<HTMLCanvasElement>('[data-painter] canvas')!
    const plain = await createImageBitmap(new Blob([await screen.engine().ask('still', t, shown.width, 'image/png')]))
    const k = shown.width / 640
    return [shown, plain].map((c) => {
      const g = new OffscreenCanvas(c.width, c.height).getContext('2d')!
      g.drawImage(c, 0, 0)
      const row = g.getImageData(204 * k, c.height - 1, 392 * k, 1).data
      return Array.from({ length: row.length / 4 - 1 }, (_, i) => Math.max(...[0, 1, 2].map((j) => Math.abs(row[i * 4 + j]! - row[i * 4 + 4 + j]!))))
    })
  }, [await plan({ turn: 'fade', marks, exact: true }), 15 * F] as const)
  const sharp = (all: number[]): number => all.filter((d) => d > 8).length
  for (const bare of await steps([OVER('blur')[1]!])) expect(sharp(bare)).toBeGreaterThan(8)
  for (const [i, x] of (await steps(OVER('blur'))).entries()) expect([i, sharp(x)]).toEqual([i, 0])
  // 모자이크는 칸 여덟 개의 사이에서만 달라진다
  for (const [i, x] of (await steps(OVER('mosaic'))).entries()) expect([i, Math.max(7, sharp(x))]).toEqual([i, 7])
})

test('전환과 효과를 두 합성기가 같게 그린다. 물결만 2D에서 서서히로 그린다', async () => {
  test.setTimeout(200_000)
  await start()
  await lay3()
  /** 평균 차이와, 가장 다른 100분의 1을 뺀 최대 차이. 평균만 보면 거친 점이 드러나지 않는다 */
  const far = (p: Project, n: number): Promise<[number, number]> => win.evaluate(async ([q, t]) => {
    const { edit, screen } = window.videoRig
    edit('시험', () => q)
    screen.seek(t)
    await new Promise((r) => setTimeout(r, 250))
    // 화면에 걸린 것은 그래픽 카드로, 한 장으로 뽑는 것은 2D로 그린다
    const shown = document.querySelector<HTMLCanvasElement>('[data-painter] canvas')!
    const plain = await createImageBitmap(new Blob([await screen.engine().ask('still', t, shown.width, 'image/png')]))
    if (plain.height !== shown.height) throw new Error('크기가 다릅니다')
    const [a, b] = [shown, plain].map((c) => {
      const g = new OffscreenCanvas(c.width, c.height).getContext('2d')!
      g.drawImage(c, 0, 0)
      return g.getImageData(0, 0, c.width, c.height).data
    }) as [Uint8ClampedArray, Uint8ClampedArray]
    const count = new Uint32Array(256)
    for (let i = 0; i < a.length; i++) count[Math.abs(a[i]! - b[i]!)]!++
    let [sum, seen, top] = [0, 0, 0]
    for (const [d, c] of count.entries()) {
      sum += d * c
      if (seen < a.length * 0.99) top = d
      seen += c
    }
    return [sum / a.length, top]
  }, [p, n * F] as const)
  expect(await win.locator('[data-painter]').getAttribute('data-painter')).toBe('webgl2')
  const said: Record<string, [number, number]> = {}
  for (const turn of KINDS) for (const n of [33, 37, 41]) said[`${turn} ${n}`] = await far(await plan({ turn, marks: BOTH }), n)
  for (const [k, v] of Object.entries(FX)) said[k] = await far(await plan({ turn: 'fade', fx: { [k]: v }, marks: BOTH }), 20)
  said['cool'] = await far(await plan({ turn: 'fade', fx: { warm: -80 }, marks: [] }), 20)
  said['all'] = await far(await plan({ turn: 'fade', fx: FX, marks: BOTH }), 20)
  const over = { kind: 'media', source: C, at: 0, from: S, long: S, speed: 1, gain: 1, fadeIn: 0, fadeOut: 0, box: { x: 380, y: 200, w: 220, h: 124 }, fx: { round: 30, shadow: 80, warm: 40 } } as const
  said['over'] = await far(await plan({ turn: 'fade', marks: [hide(0, S, { x: 420, y: 230, w: 60, h: 40, top: true })], over }), 20)
  for (const kind of ['blur', 'mosaic'] as const) said[kind] = await far(await plan({ turn: 'fade', marks: OVER(kind) }), 15)
  // 넓게 흐리는 것과 모자이크 칸의 평균은 두 쪽의 셈이 조금 다르고, 격자는 칸의 테두리에서 한 점이 어긋난다. 나란히 놓고 같아 보이는 것을 확인한 값이다
  const most = (k: string): [number, number] => (k.startsWith('soft') ? [1, 8] : k === 'all' ? [2, 24] : k.startsWith('grid') ? [0.5, 18] : k === 'mosaic' ? [4, 60] : [0.7, 7])
  const off = Object.entries(said).filter(([k, [mean, top]]) => !k.startsWith('ripple') && (mean > most(k)[0] || top > most(k)[1]))
  expect(off).toEqual([])
})
