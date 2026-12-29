/** 녹음을 다른 재생기에서도 열리는 파일로 저장한다. 바꾸는 일은 숨은 창이 하고, 여기서는 자리와 파일을 맡는다 */
import { tr, trLater } from '../../../shared/i18n'
import type { BrowserWindow, WebContents } from 'electron'
import type { ToolHost } from '../common/host'
import type { MediaFiles } from '../common/media-files'

export interface Wanted {
  voice: string
  /** 소리 파일의 자리 */
  from: string
  /** 처음 보일 이름 */
  name: string
}
interface Job {
  voice: string
  win: BrowserWindow
  from: string
  to: string
  file: number | null
  stopped: boolean
  end(error: Error | null): void
}
const STOPPED = trLater('그만두었습니다.')

export class Saver {
  private job: Job | null = null

  constructor(private host: ToolHost, private files: MediaFiles) {}

  owns = (wc: WebContents): boolean => !!this.job && !this.job.win.isDestroyed() && this.job.win.webContents === wc
  get busy(): boolean {
    return !!this.job
  }
  /** 저장한 자리. 그만두면 null이고, 쓰던 파일은 남지 않는다 */
  async save(owner: BrowserWindow | null, x: Wanted): Promise<string | null> {
    let stopped = false
    try {
      return await this.host.saveAs(owner, x.name, async (part) => {
        if (this.job) throw new Error(tr('다른 녹음을 저장하는 중입니다. 다 저장한 뒤에 하세요.'))
        try {
          await this.convert(x, part)
        } finally {
          stopped = !!(this.job as Job | null)?.stopped
          this.job = null
          this.host.announce('voice:saving', null)
        }
      })
    } catch (e) {
      if (stopped) return null
      throw e
    }
  }
  private async convert(x: Wanted, part: string): Promise<void> {
    const { promise, resolve, reject } = Promise.withResolvers<void>()
    const win = this.host.openWindow('save', { width: 200, height: 100, frame: false, skipTaskbar: true })
    this.job = { voice: x.voice, win, from: x.from, to: part, file: null, stopped: false, end: (e) => (e ? reject(e) : resolve()) }
    win.on('closed', () => reject(new Error(tr('저장하는 창이 닫혀 끝내지 못했습니다. 다시 하세요.'))))
    this.host.announce('voice:saving', { voice: x.voice, ratio: 0 })
    try {
      await promise
    } finally {
      await this.files.closeAll(win)
      if (!win.isDestroyed()) win.destroy()
    }
  }
  private get now(): Job {
    if (!this.job) throw new Error(tr('저장하는 중이 아닙니다.'))
    return this.job
  }
  async take(): Promise<{ from: number; bytes: number; to: number }> {
    const { win, from, to } = this.now
    const a = await this.files.openAt(from, win)
    const b = await this.files.openAt(to, win, true)
    this.now.file = b.id
    return { from: a.id, bytes: a.bytes, to: b.id }
  }
  get = (file: number, from: number, to: number): Promise<Uint8Array<ArrayBuffer>> => this.files.read(file, this.now.win, from, to)
  put = (file: number, at: number, bytes: Uint8Array): Promise<void> => this.files.write(file, this.now.win, at, bytes)
  at(ratio: number): void {
    this.host.announce('voice:saving', { voice: this.now.voice, ratio: Math.min(1, Math.max(0, Number(ratio) || 0)) })
  }
  async done(error: string | null): Promise<void> {
    const { file, win, end } = this.now
    if (error !== null) return end(new Error(String(error)))
    if (file !== null) await this.files.done(file, win)
    end(null)
  }
  stop(): void {
    if (!this.job) return
    this.job.stopped = true
    this.job.end(new Error(tr(STOPPED)))
  }
}
