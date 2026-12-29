/** 열어 둔 원본. 처음 쓸 때 열고, 그 뒤로는 다시 쓴다 */
import { type MediaFile, openFile } from '../../common/media/reader'
import type { Bytes } from '../../common/media/port'
import { ticks } from '../project/time'
import type { Hear } from './mix'
import type { FileInfo, Probe } from './protocol'
import { tr } from '../../../../../../shared/i18n'

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }
const PIECE = 8 * 1024 * 1024
/** 이보다 큰 그림은 영상에서 차이가 없다 */
const MOST_SIDE = 4096

export class Library {
  private info: Record<string, FileInfo> = {}
  private readonly files = new Map<string, Promise<MediaFile>>()
  private readonly images = new Map<string, Promise<ImageBitmap>>()
  /** 미리 보기 파일. 원본의 번호로 찾는다 */
  private readonly lights = new Map<string, { id: string; file: Promise<MediaFile> }>()
  /** 열리지 않거나 풀리지 않은 미리 보기 파일 */
  private readonly bad = new Set<string>()

  constructor(private read: (source: string, from: number, to: number) => Promise<Bytes>, private soft: () => boolean = () => false, private dimmed: (source: string) => void = () => {}) {}

  /** 다시 이은 원본은 새로 연다 */
  known(files: Record<string, FileInfo>): void {
    for (const [id, f] of Object.entries(files)) if (this.info[id] && this.info[id].bytes !== f.bytes) this.drop(id)
    this.info = { ...this.info, ...files }
  }
  private infoOf(source: string): FileInfo {
    const f = this.info[source]
    if (!f) throw new Error(tr('원본을 찾지 못했습니다.'))
    return f
  }
  file(source: string): Promise<MediaFile> {
    let got = this.files.get(source)
    if (!got) {
      got = (async () => openFile(this.infoOf(source).bytes, (from, to) => this.read(source, from, to), this.soft()))()
      this.files.set(source, got)
      // 잠깐 읽지 못한 것이면 다음에 다시 연다
      got.catch(() => this.files.delete(source))
    }
    return got
  }
  /** 미리 볼 때 쓸 파일. 작은 것이 있으면 그것을, 없으면 원본을 준다. 장마다의 시각은 같다 */
  view(source: string): Promise<MediaFile> {
    const { light } = this.infoOf(source)
    if (!light || this.bad.has(light.id)) return this.file(source)
    const old = this.lights.get(source)
    if (old?.id === light.id) return old.file
    this.unlight(source)
    const file = openFile(light.bytes, (from, to) => this.read(light.id, from, to), this.soft()).catch((e: unknown) => {
      console.warn('미리 보기 파일', e)
      this.dim(source)
      return this.file(source)
    })
    this.lights.set(source, { id: light.id, file })
    return file
  }
  isLight = (source: string): boolean => {
    const { light } = this.infoOf(source)
    return !!light && !this.bad.has(light.id)
  }
  /** 이제부터 원본을 쓴다. 미리 보기 파일을 쓰고 있었으면 true */
  dim(source: string): boolean {
    const light = this.info[source]?.light
    if (!light || this.bad.has(light.id)) return false
    this.bad.add(light.id)
    this.lights.delete(source)
    this.dimmed(source)
    return true
  }
  private unlight(source: string): void {
    const old = this.lights.get(source)
    this.lights.delete(source)
    void old?.file.then((f) => f.close(), () => {})
  }
  image(source: string): Promise<ImageBitmap> {
    let got = this.images.get(source)
    if (!got) {
      got = this.picture(source)
      this.images.set(source, got)
      got.catch(() => this.images.delete(source))
    }
    return got
  }
  private async picture(source: string): Promise<ImageBitmap> {
    const { bytes } = this.infoOf(source)
    const parts: Bytes[] = []
    for (let at = 0; at < bytes; at += PIECE) parts.push(await this.read(source, at, Math.min(bytes, at + PIECE)))
    const head = parts[0] ?? new Uint8Array()
    const type = head[0] === 0x89 ? 'png' : head[0] === 0xff ? 'jpg' : 'webp'
    let made: ImageBitmap
    try {
      made = await createImageBitmap(new Blob(parts, { type: TYPES[type]! }))
    } catch {
      throw new Error(tr('읽을 수 없는 그림입니다.'))
    }
    const k = MOST_SIDE / Math.max(made.width, made.height)
    if (k >= 1) return made
    const small = await createImageBitmap(made, { resizeWidth: Math.round(made.width * k), resizeHeight: Math.round(made.height * k), resizeQuality: 'high' })
    made.close()
    return small
  }
  kindOf = (source: string): FileInfo['kind'] => this.infoOf(source).kind
  async probe(source: string): Promise<Probe> {
    const { kind } = this.infoOf(source)
    if (kind === 'image') {
      const i = await this.image(source)
      return { kind, long: 0, w: i.width, h: i.height, sound: false }
    }
    const f = await this.file(source)
    if (kind === 'video' && !f.width) throw new Error(tr('영상이 들어 있지 않은 파일입니다.'))
    const long = ticks(f.duration)
    if (long < 1) throw new Error(tr('길이가 없는 파일입니다.'))
    return { kind, long, w: f.width, h: f.height, sound: f.sound }
  }
  hear: Hear = async function* (this: Library, source: string, from: number, to: number) {
    yield* (await this.file(source)).sounds(from, to)
  }.bind(this) as Hear
  private drop(source: string): void {
    this.unlight(source)
    void this.files.get(source)?.then((f) => f.close(), () => {})
    void this.images.get(source)?.then((i) => i.close(), () => {})
    this.files.delete(source)
    this.images.delete(source)
  }
  /** 하드웨어로 풀다 실패하면 소프트웨어로 다시 열게 한다 */
  reopen(): void {
    for (const id of [...this.files.keys(), ...this.lights.keys()]) this.drop(id)
  }
  close(): void {
    for (const id of [...this.files.keys(), ...this.lights.keys(), ...this.images.keys()]) this.drop(id)
  }
}
