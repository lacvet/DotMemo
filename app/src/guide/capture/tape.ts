/** 앱 화면이 바뀌는 것을 rrweb로 적는다. rrweb의 녹화기를 부르는 곳은 여기뿐이다 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from '@playwright/test'
import type { record as Record } from '@rrweb/record'
import type { Recorded } from '../format'

/** gap은 앞의 일에서 실제로 지난 ms */
export interface Taken { gap: number; event: Recorded }
interface Roll { list: Taken[]; last: number }
declare global {
  interface Window { guideRoll: Roll; rrwebRecord: { record: typeof Record } }
}

/** 녹화기는 캔버스에 그린 것과 영상을 담지 않는다. 그린 그림을 이 속성에 적어 두면 함께 담기고, wash.ts가 그림 요소로 바꾼다 */
export const DRAWN = 'data-guide-drawn'
/** 캔버스를 담는 법. 끄는 동안에는 그림이 많아, 큰 것은 절반 크기로(rough) 한 번 걸러(none) 담고 놓은 뒤에 곱게 담는다 */
export type Canvas = 'fine' | 'rough' | 'none'
/** 화면 안에서 돈다. 바뀐 캔버스만 다시 적는다 */
function sketch({ name, rough }: { name: string; rough: boolean }): void {
  const half = (c: HTMLCanvasElement): string => {
    const o = Object.assign(document.createElement('canvas'), { width: c.width >> 1, height: c.height >> 1 })
    o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height)
    return o.toDataURL('image/webp', 0.5)
  }
  for (const c of document.querySelectorAll('canvas')) {
    // 화면을 통째로 담은 그림은 크다. 설명서에서는 줄여 보이므로 덜 곱게 담는다
    const points = c.width * c.height
    const big = points > 400_000
    // 끌어도 바뀌지 않은 그림을 거칠게 다시 담지 않는다
    const sketched = c as HTMLCanvasElement & { guideRough?: string }
    const low = big ? half(c) : ''
    if (rough && big && low === sketched.guideRough) continue
    sketched.guideRough = low
    const fine = !points ? '' : rough && big ? low : c.toDataURL('image/webp', 0.6)
    // 물결처럼 선과 막대뿐인 작은 그림은 잃는 것 없이(1) 담는 쪽이 더 작다
    const whole = points && !big ? c.toDataURL('image/webp', 1) : fine
    const now = whole.length < fine.length ? whole : fine
    if (now !== (c.getAttribute(name) ?? '')) c.setAttribute(name, now)
  }
}
/** 화면 안에서 돈다. 앱이 만든 blob 주소의 그림은 되살릴 때 읽을 수 없어, 보이는 크기로 담는다 */
function held(name: string): void {
  for (const i of document.querySelectorAll<HTMLImageElement & { guideOf?: string }>('img[src^="blob:"]')) {
    if (!i.complete || !i.naturalWidth || i.guideOf === i.src) continue
    const k = Math.min(1, ((i.clientWidth || i.naturalWidth) * devicePixelRatio) / i.naturalWidth)
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(i.naturalWidth * k), height: Math.round(i.naturalHeight * k) })
    c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height)
    i.guideOf = i.src
    i.setAttribute(name, c.toDataURL('image/webp', 0.6))
  }
}
/** 끄는 동안에는 영상을 이만큼에 한 번만 담는다. 장면마다 담으면 설명서가 커진다 */
const FILM_EVERY = 5
/** 화면 안에서 돈다. 영상에서 지금 보이는 장면을 적는다. all이 아니면 처음 보는 영상만 담는다 */
function film([name, all]: readonly [string, boolean]): void {
  for (const v of document.querySelectorAll<HTMLVideoElement>(all ? 'video' : 'video:not([data-guide-drawn])')) {
    // 끄는 동안 여러 장이 담기는 큰 영상은 보이는 크기 그대로, 덜 곱게 담는다
    const wide = v.clientWidth > 400
    const c = document.createElement('canvas')
    const k = v.readyState < v.HAVE_CURRENT_DATA ? 0 : Math.min(1, (v.clientWidth * (wide ? 1 : devicePixelRatio)) / v.videoWidth)
    Object.assign(c, { width: Math.round(v.videoWidth * k), height: Math.round(v.videoHeight * k) })
    if (c.width && c.height) c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    const now = c.width && c.height ? c.toDataURL('image/webp', 0.6) : ''
    if (now !== (v.getAttribute(name) ?? '')) v.setAttribute(name, now)
  }
}
/** rrweb가 영상을 틀고 멈춘 것을 적은 것(IncrementalSource.MediaInteraction). 되살린 화면에서는 영상이 그림이라 쓸 데가 없다 */
const MEDIA = 7

/** 화면의 CSP는 붙이는 스크립트를 막는다. 개발 도구의 길(evaluate)로 넣는다 */
const SOURCE = readFileSync(createRequire(import.meta.url).resolve('@rrweb/record').replace(/record\.\w+$/, 'record.umd.min.cjs'), 'utf8')

export class Tape {
  private constructor(private readonly page: Page) {}

  static async start(page: Page): Promise<Tape> {
    await page.evaluate(SOURCE)
    await page.evaluate(sketch, { name: DRAWN, rough: false })
    await page.evaluate(film, [DRAWN, true] as const)
    await page.evaluate(held, DRAWN)
    await page.evaluate((media) => {
      const roll: Roll = { list: [], last: performance.now() }
      window.guideRoll = roll
      window.rrwebRecord.record({
        emit(event) {
          if ((event.data as { source?: number }).source === media && event.type === 3) return
          const now = performance.now()
          roll.list.push({ gap: now - roll.last, event })
          roll.last = now
        },
        slimDOMOptions: 'all',
        // CSS는 원래 파일에서 읽어 넣는다(wash.ts). 브라우저가 돌려주는 글은 var()가 든 줄임 속성을 잃는다
        inlineStylesheet: false,
        // 모아서 적지 않고 그때그때 적는다
        sampling: { mousemove: 1, mousemoveCallback: 1, scroll: 1 }
      })
    }, MEDIA)
    return new Tape(page)
  }

  /** 화면이 더 바뀌지 않고 움직임도 끝날 때까지 기다린다 */
  settle(quiet = 100, limit = 8000): Promise<void> {
    return this.page.evaluate((o) => new Promise<void>((done, fail) => {
      const from = performance.now()
      const look = (): void => {
        const now = performance.now()
        const moving = document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
        if (!moving && now - Math.max(from, window.guideRoll.last) > o.quiet) done()
        else if (now - from > o.limit) fail(new Error('화면이 멈추지 않습니다. 저절로 움직이는 것이 있는지 보세요.'))
        else setTimeout(look, 15)
      }
      look()
    }), { quiet, limit })
  }

  private quick = 0
  /** 지난번에 가져간 뒤로 적힌 것. quick은 기다리지 않고 자주 담는 중이라는 뜻이다 */
  async take(canvas: Canvas = 'fine', quick = false): Promise<Taken[]> {
    // 속성이 바뀐 것은 다음 차례에 적힌다. 부르는 사이에 이미 적혀 있다
    if (canvas !== 'none') await this.page.evaluate(sketch, { name: DRAWN, rough: canvas === 'rough' })
    await this.page.evaluate(film, [DRAWN, !quick || this.quick++ % FILM_EVERY === 0] as const)
    await this.page.evaluate(held, DRAWN)
    return this.page.evaluate(() => {
      window.guideRoll.last = performance.now()
      return window.guideRoll.list.splice(0)
    })
  }
}
