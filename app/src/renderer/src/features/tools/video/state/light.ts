/**
 * 미리 보기에만 쓰는 540p 파일. 그래픽 카드로 그리지 못하거나 재생이 밀릴 때만 만든다. 고치는 동안 뒤에서 하나씩 만들고, 틀거나 만지는 동안에는 쉰다.
 * 없어도 원본으로 볼 수 있으므로 만들지 못해도 알리지 않는다. 내보낼 때는 쓰지 않는다
 */
import type { Light } from '../../../../../../shared/tools/video'
import { api } from '../../../../lib/api'
import { unlocked } from '../../common/unlocked'
import { Engine } from '../engine/client'
import type { FileInfo } from '../engine/protocol'
import { type Source, usesOf } from '../project/model'
import { seconds } from '../project/time'
import { shown, useHead, useVideo } from './store'
import { tr } from '../../../../../../shared/i18n'

/** 짧은 쪽이 이보다 작은 영상은 줄여도 얻는 것이 적다 */
const LEAST = 700
/** 만진 뒤 이만큼 가만히 있으면 이어서 만든다 (ms) */
const CALM = 700
/** 만든 것의 끝이 이만큼까지는 달라도 된다 (초) */
const LOOSE = 0.05
const MADE = 'made'

let wanted = false
let running = false
let engine: Engine | null = null
/** 이번에 만들지 못한 것. 다시 해 보지 않는다 */
const failed = new Set<string>()
/** 프로젝트를 닫을 때마다 는다 */
let turn = 0
let touched: ReturnType<typeof setTimeout> | undefined
let resting = false

const set = (source: string, light: Light | null): void => {
  const lights = new Map(useVideo.getState().lights)
  if (light) lights.set(source, light)
  else lights.delete(source)
  useVideo.setState({ lights })
}
function needed(): Source | null {
  const p = shown()
  const { sources, lights } = useVideo.getState()
  return p?.sources.find((s) => s.kind === 'video' && Math.min(s.w, s.h) >= LEAST && sources.get(s.id)?.state === 'ok' && !lights.has(s.id) && !failed.has(s.id) && usesOf(p, s.id).length > 0) ?? null
}
/** 이제부터 작은 파일로 본다. 프로젝트를 닫을 때까지 그런다 */
export function wantLights(): void {
  wanted = true
  void tend()
}
async function tend(): Promise<void> {
  if (!wanted || running) return
  running = true
  const mine = turn
  try {
    for (let s = needed(); s && mine === turn; s = needed()) {
      const light = await unlocked(() => api.video.light(s!.id)).then((x) => x ?? make(s!, mine)).catch((e: unknown) => void console.warn('미리 보기 파일을 만들지 못했습니다', e))
      if (mine !== turn) break
      if (light) set(s.id, light)
      else failed.add(s.id)
    }
  } finally {
    running = false
    engine?.close()
    engine = null
    useVideo.setState({ lighting: null })
  }
  // 닫고 다른 것을 여는 사이에 온 부탁
  if (mine !== turn) void tend()
}
async function make(s: Source, mine: number): Promise<Light | null> {
  const id = await unlocked(() => api.video.makeLight(s.id))
  if (id === null) return null
  const given = useVideo.getState().sources.get(s.id)
  try {
    if (!given || mine !== turn) throw new Error(tr('그만두었습니다.'))
    engine ??= new Engine({ read: (source, from, to) => (source === MADE ? api.video.check(id, from, to) : api.video.read(source, from, to)), write: (at, bytes) => api.video.write(id, at, bytes) }, (m) => {
      if (m.type === 'progress' && mine === turn) useVideo.setState({ lighting: Math.min(1, m.done / m.all) })
    })
    const info: FileInfo = { kind: 'video', bytes: given.bytes }
    engine.tell({ type: 'files', files: { [s.id]: info } })
    resting = false
    pace()
    const { bytes, last } = await engine.ask('lighten', s.id)
    // 원본과 길이가 다르면 자른 자리가 어긋나 보인다
    const seen = await engine.ask('probe', MADE, { kind: 'video', bytes })
    if (Math.abs(seconds(seen.long) - last) > LOOSE) throw new Error(tr('원본과 길이가 다릅니다.'))
    await api.video.keep(id, bytes)
  } catch (e) {
    await api.video.stop(id).catch(() => {})
    throw e
  } finally {
    // 파일마다 쓰는 번호가 달라 다시 띄운다. 원본을 풀던 메모리도 함께 놓는다
    engine?.close()
    engine = null
  }
  return unlocked(() => api.video.light(s.id))
}
/** 틀거나 만지거나 내보내는 동안에는 쉰다 */
function pace(): void {
  const { playing, making } = useVideo.getState()
  const rest = playing || making?.step === 'going' || touched !== undefined
  if (rest === resting) return
  resting = rest
  engine?.tell({ type: 'hold', on: rest })
}
function touch(): void {
  if (!engine) return
  clearTimeout(touched)
  touched = setTimeout(() => {
    touched = undefined
    pace()
  }, CALM)
  pace()
}
/** 풀리지 않는다. 버리고 원본으로 본다 */
export function dim(source: string): void {
  failed.add(source)
  set(source, null)
  void api.video.tossLight(source).catch(() => {})
}
export function closeLights(): void {
  turn++
  wanted = false
  failed.clear()
  engine?.close()
}
useVideo.subscribe((x, before) => {
  if (x.playing !== before.playing || x.making?.step !== before.making?.step) pace()
  if (x.history === before.history && x.draft === before.draft && x.sources === before.sources) return
  touch()
  if (x.history) void tend()
})
useHead.subscribe(touch)
