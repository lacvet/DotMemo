/** 시험용 클립보드와 열쇠 감싸기. 진짜 클립보드와 키체인을 건드리지 않고, 무엇을 읽었는지 적어 둔다 */
import type { ClipOut, ClipSource, Picture } from '../../../shared/tools/clips'
import type { KeyGuard } from './vault'

export interface FakeData {
  /** 주지 않으면 담은 것에 맞춘다 */
  formats?: string[]
  text?: string
  html?: string
  picture?: Picture
  uris?: string
  /** 표시의 형식 이름마다 값 */
  flags?: Record<string, number[]>
}

export class FakeClipboard implements ClipSource {
  /** 부른 것의 차례 */
  calls: string[] = []
  /** 다시 넣기로 적은 것 */
  written: ClipOut[] = []
  /** 내용을 읽는 순간 알림 없이 이것으로 바뀐다 */
  private next: FakeData | null = null
  /** 맥의 알림처럼, 들여다본 뒤에 바뀐 것만 한 번 알린다 */
  private armed = false
  constructor(private data: FakeData = {}) {}
  /** 형식을 한 번 들여다본다. 내용은 읽지 않아 calls에 적지 않는다 */
  peek(): void { this.armed = true }
  /** 바뀌었을 때 알림이 가는지. 한 번 가면 다시 들여다볼 때까지 가지 않는다 */
  notifies(): boolean {
    const armed = this.armed
    this.armed = false
    return armed
  }
  set(data: FakeData): void {
    this.data = data
    this.next = null
    this.calls = []
  }
  whileReading(data: FakeData): void { this.next = data }
  /** 진짜처럼 적은 글이 담긴다. 그림은 크기를 알 수 없어 시험이 담는다 */
  async write(out: ClipOut): Promise<void> {
    this.written.push(out)
    if (out.text !== undefined) this.data = { text: out.text, ...(out.html === undefined ? {} : { html: out.html }) }
  }
  private read(call: string): FakeData {
    this.calls.push(call)
    this.data = this.next ?? this.data
    this.next = null
    return this.data
  }
  async formats(): Promise<string[]> {
    this.calls.push('formats')
    const d = this.data
    return d.formats ?? [...(d.text === undefined ? [] : ['text/plain']), ...(d.html === undefined ? [] : ['text/html']), ...(d.picture ? ['image/png'] : [])]
  }
  async uris(): Promise<string> {
    this.calls.push('uris')
    return this.data.uris ?? ''
  }
  async flag(format: string): Promise<Uint8Array> {
    this.calls.push('flag')
    return new Uint8Array(this.data.flags?.[format] ?? [])
  }
  async text(): Promise<string> {
    return this.read('text').text ?? ''
  }
  async html(): Promise<string> {
    return this.read('html').html ?? ''
  }
  async image(): Promise<Picture | undefined> {
    return this.read('image').picture
  }
}

export interface FakeClips {
  clipboard: FakeClipboard
  /** false면 암호를 쓸 수 없는 컴퓨터를 흉내 낸다 */
  canKeep: boolean
}
/** SNOTION_E2E=1일 때만 쓴다. 시험은 globalThis.__snotionClips로 담는 것을 정한다 */
export function pretend(): FakeClips & { guard: KeyGuard } {
  const place = globalThis as { __snotionClips?: FakeClips }
  const s = (place.__snotionClips ??= { clipboard: new FakeClipboard(), canKeep: true })
  const guard: KeyGuard = {
    available: async () => s.canKeep,
    wrap: async (plain) => Buffer.from(`test:${[...plain].reverse().join('')}`),
    unwrap: async (data) => ({ value: [...data.toString().slice(5)].reverse().join(''), rewrap: false })
  }
  return { clipboard: s.clipboard, get canKeep() { return s.canKeep }, guard }
}
