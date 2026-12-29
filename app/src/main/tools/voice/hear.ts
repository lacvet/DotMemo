/** 받아쓰기를 녹음에 잇는다: 녹음이 남아 있는지 보고, 엔진과 소리를 푸는 숨은 창을 띄우고, 다 된 글을 녹음 곁에 둔다 */
import { lang, tr } from '../../../shared/i18n'
import { dirname } from 'node:path'
import type { BrowserWindow, WebContents } from 'electron'
import { RATE } from '../../../shared/tools/pieces'
import { type HearOrder, type Hearing, speechLang } from '../../../shared/tools/speech'
import { type Transcript, writeTranscript } from '../../../shared/tools/transcript'
import type { ToolHost } from '../common/host'
import type { MediaFiles } from '../common/media-files'
import type { SpeechEngine } from '../common/speech/engine'
import { type Ear, Hearer, type HearEvent } from '../common/speech/job'
import { JobFiles } from '../common/speech/job-file'
import type { ModelStore } from '../common/speech/model'
import type { EarAdapter } from './ear'
import type { VoiceStore } from './store'
import { keepTranscript } from './transcript'

interface Listening {
  voice: string
  from: number
  engine: SpeechEngine
  on(event: HearEvent): void
  win: BrowserWindow | null
}
export interface HearParts {
  host: ToolHost
  files: MediaFiles
  store: VoiceStore
  model: ModelStore
  eye: EarAdapter
  /** jobs 폴더 */
  jobs(): string
}

export class Listener {
  readonly hearer: Hearer
  private now: Listening | null = null

  constructor(private readonly p: HearParts) {
    const data = (): string => dirname(p.host.core.paths.db)
    this.hearer = new Hearer(new JobFiles(p.jobs, data), {
      look: (voice) => this.look(voice),
      condition: () => p.eye.condition(),
      listen: (voice, from, threads, on) => this.listen(voice, from, threads, on),
      keep: (voice, transcript) => this.keep(voice, transcript),
      modelReady: () => p.model.ready(),
      off: () => p.host.isOff('transcribe'),
      booted: () => p.eye.booted(),
      now: () => Date.now(),
      changed: () => this.changed(),
      done: (voice, entry) => this.done(voice, entry)
    })
    p.eye.onPower(() => this.hearer.tick())
    p.host.onQuit(async (why) => {
      // 조각마다 적어 두었다. 끝낼 때는 기다리지 않는다. 폴더를 옮길 때에도 하던 조각만 버린다
      if (why === 'quit') this.hearer.stop()
      else await this.hearer.release()
      return null
    })
  }

  /** 다 됐다. 창이 앞에 있으면 화면이 알리고, 아니면 운영체제의 알림으로 알린다. 잠근 기록은 제목을 적지 않는다 */
  private done(voice: string, entry: string): void {
    const e = this.p.host.core.entries.get(entry)
    const title = e && !e.isLocked ? e.title : ''
    if (this.p.eye.focused()) this.p.host.announce('voice:heard', { voice, entry, title })
    else this.p.host.tell(title ? tr('받아쓰기를 마쳤습니다: {title}', { title }) : tr('받아쓰기를 마쳤습니다.'))
  }

  owns = (wc: WebContents): boolean => !!this.now?.win && !this.now.win.isDestroyed() && this.now.win.webContents === wc

  private look(voice: string): 'gone' | 'later' | 'ready' {
    const { core } = this.p.host
    const row = core.voices.get(voice)
    if (!row) return 'gone'
    const entry = core.entries.get(row.entryId)
    if (!entry) return 'gone'
    // 아직 첨부가 되기 전이면 기다린다
    if (row.attachmentId === null) return 'later'
    const sound = core.voices.sound(row)
    if (sound === null) return 'gone'
    if (entry.deletedAt) return 'later'
    const attachment = core.attachments.get(sound)
    return attachment && core.attachments.resolvePath(attachment.filePath, attachment.entryId) ? 'ready' : 'later'
  }

  private listen(voice: string, from: number, threads: number, on: (event: HearEvent) => void): Ear {
    const engine = this.p.eye.engine()
    const at: Listening = { voice, from, engine, on, win: null }
    let closed = false
    this.now = at
    const ready = engine.open(this.p.model.path, threads, speechLang(lang())).then(() => {
      if (closed) return
      const win = this.p.host.openWindow('hear', { width: 200, height: 100, frame: false, skipTaskbar: true, aside: true })
      at.win = win
      win.on('closed', () => { if (!closed) on({ type: 'broke', detail: 'the window closed' }) })
    })
    return {
      ready,
      close: () => {
        closed = true
        if (this.now === at) this.now = null
        const { win } = at
        if (win) void this.p.files.closeAll(win)
        if (win && !win.isDestroyed()) win.destroy()
        return engine.close()
      }
    }
  }

  // ── 숨은 창이 부른다 ──
  private get listening(): Listening & { win: BrowserWindow } {
    if (!this.now?.win) throw new Error(tr('허용되지 않은 호출입니다.'))
    return this.now as Listening & { win: BrowserWindow }
  }
  async take(): Promise<{ file: number; bytes: number; from: number }> {
    const at = this.listening
    const row = this.p.host.core.voices.get(at.voice)
    const path = row && (await this.p.store.file(row))
    if (!path) throw new Error(tr('녹음을 찾을 수 없습니다.'))
    const { id, bytes } = await this.p.files.openAt(path, at.win)
    if (this.now !== at) throw new Error(tr('허용되지 않은 호출입니다.'))
    at.engine.listen(this.p.eye.channel(at.win.webContents), at.on)
    return { file: id, bytes, from: Math.round(at.from * RATE) }
  }
  get = (file: number, from: number, to: number): Promise<Uint8Array<ArrayBuffer>> => this.p.files.read(file, this.listening.win, from, to)
  broke(detail: string): void {
    this.listening.on({ type: 'broke', detail: String(detail).slice(0, 500) })
  }

  private keep(voice: string, transcript: Transcript): void {
    const { core } = this.p.host
    const row = core.voices.get(voice)
    if (!row) return
    keepTranscript(core, row.entryId, row.fileName, writeTranscript(transcript))
  }

  // ── 앱 화면이 부른다 ──
  status = (): Hearing => this.hearer.status()
  async order(voice: string | null, what: HearOrder): Promise<void> {
    const row = voice === null ? null : this.p.host.core.voices.get(voice)
    if ((what === 'start' || what === 'again') && !row) throw new Error(tr('녹음을 찾을 수 없습니다.'))
    await this.hearer.order(voice, what, row ? { entry: row.entryId, total: row.duration / 1000 } : undefined)
  }
  heard = (voice: string): Transcript | null => this.hearer.heard(String(voice))
  private changed(): void {
    this.p.host.announce('voice:hearing', this.status())
  }
}
