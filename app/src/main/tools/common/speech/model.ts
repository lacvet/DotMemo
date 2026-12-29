/** 받아쓰기 파일(모델)을 고르고, 확인하고, 지우기(계획 5절). 앱은 내려받지 않는다. 사용자가 옮겨 온 파일을 고른다 */
import { createHash } from 'node:crypto'
import { createReadStream, rmSync } from 'node:fs'
import { mkdir, open, rename, rm, stat, statfs } from 'node:fs/promises'
import { join } from 'node:path'
import type { BrowserWindow } from 'electron'
import { SPEECH_MODEL, type SpeechModel, type SpeechModelFail } from '../../../../shared/tools/speech'
import type { ToolHost } from '../host'

export interface ModelSpec {
  file: string
  size: number
  sha256: string
}
interface Sink {
  write(bytes: Uint8Array): Promise<unknown>
  sync(): Promise<unknown>
  close(): Promise<unknown>
}
export interface ModelDisk {
  /** 남은 자리(바이트) */
  free(dir: string): Promise<number>
  sink(path: string): Promise<Sink>
}
export const realDisk: ModelDisk = {
  async free(dir) {
    const s = await statfs(dir)
    return s.bavail * s.bsize
  },
  async sink(path) {
    const file = await open(path, 'w')
    return { write: (bytes) => file.writeFile(bytes), sync: () => file.sync(), close: () => file.close() }
  }
}
const full = (e: unknown): boolean => ['ENOSPC', 'EDQUOT'].includes((e as NodeJS.ErrnoException).code ?? '')

/** 가짜 엔진과 가짜 받아쓰기 파일(다른 크기와 해시)은 설치한 앱에 없다. mode가 'real'이면 시험에서도 진짜로 돈다(긴 녹음을 잴 때) */
export const usesPretend = (x: { packaged: boolean; e2e: boolean; mode: string | undefined }): boolean => !x.packaged && x.e2e && x.mode !== 'real'

export class ModelStore {
  /** 복사하는 중이면 복사한 바이트 */
  copied: number | null = null
  /** 'size'면 고른 파일의 크기, 'space'면 남은 자리(바이트) */
  got: number | null = null
  private stopped = false
  private running: Promise<unknown> = Promise.resolve()

  /** dir은 부를 때만 본다. 앱을 켤 때 읽지 않는다. release: 파일을 바꾸거나 지우기 전에 열고 있는 엔진을 닫는다 */
  constructor(
    private readonly dir: () => string,
    private readonly spec: ModelSpec = SPEECH_MODEL,
    private readonly disk: ModelDisk = realDisk,
    public release: () => Promise<void> = async () => {}
  ) {}

  get path(): string {
    return join(this.dir(), this.spec.file)
  }
  get size(): number {
    return this.spec.size
  }
  private get part(): string {
    return `${this.path}.part`
  }

  /** 골라 둔 파일이 있는지. 크기만 본다. 해시는 받아쓰기를 시작할 때마다 엔진 프로세스가 잰다 */
  async ready(): Promise<boolean> {
    // 복사하다 꺼져 남은 조각. 기다리면 그사이 시작한 복사의 조각을 지울 수 있어 바로 지운다
    if (this.copied === null) rmSync(this.part, { force: true })
    return (await stat(this.path).catch(() => null))?.size === this.size
  }

  /** 복사하면서 해시를 재고 맞으면 제 이름으로 바꾼다. 받지 못하면 까닭. 그만두었거나 이미 복사하는 중이면 null */
  install(source: string): Promise<SpeechModelFail | null> {
    if (this.copied !== null) return Promise.resolve(null)
    this.copied = 0
    this.got = null
    this.stopped = false
    const done = this.copy(source).finally(() => (this.copied = null))
    this.running = done
    return done
  }

  private async copy(source: string): Promise<SpeechModelFail | null> {
    let writing = false
    try {
      const got = await stat(source)
      if (!got.isFile() || got.size !== this.size) {
        this.got = got.isFile() ? got.size : 0
        return 'size'
      }
      writing = true
      await mkdir(this.dir(), { recursive: true })
      const free = await this.disk.free(this.dir())
      if (free < this.size) {
        this.got = free
        return 'space'
      }
      const hash = createHash('sha256')
      const sink = await this.disk.sink(this.part)
      try {
        writing = false
        for await (const chunk of createReadStream(source, { highWaterMark: 1 << 18 })) {
          writing = true
          hash.update(chunk as Buffer)
          await sink.write(chunk as Buffer)
          this.copied! += (chunk as Buffer).length
          writing = false
          if (this.stopped) return null
        }
        if (hash.digest('hex') !== this.spec.sha256) return 'hash'
        writing = true
        await sink.sync()
      } finally {
        await sink.close()
      }
      await this.release()
      await rename(this.part, this.path)
      return null
    } catch (e) {
      console.error('받아쓰기 파일 두기', e)
      return full(e) ? 'space' : writing ? 'write' : 'read'
    } finally {
      await rm(this.part, { force: true })
    }
  }

  cancel(): void {
    this.stopped = true
  }

  async remove(): Promise<void> {
    this.cancel()
    await this.release()
    while (this.copied !== null) {
      this.cancel()
      await this.running
    }
    rmSync(this.path, { force: true })
    rmSync(this.part, { force: true })
  }
}

/** 화면이 부르는 것. 회사 정책이 껐으면 고르지 않는다 */
export class SpeechSetup {
  private fail: SpeechModelFail | null = null
  private picking = false

  constructor(
    private readonly host: Pick<ToolHost, 'isOff' | 'policyRead'>,
    private readonly store: ModelStore,
    private readonly pick: (owner: BrowserWindow | null) => Promise<string | null>
  ) {}

  async model(): Promise<SpeechModel> {
    await this.host.policyRead()
    return { off: this.host.isOff('transcribe'), ready: await this.store.ready(), size: this.store.size, copied: this.store.copied, fail: this.fail, ...(this.fail && this.store.got !== null && { got: this.store.got }) }
  }

  async pickModel(owner: BrowserWindow | null): Promise<SpeechModel> {
    const now = await this.model()
    if (now.off || now.copied !== null || this.picking) return now
    this.picking = true
    try {
      const source = await this.pick(owner)
      if (source) {
        this.fail = null
        this.fail = await this.store.install(source)
      }
    } finally {
      this.picking = false
    }
    return this.model()
  }

  cancelModel(): void {
    this.store.cancel()
  }

  async removeModel(): Promise<SpeechModel> {
    await this.store.remove()
    this.fail = null
    return this.model()
  }
}
