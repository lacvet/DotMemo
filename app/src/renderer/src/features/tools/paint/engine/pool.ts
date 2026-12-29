/** 보조 작업자들. 처음 쓸 때 켜고, 한동안 쓰지 않으면 끈다 */
import type { Setting } from '../kernels'
import type { Sheet } from '../kernels/sheet'
import type { Done, Job } from './helper'
import { make } from './tiles'
import { tr } from '../../../../../../shared/i18n'
import { shareTexts } from '../../../../../../shared/i18n/relay'

const MANY = 4
const REST = 20_000
type Got = ImageBitmap | Blob
interface Waiting {
  job: Job
  ok: (v: Got) => void
  no: (e: Error) => void
}

export class Pool {
  private workers: { w: Worker; busy: boolean; quiet: () => void }[] = []
  private waiting: Waiting[] = []
  private jobs = new Map<number, (d: Done) => void>()
  private seq = 0
  private timer: ReturnType<typeof setTimeout> | undefined

  /** s의 점은 넘겨주고 비운다 */
  run(kernel: string, setting: Setting, s: Sheet): Promise<ImageBitmap> {
    const image = s.g.canvas.transferToImageBitmap()
    s.free()
    return this.send((id) => ({ id, image, kernel, setting, at: s.at })) as Promise<ImageBitmap>
  }
  /** 점을 하나도 바꾸지 않고 줄인다. c는 그대로 둔다 */
  pack(c: OffscreenCanvas): Promise<Blob> {
    const copy = make(c.width, c.height)
    copy.drawImage(c, 0, 0)
    const image = copy.canvas.transferToImageBitmap()
    return this.send((id) => ({ id, image })) as Promise<Blob>
  }
  private send(jobOf: (id: number) => Job): Promise<Got> {
    clearTimeout(this.timer)
    return new Promise((ok, no) => {
      this.waiting.push({ job: jobOf(++this.seq), ok, no })
      this.next()
    })
  }
  /** 아직 시작하지 않은 효과를 버린다 */
  drop(): void {
    const gone = this.waiting.filter((x) => 'kernel' in x.job)
    this.waiting = this.waiting.filter((x) => !('kernel' in x.job))
    for (const { job, no } of gone) {
      job.image.close()
      no(new Error(tr('그만두었습니다.')))
    }
  }
  private next(): void {
    const { workers } = this
    while (this.waiting.length) {
      let free = workers.find((x) => !x.busy)
      if (!free) {
        if (workers.length >= Math.max(1, Math.min(MANY, navigator.hardwareConcurrency - 1))) return
        const w = new Worker(new URL('./helper.ts', import.meta.url), { type: 'module' })
        const quiet = shareTexts(w)
        w.onmessage = ({ data }: MessageEvent<Done>) => this.jobs.get(data.id)?.(data)
        free = { w, busy: false, quiet }
        workers.push(free)
      }
      const mine = free
      // 화면에 보일 효과를 먼저 한다
      const first = Math.max(0, this.waiting.findIndex((x) => 'kernel' in x.job))
      const { job, ok, no } = this.waiting.splice(first, 1)[0]!
      mine.busy = true
      this.jobs.set(job.id, (d) => {
        this.jobs.delete(job.id)
        mine.busy = false
        if ('error' in d) no(new TypeError(d.error))
        else ok(d.value)
        this.next()
        if (!this.jobs.size) this.timer = setTimeout(() => this.close(), REST)
      })
      mine.w.postMessage(job, [job.image])
    }
  }
  private close(): void {
    for (const { w, quiet } of this.workers.splice(0)) { quiet(); w.terminate() }
  }
}
