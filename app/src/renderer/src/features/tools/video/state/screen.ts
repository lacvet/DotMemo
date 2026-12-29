/** 미리 보기와 재생. 프로젝트가 바뀌면 작업자에 알리고, 멈춰 있으면 그 장면을 다시 그린다 */
import { api } from '../../../../lib/api'
import { motion } from '../../../../lib/motion'
import { toastError } from '../../../../lib/toast'
import { Engine } from '../engine/client'
import { Player } from '../engine/player'
import type { FileInfo, FromWorker } from '../engine/protocol'
import { voicesOf } from '../engine/sounds'
import { longOf } from '../project/model'
import { FRAME, grid, gridDown } from '../project/time'
import { closeLights, dim, wantLights } from './light'
import { headAt, type Shown, shown, shownOf, useHead, useVideo } from './store'

/** 이만큼 빠지면 한 단계 줄여 본다 */
const BEHIND = 0.05
let view: Engine | null = null
export const port = { read: api.video.read }
export const filesOf = (all: Iterable<Pick<Shown, 'source' | 'kind' | 'bytes'>>): Record<string, FileInfo> =>
  Object.fromEntries([...all].map((g) => [g.source, { kind: g.kind, bytes: g.bytes }]))
/** 미리 보기와 시간 줄에서 쓸 파일. 내보낼 때는 filesOf로 원본만 준다 */
export function viewsOf(): Record<string, FileInfo> {
  const { sources, lights } = useVideo.getState()
  const files = filesOf(sources.values())
  for (const [id, light] of lights) if (files[id]) files[id].light = light
  return files
}
/** 미리 보기 작업자. 처음 부를 때 띄우고, 프로젝트를 닫으면 함께 닫는다 */
export const engine = (): Engine => (view ??= new Engine(port, told))
export const player = new Player(engine)

function told(m: Extract<FromWorker, { type: string }>): void {
  if (m.type === 'sound') player.heard(m)
  else if (m.type === 'behind') {
    const { ease, playing } = useVideo.getState()
    if (!playing || m.missed < BEHIND || ease === 2) return
    const next = ease === 0 ? 1 : 2
    useVideo.setState({ ease: next })
    engine().tell({ type: 'ease', ease: next })
    wantLights()
  } else if (m.type === 'lost') {
    // 한 번은 그래픽 카드로 다시 그려 보고, 또 잃으면 2D로 그린다
    const { n } = useVideo.getState().screen
    useVideo.setState({ screen: { n: n + 1, gpu: n < 1, painter: null } })
  } else if (m.type === 'dim') {
    dim(m.source)
    const t = player.now()
    if (t !== null) void play(t)
  } else if (m.type === 'fault') {
    pause()
    useVideo.setState({ fault: m.message })
  }
}
/** 지금 걸린 캔버스. 첫 장면을 그리면 나타난다 */
let canvas: HTMLCanvasElement | null = null
/** 재생 자리 대신 잠깐 보일 때. 조각의 끝을 끄는 동안 그 끝의 장면을 보인다 */
let peeked: number | null = null
export function peek(t: number | null): void {
  if (peeked === t) return
  peeked = t
  look()
}
/** 멈춘 장면을 그린다. 잇달아 부르면 작업자가 마지막 것만 그린다 */
export function look(): void {
  const { playing, history } = useVideo.getState()
  const p = shown()
  if (playing || !history || !p || !view) return
  const t = Math.max(0, Math.min(peeked ?? headAt(), longOf(p) - FRAME))
  engine().ask('seek', gridDown(t), useVideo.getState().sel).then((drawn) => {
    if (!drawn) return
    canvas?.setAttribute('data-drawn', '')
    player.warm()
    if (useVideo.getState().fault !== null) useVideo.setState({ fault: null })
  }, (e: unknown) => {
    if (view && useVideo.getState().history) useVideo.setState({ fault: e instanceof Error ? e.message : String(e) })
  })
}
/** 상자에 캔버스를 놓고 작업자에 맡긴다. 맡긴 캔버스는 다시 쓸 수 없어 부를 때마다 새로 만든다 */
export function hang(box: HTMLElement, w: number, h: number): () => void {
  const c = document.createElement('canvas')
  box.prepend(c)
  canvas = c
  const e = engine()
  const { screen } = useVideo.getState()
  e.tell({ type: 'files', files: viewsOf() })
  e.tell({ type: 'size', w, h })
  const p = shown()
  if (p) e.tell({ type: 'project', project: p })
  const { fontFamily } = getComputedStyle(document.body)
  e.ask('screen', c.transferControlToOffscreen(), fontFamily, screen.gpu).then((name) => {
    box.dataset['painter'] = name
    useVideo.setState((x) => ({ screen: { ...x.screen, painter: name } }))
    if (name === '2d') wantLights()
    look()
  }, () => {})
  return () => c.remove()
}
export function resize(w: number, h: number): void {
  if (view && w > 0 && h > 0) view.tell({ type: 'size', w, h })
}
export function knownFiles(): void {
  view?.tell({ type: 'files', files: viewsOf() })
}

// ── 재생 ──
let turn = 0
/** 여기까지만 튼다. null이면 끝까지 */
let until: number | null = null
/** 화면이 가려져 있으면 rAF가 멈춘다. 그동안은 소리만 난다 */
function follow(mine: number): void {
  if (mine !== turn || !useVideo.getState().playing) return
  const now = player.now()
  const p = shown()
  if (now === null || !p) return
  const last = until ?? longOf(p)
  if (now >= last) {
    stop(last)
    return
  }
  const t = gridDown(now)
  if (t !== headAt()) useHead.setState({ t })
  requestAnimationFrame(() => follow(mine))
}
function stop(t: number): void {
  turn++
  player.halt()
  useVideo.setState({ playing: false })
  useHead.setState({ t })
  look()
}
export async function play(from?: number): Promise<void> {
  const p = shown()
  if (!p) return
  const last = longOf(p)
  if (!last) return
  const want = from ?? headAt()
  const t = want >= last - FRAME ? 0 : gridDown(want)
  const mine = ++turn
  until = null
  peeked = null
  useHead.setState({ t })
  useVideo.setState({ playing: true, band: null, fault: null })
  engine().tell({ type: 'calm', on: motion() !== 'normal' })
  try {
    if (await player.play(t)) follow(mine)
  } catch (e) {
    if (mine !== turn) return
    stop(t)
    toastError(e)
  }
}
/** 이 부분만 틀어 본다. 전환을 넣은 뒤의 모습을 바로 보인다 */
export async function rehearse(from: number, to: number): Promise<void> {
  const p = shown()
  if (!p) return
  const started = play(Math.max(0, from))
  until = Math.min(grid(to), longOf(p))
  await started
}
export function pause(): void {
  if (!useVideo.getState().playing) return
  stop(grid(player.now() ?? headAt()))
}
export const toggle = (): void => void (useVideo.getState().playing ? pause() : play())
/** 재생 자리를 옮긴다. 틀고 있었으면 거기서 이어 튼다 */
export function seek(t: number): void {
  const p = shown()
  if (!p) return
  const to = Math.max(0, Math.min(grid(t), longOf(p)))
  if (useVideo.getState().playing) {
    void play(to >= longOf(p) ? longOf(p) - FRAME * 2 : to)
    return
  }
  if (to === headAt() && peeked === null) return
  peeked = null
  useHead.setState({ t: to })
  look()
}
export const step = (by: number): void => {
  pause()
  seek(headAt() + by)
}
/** 작업자를 닫아 메모리와 그래픽 카드를 놓는다 */
export function closeScreen(): void {
  turn++
  player.halt()
  closeLights()
  view?.close()
  view = null
  canvas = null
  peeked = null
}
useVideo.subscribe((x, before) => {
  if (x.lights !== before.lights) {
    knownFiles()
    // 가벼워졌으니 다시 온전하게 튼다. 그래도 밀리면 또 줄인다
    if (x.ease && x.lights.size > before.lights.size) {
      useVideo.setState({ ease: 0 })
      view?.tell({ type: 'ease', ease: 0 })
    }
  }
  const [p, was] = [shownOf(x), shownOf(before)]
  if (!p || !view || (p === was && x.sel === before.sel)) return
  if (p !== was) view.tell({ type: 'project', project: p })
  // 소리는 앞서 섞어 둔다. 크기를 바꾸거나 줄을 껐으면 듣던 자리에서 다시 섞는다
  if (x.playing && was && x.history !== before.history && JSON.stringify(voicesOf(p)) !== JSON.stringify(voicesOf(was))) {
    const t = player.now()
    if (t !== null) void play(t)
    return
  }
  look()
})
