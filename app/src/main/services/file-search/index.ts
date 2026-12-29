/**
 * 첨부 읽기를 언제 돌릴지 정한다. 문서를 읽고 적는 일은 작업자(batch.ts)가 한다.
 * 문서를 다 읽으면 그림을 읽기 창(ocr.ts)으로 읽고, 적는 것은 역시 작업자(save.ts)다.
 * 자료를 옮기거나 되돌리는 동안에는 멈추고, 그 뒤 첨부가 바뀌었다는 알림이 오면 다시 시작한다.
 */
import { join } from 'node:path'
import type { DataScope } from '../../../shared/api'
import type { FileSearchMode, FileSearchState, FileWait } from '../../../shared/types'
import type { Sqlite } from '../../db/sqlite'
import { counts, type IndexCounts, waitingPictures } from '../../repos/file-index'
import type { Runner } from '../jobs'
import { CHORE, FILE, type FileTextArgs, type FileTextResult } from './batch'
import type { PictureReader } from './ocr'
import { found } from './on-disk'
import { pictureWait, readPictures } from './pictures'
import { eraseIndex, eraseStray, hasIndex, release } from './store'

export const BATCH_MS = 20_000
/** 문서 하나를 읽는 시간의 한도. 넘으면 작업자를 멈추고 slow로 적는다 */
export const FILE_LIMIT = 60_000
/** 맞추기와 정리에는 파일의 한도를 걸지 않는다. 느린 PC의 큰 색인은 1분을 넘을 수 있다 */
export const CHORE_LIMIT = 10 * 60_000
/** 디스크에 이만큼 남지 않으면 읽지 않고 기다린다 */
const FREE_MIN = 1024 ** 3
/** 첨부가 바뀐 뒤와 기록이 바뀐 뒤에 다시 맞추기까지 */
const SOON = 3000
const LATER = 60_000
const PAUSE = 200
const BUSY_AGAIN = 30_000
const AGAIN = 5 * 60_000
const TIDY_AGAIN = 10 * 60_000
/** 그림은 손을 뗐는지, 전원을 꽂았는지를 이만큼마다 본다 */
const IDLE_POLL = 10_000
/** 파일을 하나도 시작하지 못하고 잇따라 실패하면 그만둔다 */
const FAILURES = 3

export interface FileSearchDeps {
  paths(): { dataDir: string; searchText: string; strayText: string | null; missing: string | null }
  mode(): FileSearchMode
  data(): Sqlite
  runner: Pick<Runner, 'run' | 'stop'>
  /** 도구 창이 열려 있다 */
  busy(): boolean
  onBattery(): boolean
  /** 마지막으로 손댄 뒤의 초 */
  idleSeconds(): number
  /** 쓸 수 있는 메모리(바이트) */
  room(): number
  /** 녹음을 받아쓰는 중인지 */
  hearing?(): boolean
  /** 그림을 읽는 화면이 있다. 개발 실행에서 아직 빌드하지 않았으면 없다 */
  pictures(): boolean
  /** 그림을 읽는 창. 찍은 그림을 읽는 일과 나누어 쓴다 */
  reader: PictureReader
  freeBytes(dir: string): number
  broadcast(state: FileSearchState): void
  onError(e: unknown): void
}

export class FileSearchService {
  private timer: ReturnType<typeof setTimeout> | null = null
  private due = Number.POSITIVE_INFINITY
  private running: Promise<void> | null = null
  /** 데이터를 옮기거나 되돌리는 중. 첨부가 바뀌었다는 알림이 올 때까지 띄우지 않는다 */
  private paused = false
  private halting = false
  private wait: FileWait | null = null
  private docsLeft = 0
  private imagesLeft = 0
  private pictureTimer: ReturnType<typeof setTimeout> | null = null
  /** 읽는 동안 문서를 맞출 때가 왔다. 그 일이 끝나면 돈다 */
  private again = false
  private tidy = true
  private slow: string | undefined
  private failures = 0
  private corrupted = 0
  /** 읽기 창을 잇따라 열지 못한 횟수 */
  private closed = 0
  private kept = false
  /** '지금 읽기': 남은 것을 다 읽을 때까지 쉬지 않는다. 그림은 자리를 비우지 않아도 읽는다 */
  private hurry = false
  private mode: FileSearchMode | null = null
  /** 켠 뒤 이때까지는 알림이 와도 읽지 않는다 */
  private notBefore = 0
  private sent = 0
  private sendTimer: ReturnType<typeof setTimeout> | null = null
  /** 끄기와 켜기가 겹치지 않게 차례로 */
  private switching: Promise<void> = Promise.resolve()

  constructor(private deps: FileSearchDeps) {}

  /** delay: 읽기를 시작하기까지 */
  async start(delay = 0): Promise<void> {
    this.mode = this.deps.mode()
    this.notBefore = Date.now() + delay
    if (this.mode === 'off') await this.erase()
    else this.schedule(delay)
    this.send()
  }

  changed(scope: DataScope): void {
    if (scope === 'settings') {
      void this.modeChanged()
      return
    }
    if (scope !== 'attachments' && scope !== 'entries' && scope !== 'all') return
    // 다시 열린 데이터
    if (scope === 'all') this.paused = false
    this.failures = 0
    if (this.wait === 'error' && this.corrupted < 2) this.wait = null
    this.schedule(scope === 'entries' ? LATER : SOON)
  }

  private modeChanged(): Promise<void> {
    return (this.switching = this.switching.then(async () => {
      const mode = this.deps.mode()
      if (mode === this.mode) return
      this.mode = mode
      if (mode !== 'all') this.stopPictures()
      if (mode === 'off') await this.erase()
      else {
        this.kept = false
        this.tidy = true
        this.schedule(0)
      }
      this.send()
    }).catch((e: unknown) => this.deps.onError(e)))
  }

  /** 끄기: 멈추고 뽑은 글을 지운다. 지우지 못하면 알리고 다음에 켤 때 다시 한다 */
  private async erase(): Promise<void> {
    await this.stop()
    this.wait = null
    const paths = this.deps.paths()
    try {
      eraseIndex(paths.searchText)
      if (paths.strayText) eraseStray(paths.strayText, paths.searchText)
      this.kept = false
    } catch (e) {
      this.kept = hasIndex(paths.searchText)
      this.deps.onError(e)
    }
  }

  /** ms 뒤에 돌린다. 더 일찍 돌기로 되어 있으면 그대로 둔다 */
  private schedule(delay: number): void {
    const ms = Math.max(delay, this.notBefore - Date.now())
    const at = Date.now() + ms
    if (at >= this.due) return
    this.cancel()
    this.due = at
    this.timer = setTimeout(() => {
      this.timer = null
      this.due = Number.POSITIVE_INFINITY
      this.tick()
    }, ms)
  }
  private cancel(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.due = Number.POSITIVE_INFINITY
  }
  private stopPictures(): void {
    if (this.pictureTimer) clearTimeout(this.pictureTimer)
    this.pictureTimer = null
    this.deps.reader.close()
  }

  private tick(): void {
    try {
      this.launch()
    } catch (e) {
      this.failed(e, null, false, false)
    }
  }
  private launch(): void {
    if (this.paused || this.deps.mode() === 'off' || this.wait === 'error') return
    if (this.running) {
      this.again = true
      return
    }
    const paths = this.deps.paths()
    // 고른 데이터 폴더 대신 기본 폴더를 연 동안에 맞추면 그 폴더의 색인을 지우게 된다
    if (paths.missing) { this.hold('folder', null); return }
    if (this.deps.busy()) { this.hold('busy', BUSY_AGAIN); return }
    if (this.deps.freeBytes(paths.searchText) < FREE_MIN) { this.hold('disk', AGAIN); return }
    this.wait = this.deps.onBattery() && !this.hurry ? 'battery' : null
    this.work(this.batch())
  }
  private work(run: Promise<void>): void {
    this.running = run.finally(() => {
      this.running = null
      if (this.again && !this.halting) this.schedule(PAUSE)
      this.again = false
      this.send()
    })
  }
  private hold(wait: FileWait, again: number | null): void {
    this.wait = wait
    if (again !== null) this.schedule(again)
    this.send()
  }

  private async batch(): Promise<void> {
    const paths = this.deps.paths()
    const args: FileTextArgs = {
      dataDir: paths.dataDir, indexDir: paths.searchText, stray: paths.strayText, mode: this.deps.mode() === 'docs' ? 'docs' : 'all',
      limitMs: BATCH_MS, rest: this.hurry ? 0 : this.wait === 'battery' ? 3 : 1, slow: this.slow, tidy: this.tidy
    }
    let current: string | null = null
    let started = false
    let late = false
    let watch: ReturnType<typeof setTimeout> | undefined
    const arm = (ms: number): void => {
      clearTimeout(watch)
      watch = setTimeout(() => {
        late = true
        void this.deps.runner.stop()
      }, ms)
    }
    arm(CHORE_LIMIT)
    let result: FileTextResult
    try {
      result = await this.deps.runner.run('fileText', args, (phase, ref) => {
        current = phase === FILE ? ref : null
        if (phase === FILE) started = true
        arm(phase === CHORE ? CHORE_LIMIT : FILE_LIMIT)
        this.send()
      })
    } catch (e) {
      if (!this.halting) this.failed(e, current, late, started)
      return
    } finally {
      clearTimeout(watch)
    }
    this.failures = 0
    this.tidy = false
    this.slow = undefined
    if (result.corrupt) {
      if (++this.corrupted >= 2) return this.giveUp(new Error('The search index keeps getting corrupted'))
      return this.schedule(PAUSE)
    }
    this.docsLeft = result.docsLeft
    this.imagesLeft = result.imagesLeft
    if (result.docsLeft) this.schedule(this.wait === 'battery' ? PAUSE * 5 : PAUSE)
    else {
      this.wait = null
      if (result.dirty) this.schedule(TIDY_AGAIN)
      if (result.imagesLeft && this.readsPictures()) this.lookAtPictures(0)
      else this.hurry = false
    }
  }

  private readsPictures(): boolean {
    return this.deps.mode() === 'all' && this.deps.pictures()
  }
  private blocked(open: boolean): FileWait | null {
    return pictureWait({ hurry: this.hurry, battery: this.deps.onBattery(), idleSeconds: this.deps.idleSeconds(), room: this.deps.room(), open, hearing: this.deps.hearing?.() ?? false })
  }
  /** delay 뒤에 그림을 읽을 형편인지 본다. 형편만 보므로 작업자를 띄우지 않는다 */
  private lookAtPictures(delay: number): void {
    if (this.pictureTimer) clearTimeout(this.pictureTimer)
    this.pictureTimer = setTimeout(() => {
      this.pictureTimer = null
      try {
        this.startPictures()
      } catch (e) {
        this.deps.onError(e)
      }
    }, delay)
  }
  private startPictures(): void {
    // 도는 일이 있으면 그 문서 묶음이 끝날 때 다시 본다
    if (this.paused || this.running || this.wait === 'error' || !this.readsPictures()) return
    const paths = this.deps.paths()
    if (paths.missing) { this.hold('folder', null); return }
    const busy = this.deps.busy()
    const blocked: FileWait | null = busy ? 'busy' : this.deps.freeBytes(paths.searchText) < FREE_MIN ? 'disk' : this.blocked(false)
    this.wait = blocked
    if (!blocked) {
      this.work(this.pictureTurn())
      return
    }
    this.lookAtPictures(blocked === 'memory' || blocked === 'disk' ? AGAIN : blocked === 'busy' ? BUSY_AGAIN : IDLE_POLL)
    this.send()
  }

  private async pictureTurn(): Promise<void> {
    const paths = this.deps.paths()
    const queue = waitingPictures(paths.searchText)
    const root = join(paths.dataDir, 'attachments')
    const { reader } = this.deps
    const halted = (): boolean => this.halting || this.paused || !this.readsPictures()
    let stopped: FileWait | null
    try {
      stopped = await readPictures(queue, {
        read: (ref, stop) => reader.read(found(root, ref), stop),
        save: async (results) => {
          const args = { dataDir: paths.dataDir, indexDir: paths.searchText, stray: paths.strayText, results }
          this.imagesLeft = (await this.deps.runner.run('fileTextSave', args)).imagesLeft
          this.send()
        },
        blocked: (open) => this.blocked(open),
        yields: () => this.again,
        halted
      })
      this.closed = 0
    } catch (e) {
      if (halted()) return
      this.deps.onError(e)
      // 창을 열지 못했다. 세 번 잇따르면 '지금 읽기'나 첨부가 바뀔 때까지 그만둔다
      if (++this.closed < FAILURES) this.lookAtPictures(AGAIN)
      return
    }
    if (halted()) return
    if (stopped === 'memory') reader.close()
    this.wait = stopped
    if (!queue.length) this.imagesLeft = 0
    if (!this.imagesLeft) this.hurry = false
    // 문서에 양보한 것이면 그 묶음이 끝나고 다시 본다. 남은 것은 읽다 창이 죽은 것이라 쉬었다 읽는다
    else if (!this.again) this.lookAtPictures(stopped && stopped !== 'memory' ? IDLE_POLL : AGAIN)
  }

  private failed(e: unknown, current: string | null, late: boolean, started: boolean): void {
    if (late && current !== null) {
      // 시간 안에 끝내지 못한 파일. 다음 묶음이 slow로 적는다
      this.slow = current
      this.schedule(PAUSE)
      return
    }
    this.deps.onError(e)
    // 파일을 읽다가 죽은 것은 그 파일의 횟수가 늘어 끝이 있다
    if (current !== null || (started && !late)) { this.schedule(SOON); return }
    if (++this.failures >= FAILURES) { this.giveUp(e); return }
    this.schedule(late ? AGAIN : LATER)
  }
  private giveUp(e: unknown): void {
    this.wait = 'error'
    this.deps.onError(e)
  }

  /** 도는 작업자를 멈춘다. 돌아온 뒤에는 작업자가 없다 */
  private async stop(): Promise<void> {
    this.cancel()
    if (!this.running) {
      this.stopPictures()
      return
    }
    this.halting = true
    try {
      this.stopPictures()
      await this.deps.runner.stop()
      await this.running
      release(this.deps.paths().searchText)
    } catch (e) {
      this.deps.onError(e)
    } finally {
      this.halting = false
    }
  }

  /** 데이터베이스를 닫기 전과 앱을 끝낼 때 */
  async halt(): Promise<void> {
    this.paused = true
    await this.switching
    await this.stop()
  }

  /** again: 뽑은 글을 지우고 처음부터 */
  async read(again = false): Promise<void> {
    await this.switching
    this.mode = this.deps.mode()
    if (this.mode === 'off') {
      await this.erase()
      return this.send()
    }
    if (again) await this.erase()
    this.failures = 0
    this.closed = 0
    this.corrupted = 0
    this.wait = null
    this.paused = false
    this.hurry = true
    this.notBefore = 0
    this.cancel()
    this.schedule(0)
    this.send()
  }

  state(): FileSearchState {
    const mode = this.deps.mode()
    const paths = this.deps.paths()
    const none: IndexCounts = { docs: { total: 0, left: 0 }, images: { total: 0, left: 0 }, skipped: [], bytes: 0 }
    let index = none
    try {
      if (mode !== 'off' && !paths.missing) index = counts(this.deps.data(), paths.searchText)
    } catch (e) {
      this.deps.onError(e)
    }
    const images = this.readsPictures() ? index.images : { total: 0, left: 0 }
    const wait = mode === 'off' ? null : paths.missing ? 'folder' : this.wait
    // 다 읽었으면 기다리는 까닭이 없다
    const moot = (wait === 'battery' || wait === 'away' || wait === 'memory') && !index.docs.left && !images.left
    const read = index.docs.total - index.docs.left + index.images.total - index.images.left
    return { mode, ...index, images, read, wait: moot ? null : wait, kept: mode === 'off' && this.kept }
  }

  /** 상태 알림은 1초에 한 번까지 */
  private send(): void {
    if (this.sendTimer) return
    const wait = Math.max(0, this.sent + 1000 - Date.now())
    this.sendTimer = setTimeout(() => {
      this.sendTimer = null
      this.sent = Date.now()
      this.deps.broadcast(this.state())
    }, wait)
  }

  async shutdown(): Promise<void> {
    await this.halt()
    if (this.sendTimer) clearTimeout(this.sendTimer)
    this.sendTimer = null
  }
}
