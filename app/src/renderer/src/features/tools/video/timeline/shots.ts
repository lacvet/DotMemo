/** 시간 줄의 장면 띠와 파형. 따로 띄운 작업자가 뽑고, 여기에 모아 둔다. 확대하거나 잘라도 다시 뽑지 않는다 */
import type { Bytes } from '../../../../../../shared/tools/video'
import { Engine } from '../engine/client'
import type { MediaClip, Source } from '../project/model'
import { SECOND, seconds } from '../project/time'
import { port, viewsOf } from '../state/screen'
import { useVideo } from '../state/store'

/** 뽑는 그림의 높이(점). 화면의 배율이 달라도 이 크기에서 줄이거나 키운다 */
export const TALL = 108
/** 한 번에 부탁하는 장 수. 앞에서부터 차례로 나타난다 */
const BATCH = 8
/** 이만큼 모으면 오래된 것부터 버린다 */
const KEEP = 90
/** 다 뽑고 이만큼 쉬면 작업자를 닫아 메모리를 놓는다 (ms). 다시 부르면 0.1초 안에 뜬다 */
const REST = 4000
interface Strip {
  image: ImageBitmap
  w: number
}
interface Shot {
  strip: Strip
  n: number
}
let looks: Engine | null = null
/** 하고 있는 일의 수 */
let doing = 0
let resting: ReturnType<typeof setTimeout> | undefined
const shots = new Map<string, Map<number, Shot>>()
let strips: { source: string; strip: Strip; times: number[] }[] = []
const asked = new Set<string>()
const waves = new Map<string, Promise<Bytes>>()
const heard = new Map<string, Bytes>()
const listeners = new Set<() => void>()
const told = (): void => { for (const f of listeners) f() }
/** 새 그림이 오면 부른다 */
export const onFilm = (f: () => void): (() => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
function using<T>(ask: (e: Engine) => Promise<T>): Promise<T> {
  clearTimeout(resting)
  doing++
  looks ??= new Engine(port)
  looks.tell({ type: 'files', files: viewsOf() })
  return ask(looks).finally(() => {
    if (--doing === 0) resting = setTimeout(rest, REST)
  })
}
function rest(): void {
  clearTimeout(resting)
  looks?.close()
  looks = null
}
/** 이 배율에서 쓸 간격(초). 두 배씩 커져서 확대를 바꿔도 앞서 뽑은 것을 다시 쓴다 */
export function stepFor(tile: number): number {
  let step = 0.25
  while (step * 2 <= tile) step *= 2
  return step
}
/** 그 시각에 가장 가까운, 이미 뽑아 둔 그림 */
export function shotNear(source: string, at: number): Shot | null {
  const all = shots.get(source)
  if (!all) return null
  const same = all.get(at)
  if (same) return same
  let best: Shot | null = null
  let far = Number.POSITIVE_INFINITY
  for (const [t, s] of all) if (Math.abs(t - at) < far) [best, far] = [s, Math.abs(t - at)]
  return best
}
/** 없는 것만 뽑는다 */
export function wantShots(s: Source, times: readonly number[]): void {
  if (useVideo.getState().sources.get(s.id)?.state === 'lost') return
  const have = shots.get(s.id)
  const need = [...new Set(times)].filter((t) => !have?.has(t) && !asked.has(`${s.id}@${t}`))
  const w = Math.max(16, Math.round((TALL * (s.w || 16)) / (s.h || 9)))
  for (let i = 0; i < need.length; i += BATCH) {
    const some = need.slice(i, i + BATCH)
    for (const t of some) asked.add(`${s.id}@${t}`)
    void using((e) => e.ask('film', s.id, some, w, TALL)).then((image) => {
      const strip = { image, w }
      const mine = shots.get(s.id) ?? new Map<number, Shot>()
      shots.set(s.id, mine)
      for (const [n, t] of some.entries()) mine.set(t, { strip, n })
      strips.push({ source: s.id, strip, times: some })
      while (strips.length > KEEP) forget(strips.shift()!)
      told()
    }, () => {}).finally(() => { for (const t of some) asked.delete(`${s.id}@${t}`) })
  }
}
function forget({ source, strip, times }: (typeof strips)[number]): void {
  const mine = shots.get(source)
  for (const t of times) if (mine?.get(t)?.strip === strip) mine.delete(t)
  strip.image.close()
}
/** 1초에 50개인 소리의 크기. 아직이면 null이고, 다 되면 onFilm으로 알린다 */
export function waveFor(s: Source): Bytes | null {
  const got = heard.get(s.id)
  if (got) return got
  if (s.sound && !waves.has(s.id) && useVideo.getState().sources.get(s.id)?.state !== 'lost') {
    const job = using((e) => e.ask('wave', s.id))
    waves.set(s.id, job)
    job.then((w) => {
      heard.set(s.id, w)
      told()
    }, () => {})
  }
  return null
}
/** 조각의 처음에서 x초 뒤에 보일 원본의 시각(초) */
export const sourceAt = (c: MediaClip, x: number): number => seconds(c.from) + x * c.speed
export const longest = (s: Source): number => (s.kind === 'image' ? 0 : s.long / SECOND)
/** 다시 이은 원본은 새로 뽑는다 */
export function forgetSource(id: string): void {
  strips = strips.filter((x) => {
    if (x.source === id) forget(x)
    return x.source !== id
  })
  waves.delete(id)
  heard.delete(id)
  told()
}
export function forgetFilm(): void {
  rest()
  for (const x of strips) x.strip.image.close()
  strips = []
  shots.clear()
  asked.clear()
  waves.clear()
  heard.clear()
}
