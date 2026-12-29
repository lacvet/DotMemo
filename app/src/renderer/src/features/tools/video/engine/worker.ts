/** 작업자. 영상을 풀고, 그리고, 섞고, 만드는 일이 모두 여기서 돈다. 화면은 멈추지 않는다 */
import '../../../../../../shared/i18n/worker-texts'
import type { Bytes } from '../../common/media/port'
import { canMakeSound } from '../../common/media/writer'
import { emptyProject, type Project } from '../project/model'
import { facesIn } from '../project/styles'
import { loadFonts } from '../../common/fonts'
import { ArtBox } from './draw/art'
import { canvasPainter } from './draw/canvas'
import { drawScene, type Painter } from './draw/painter'
import { webglPainter } from './draw/webgl'
import { exportMovie } from './export'
import { loadFaces } from './faces'
import { type Loaded, Stills } from './frames'
import { Library } from './library'
import { LIGHT_LINES, lighten } from './light'
import { filmOf, waveOf } from './looks'
import { Playing } from './playing'
import type { Asks, Ease, FromWorker, ToWorker } from './protocol'
import { calmed, type Scene, sceneAt, takesOf, wholeOf } from './scene'
import { tr } from '../../../../../../shared/i18n'

/** 이만큼 가만히 있으면 원본으로 다시 그린다 (ms) */
const CALM = 250
const scope = self as unknown as { postMessage(m: FromWorker, move?: Transferable[]): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null }
const say = (m: FromWorker, move: Transferable[] = []): void => scope.postMessage(m, move)
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e))

// ── 창에 부탁하기 ──
const wants = new Map<number, PromiseWithResolvers<unknown>>()
let seq = 0
type Want = { read: { source: string; from: number; to: number } } | { write: { at: number; bytes: Bytes } }
function want<T>(m: Want, move: Transferable[] = []): Promise<T> {
  const id = ++seq
  const p = Promise.withResolvers<unknown>()
  wants.set(id, p)
  say({ want: id, ...m }, move)
  return p.promise as Promise<T>
}
/** 하드웨어로 풀지 못한 적이 있다 */
let soft = false
const lib = new Library((source, from, to) => want<Bytes>({ read: { source, from, to } }), () => soft, (source) => say({ type: 'dim', source }))

// ── 그리기 ──
let project: Project = emptyProject('')
let painter: Painter | null = null
let family = 'sans-serif'
let gpu = true
let art = new ArtBox(project, family)
let size = { w: 960, h: 540 }
let ease: Ease = 0
let calm = false
let playing: Playing | null = null
const stills = new Stills(lib)
/** 미리 보기 파일로 그린 뒤 원본으로 다시 그릴 때 쓴다 */
const sharp = new Stills(lib, true)
const artOf = (p: Project): ArtBox => new ArtBox(p, family)

function fresh(canvas: OffscreenCanvas): Painter {
  return (gpu && webglPainter(canvas)) || canvasPainter(canvas)
}
/** 연 프로젝트의 글씨체를 읽는 중이다. 다 읽기 전에 그리면 다른 글꼴로 그린 글이 남는다 */
let faces: Promise<void> | null = null
async function paint(g: Painter, box: ArtBox, p: Project, s: Scene, got: Loaded): Promise<void> {
  await faces
  await g.load(got.pictures)
  drawScene(g, box, p, s, got.find)
}
function resize(): void {
  if (!painter) return
  const k = (ease && playing ? 0.5 : 1) * Math.min(1, size.w / project.w, size.h / project.h)
  const [w, h] = [Math.max(16, Math.round(project.w * k)), Math.max(16, Math.round(project.h * k))]
  if (painter.canvas.width !== w) painter.canvas.width = w
  if (painter.canvas.height !== h) painter.canvas.height = h
}

// ── 멈춘 화면 ── 하나를 그리는 동안 온 것은 마지막 것만 그린다
interface Job {
  t: number
  sel: string | null
  /** 미리 보기 파일이 있어도 원본으로 그린다 */
  fine: boolean
  done(drawn: boolean): void
  fail(e: unknown): void
}
let next: Job | null = null
let busy = false
/** 마지막으로 부탁받은 자리. 크기가 바뀌어 다시 그릴 때 쓴다. 다 그린 자리를 쓰면 그리는 중이던 것을 옛 장면이 덮는다 */
let asked: { t: number; sel: string | null } = { t: 0, sel: null }
async function settle(): Promise<void> {
  if (busy) return
  busy = true
  while (next) {
    const job = next
    next = null
    const p = wholeOf(project, job.sel, job.t)
    const s = sceneAt(p, job.t)
    const takes = takesOf(s)
    const lit = takes.some((x) => lib.isLight(x.clip.source))
    // 같은 자리에서 글만 고치는 동안 선명했다 흐려졌다 하지 않게, 원본의 장을 들고 있으면 그것으로 그린다
    const fine = lit && (job.fine || sharp.has(takes))
    try {
      const got = await (fine ? sharp : stills).load(takes)
      try {
        if (painter && !playing) {
          resize()
          await paint(painter, art, p, s, got)
        }
      } finally {
        got.close()
      }
      job.done(true)
      if (lit && !fine && !next) sharpen(job)
    } catch (e) {
      if (!fine && takes.filter((x) => lib.dim(x.clip.source)).length) next ??= job
      else job.fail(e)
    }
  }
  busy = false
}
const seek = (t: number, sel: string | null, fine = false): Promise<boolean> => new Promise((done, fail) => {
  clearTimeout(sharpening)
  next?.done(false)
  asked = { t, sel }
  next = { t, sel, fine, done, fail }
  void settle()
})
let sharpening: ReturnType<typeof setTimeout> | undefined
/** 멈춰 두면 원본으로 다시 그린다. 가릴 글자를 찾으려면 또렷해야 한다 */
function sharpen({ t, sel }: Job): void {
  clearTimeout(sharpening)
  if (!painter || Math.min(painter.canvas.width, painter.canvas.height) <= LIGHT_LINES) return
  sharpening = setTimeout(() => { if (!playing && !next) void seek(t, sel, true).catch(() => {}) }, CALM)
}
function halt(): void {
  playing?.stop()
  playing = null
}
const abort = { now: new AbortController() }
/** 미리 보기 파일을 만들다 쉬는 중이다 */
let held: PromiseWithResolvers<void> | null = null

type Impl = { [A in keyof Asks]: (...a: Parameters<Asks[A]>) => Promise<ReturnType<Asks[A]>> }
const asks: Impl = {
  probe: (source, info) => {
    lib.known({ [source]: info })
    return lib.probe(source)
  },
  async screen(canvas, name, card) {
    halt()
    gpu = card
    family = name
    painter?.close()
    painter = null
    await loadFonts(name)
    art = artOf(project)
    painter = fresh(canvas)
    canvas.addEventListener('webglcontextlost', () => say({ type: 'lost' }))
    resize()
    return painter.name
  },
  seek: async (t, sel = null) => {
    halt()
    return seek(t, sel)
  },
  async cue(id, t) {
    halt()
    clearTimeout(sharpening)
    sharp.close()
    const mine = new Playing(project, t, {
      lib,
      async draw(s, got) {
        if (!painter || playing !== mine) return
        await paint(painter, art, project, calm ? calmed(s) : s, got)
      },
      sound: (at, left, right) => say({ type: 'sound', cue: id, at, left, right }, [left.buffer, right.buffer]),
      behind: (missed) => say({ type: 'behind', missed }),
      fault: (source, e) => fault(source, e)
    })
    playing = mine
    mine.half = ease === 2
    resize()
    await mine.cue()
  },
  async still(t, w, type, wordless = false) {
    const all = sceneAt(project, t)
    const s = wordless ? { ...all, words: [], caption: null } : all
    // 사용자가 저장하는 그림(PNG)은 작아도 원본으로 그린다
    const own = new Stills(lib, w > LIGHT_LINES || type === 'image/png')
    const g = canvasPainter(new OffscreenCanvas(w, Math.round((w * project.h) / project.w)))
    const got = await own.load(takesOf(s))
    try {
      await paint(g, artOf(project), project, s, got)
    } finally {
      got.close()
      own.close()
    }
    return new Uint8Array(await (await g.canvas.convertToBlob({ type, quality: 0.8 })).arrayBuffer())
  },
  film: (source, times, w, h) => filmOf(lib, source, times, w, h),
  wave: (source) => waveOf(lib, source),
  canSound: canMakeSound,
  async lighten(source) {
    abort.now = new AbortController()
    const { signal } = abort.now
    const tools = {
      signal, rest: () => held?.promise ?? null,
      write: (at: number, bytes: Bytes) => want<void>({ write: { at, bytes } }, [bytes.buffer]), progress: (done: number, all: number) => say({ type: 'progress', done, all })
    }
    return twice(signal, () => lighten(lib, source, soft, tools))
  },
  async export(order) {
    family = order.family
    gpu = order.gpu
    await loadFonts(family)
    // 첫 장부터 고른 글씨체로 나온다
    await loadFaces(facesIn(order.project))
    abort.now = new AbortController()
    const { signal } = abort.now
    const tools = {
      lib, art: artOf, signal, painter: (w: number, h: number) => fresh(new OffscreenCanvas(w, h)),
      write: (at: number, bytes: Bytes) => want<void>({ write: { at, bytes } }, [bytes.buffer]), progress: (done: number, all: number) => say({ type: 'progress', done, all }),
      glimpse: (image: ImageBitmap) => say({ type: 'glimpse', image }, [image])
    }
    return twice(signal, () => exportMovie(order, tools, soft))
  }
}
/** 하드웨어 인코더나 디코더가 도중에 멈추는 드라이버가 있다. 처음부터 소프트웨어로 한 번 더 한다 */
async function twice<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (e) {
    if (signal.aborted) throw new Error(tr('그만두었습니다.'), { cause: e })
    if (soft || !isCodec(e)) throw e
    soft = true
    lib.reopen()
    return work()
  }
}
/** WebCodecs가 낸 오류. 파일을 쓰거나 읽다 난 것은 다시 해도 같다 */
const isCodec = (e: unknown): boolean => e instanceof DOMException && ['EncodingError', 'OperationError', 'NotSupportedError', 'InvalidStateError', 'QuotaExceededError'].includes(e.name)
function fault(source: string, e: unknown): void {
  // 미리 보기 파일이 상했으면 창이 원본으로 이어서 튼다
  if (source && lib.dim(source)) return
  if (isCodec(e) && !soft) {
    soft = true
    lib.reopen()
  }
  console.error('재생', e)
  say({ type: 'fault', source, message: messageOf(e) })
}
async function answer(id: number, ask: keyof Asks, args: unknown[]): Promise<void> {
  try {
    const value = await (asks[ask] as (...a: unknown[]) => Promise<unknown>)(...args)
    const move = value instanceof Uint8Array ? [value.buffer as ArrayBuffer] : value instanceof ImageBitmap ? [value] : []
    say({ id, value }, move)
  } catch (e) {
    say({ id, error: messageOf(e) })
  }
}
scope.onmessage = ({ data: m }) => {
  if ('ask' in m) return void answer(m.id, m.ask, m.args)
  if ('reply' in m) {
    const p = wants.get(m.reply)
    wants.delete(m.reply)
    if (m.error === undefined) p?.resolve(m.value)
    else p?.reject(new Error(m.error))
    return
  }
  switch (m.type) {
    case 'files': return lib.known(m.files)
    case 'project': {
      const other = m.project.w !== project.w || m.project.h !== project.h
      project = m.project
      const wait = loadFaces(facesIn(project))
      faces = wait
      void wait?.then(() => { if (faces === wait) faces = null })
      if (other) {
        art = artOf(project)
        resize()
      }
      playing?.change(project)
      return
    }
    case 'size': {
      size = { w: m.w, h: m.h }
      resize()
      // 크기를 바꾸면 캔버스가 지워진다. 기다리는 것이 있으면 그것이 새 크기로 그린다. 밀어내면 화면은 그려진 줄을 모른다
      if (!playing && !next) void seek(asked.t, asked.sel).catch(() => {})
      return
    }
    case 'go': return playing?.go(m.t, m.when)
    case 'halt': return halt()
    case 'ease': {
      ease = m.ease
      if (playing) {
        playing.half = ease === 2
        resize()
      }
      return
    }
    case 'calm': {
      calm = m.on
      return
    }
    case 'cancel': return abort.now.abort()
    case 'hold': {
      held?.resolve()
      held = m.on ? Promise.withResolvers<void>() : null
      return
    }
  }
}
