/** 켤 때는 아무것도 읽지 않는다. 첫 창이 뜨고 30초 뒤, 또는 처음 물을 때 서비스를 불러온다 */
import type { DataScope } from '../../../shared/api'
import { tr } from '../../../shared/i18n'
import type { FileSearchMode } from '../../../shared/types'
import type { FileSearchDeps, FileSearchService } from './index'
import type { PictureRead, PictureReader } from './ocr'

export const START_AFTER = 30_000
/** 창, 전원, 메모리는 플랫폼이 안다 */
export type FilesHost = Pick<FileSearchDeps, 'busy' | 'onBattery' | 'idleSeconds' | 'room' | 'hearing'> & {
  /** 빌드한 화면의 폴더. 그림을 읽는 화면이 없으면 null */
  ocrDir: string | null
}

export class LazyFileSearch {
  private made: Promise<FileSearchService> | null = null
  private host: FilesHost = { busy: () => false, onBattery: () => false, idleSeconds: () => 0, room: () => 0, ocrDir: null }
  private startAt: number | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private closed = false
  /** 서비스를 만들기 전에 데이터를 닫으려 했다. 만들자마자 멈춘다 */
  private held = false

  constructor(private deps: Omit<FileSearchDeps, keyof FilesHost | 'pictures' | 'reader'>, private mode: () => FileSearchMode = deps.mode) {}

  /** 플랫폼이 뜨자마자 알려 준다. '지금 읽기'는 창을 알리기 전에도 그림을 읽는다 */
  use(host: FilesHost): void {
    this.host = host
  }

  /** 첫 창이 떴다. 30초 뒤부터 스스로 읽는다 */
  watch(): void {
    this.startAt = Date.now() + START_AFTER
    this.timer = setTimeout(() => void this.get().catch(this.deps.onError), START_AFTER)
  }

  get(): Promise<FileSearchService> {
    return (this.made ??= (async () => {
      const [{ FileSearchService }, reader] = await Promise.all([import('./index'), this.reader()])
      const service = new FileSearchService({
        ...this.deps, busy: () => this.host.busy(), onBattery: () => this.host.onBattery(), idleSeconds: () => this.host.idleSeconds(), room: () => this.host.room(), hearing: () => this.host.hearing?.() ?? false,
        pictures: () => this.host.ocrDir !== null,
        reader
      })
      // 창이 뜨기 전이나 30초 전에 물었으면 읽기는 그때까지 기다린다. 창을 알리지 않는 곳(시험)에서는 '지금 읽기'로만 읽는다
      if (this.startAt !== null && !this.closed) await service.start(Math.max(0, this.startAt - Date.now()))
      if (this.held) await service.halt()
      return service
    })())
  }

  /** 그림을 읽는 창은 하나다. 첨부를 읽는 일과 찍은 그림을 읽는 일이 나누어 쓴다 */
  private shared: PictureReader | null = null
  private async reader(): Promise<PictureReader> {
    const { PictureReader } = await import('./ocr')
    return (this.shared ??= new PictureReader(async () => (await import('./ocr-window')).openOcrPage(this.host.ocrDir!)))
  }
  /** 찍은 그림의 글자. 색인에 적지 않고, 첨부 찾기를 꺼 두어도 읽는다. 그만두었으면 null */
  async readPicture(png: Uint8Array, stopped: () => boolean): Promise<PictureRead | null> {
    if (this.host.ocrDir === null) throw new Error(tr('이 버전에는 그림의 글자를 읽는 기능이 없습니다.'))
    try {
      return await (await this.reader()).readFirst(png, stopped)
    } catch (e) {
      // 읽는 창을 열지 못했다
      this.deps.onError(e)
      return { state: 'retry', lines: [], cut: false }
    }
  }

  changed(scope: DataScope): void {
    // 다시 열린 데이터
    if (scope === 'all') this.held = false
    // 끄면 30초를 기다리지 않고 바로 지운다
    if (!this.made && (scope !== 'settings' || this.closed || this.mode() !== 'off')) return
    void this.get().then((s) => s.changed(scope)).catch(this.deps.onError)
  }

  async halt(): Promise<void> {
    this.held = true
    if (this.made) await (await this.made).halt()
  }

  async shutdown(): Promise<void> {
    this.closed = true
    if (this.timer) clearTimeout(this.timer)
    if (this.made) await (await this.made).shutdown()
    this.shared?.shut()
  }
}
