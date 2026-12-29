/**
 * 캡처 속도 재기. 실제 캡처와 같은 길(덮는 창, 화면 읽기, 창이 그리기)을 창을 보이지 않고 몇 번 되풀이한다.
 * 읽은 그림은 그 창을 없앨 때 함께 버린다. 저장하지도 보이지도 않는다.
 */
import { release } from 'node:os'
import type { BrowserWindow, BrowserWindowConstructorOptions, WebContents } from 'electron'
import { tr } from '../../../shared/i18n'
import type { SpeedName, SpeedReport } from '../../../shared/tools/capture'
import { tap, timings } from '../common/timing'
import type { CaptureAdapter } from './adapter'
import { Covers } from './covers'

/** 새 창과 미리 만든 창을 각각 이만큼 */
const ROUNDS = 3
const GAP = 500

export interface MeasureHost {
  open(o: BrowserWindowConstructorOptions): BrowserWindow
  eye: Pick<CaptureAdapter, 'monitors' | 'cursor' | 'grab'>
  /** 한 번이 이보다 길면 그만둔다 */
  limit: number
  signal: AbortSignal
  /** 지금 재는 덮개. 그 창이 부른 것을 여기로 보낸다 */
  use(covers: Covers | null): void
}

const stopped = (): Error => new Error(tr('속도 재기를 중간에 그만두었습니다.'))

/** 덮개를 한 번 만들었다 없앤다. ahead면 창이 다 준비된 뒤부터 잰다 */
async function round(h: MeasureHost, ahead: boolean): Promise<{ window: number | null; shown: number }> {
  const monitors = h.eye.monitors()
  const cursor = h.eye.cursor()
  const loaded = Promise.withResolvers<void>()
  const drawn = Promise.withResolvers<number>()
  const waiting = new Set(monitors.map((m) => m.id))
  let window: number | null = null
  let from = performance.now()
  const opened = from
  const covers = new Covers({
    open: h.open, quiet: true, limit: h.limit,
    probe: {
      asked: (id) => {
        if (id === cursor.monitor) window = Math.round(performance.now() - opened)
        waiting.delete(id)
        if (!waiting.size) loaded.resolve()
      },
      drawn: (id) => { if (id === cursor.monitor) drawn.resolve(Math.round(performance.now() - from)) }
    }
  }, monitors, cursor, h.signal)
  h.use(covers)
  /** 그만두었거나, 창이 죽었거나, 너무 오래 걸렸다 */
  const lost = covers.chosen.then(() => { throw stopped() })
  lost.catch(() => {})
  try {
    if (h.signal.aborted) throw stopped()
    if (ahead) {
      await Promise.race([loaded.promise, lost])
      from = performance.now()
    }
    await Promise.race([h.eye.grab(monitors, (id, p) => covers.got(id, p)), lost])
    const shown = await Promise.race([drawn.promise, lost])
    return { window: ahead ? null : window, shown }
  } finally {
    h.use(null)
    covers.finish(null)
  }
}

async function measureSpeed(h: MeasureHost): Promise<SpeedReport> {
  const before = timings()
  const measured: Partial<Record<SpeedName, number[]>> = {}
  const add = (name: SpeedName, ms: number | null): void => { if (ms !== null) (measured[name] ??= []).push(ms) }
  const stop = tap((name, ms) => { if (name === 'grab.sources' || name === 'grab.copy') add(name, ms) })
  try {
    for (const ahead of [false, true]) {
      for (let i = 0; i < ROUNDS; i++) {
        const got = await round(h, ahead)
        add('cover.window', got.window)
        add(ahead ? 'cover.shown.ahead' : 'cover.shown', got.shown)
        await new Promise((r) => setTimeout(r, GAP))
      }
    }
  } finally {
    stop()
  }
  const system = process.platform === 'win32' ? 'Windows' : process.platform === 'darwin' ? 'macOS' : process.platform
  return {
    os: `${system} ${process.getSystemVersion?.() ?? release()}`,
    monitors: h.eye.monitors().map((m) => ({ width: m.width, height: m.height, scale: Math.round((m.width / m.bounds.width) * 100) / 100 })),
    measured,
    recent: { 'cover.shown': before['cover.shown'], 'step.saved': before['step.saved'] }
  }
}

/** 재기 한 번의 상태. 한 번에 하나만 재고, 재는 덮개의 창이 부른 것을 가려낸다 */
export class Meter {
  private job: { abort: AbortController; covers: Covers | null } | null = null

  get running(): boolean {
    return !!this.job
  }
  abort = (): void => this.job?.abort.abort()
  /** 부른 창을 가진 재는 덮개 */
  holder(wc: WebContents): Covers | null {
    return this.job?.covers?.owns(wc) ? this.job.covers : null
  }
  async run(h: Omit<MeasureHost, 'signal' | 'use'>): Promise<SpeedReport> {
    const job: NonNullable<Meter['job']> = { abort: new AbortController(), covers: null }
    this.job = job
    try {
      return await measureSpeed({ ...h, signal: job.abort.signal, use: (covers) => { job.covers = covers } })
    } finally {
      this.job = null
    }
  }
}
