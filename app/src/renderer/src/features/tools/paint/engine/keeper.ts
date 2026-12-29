/**
 * 이어 하기에 적을 것을 고른다. 손을 놓을 때마다 새로 생긴 타일을 줄여 보내고, 그 타일로 이루어진 문서를 뒤에 적는다.
 * 파일에 쓰는 것은 창을 거쳐 주 프로세스가 한다. 되돌리기 목록의 오래된 타일을 메모리 대신 여기에 두는 일도 맡는다
 */
import { draftOf } from '../file'
import { type Doc, tilesOf } from '../model'
import type { Session } from './session'
import type { Ask } from './state'
import type { Tile } from './tiles'
import { tr } from '../../../../../../shared/i18n'

const MB = 1024 * 1024
/** 쓰지 않는 타일이 이만큼 쌓이면 파일을 다시 쓴다 */
const SLACK = 512 * MB
/** 그림 하나의 이어 하기 파일 */
interface Book {
  /** 적은 타일과 그 크기 */
  told: Map<number, number>
  /** 파일의 크기 */
  size: number
  /** 마지막으로 적은 문서 */
  doc: Doc<Tile> | null
  started: Promise<unknown> | null
  busy: Promise<void> | null
  /** 타일을 내리는 일과 파일을 다시 쓰는 일은 하나씩 한다 */
  turn: Promise<unknown>
  /** 저장하거나 닫는 중이다 */
  held: boolean
  /** 적지 못했다. 저장할 때까지 다시 해 보지 않는다 */
  broken: boolean
}
const blank = (): Book => ({ told: new Map(), size: 0, doc: null, started: null, busy: null, turn: Promise.resolve(), held: false, broken: false })

export class Keeper {
  slack = SLACK
  private books = new Map<Session, Book>()

  constructor(
    private sessions: () => Iterable<Session>, private pack: (c: OffscreenCanvas) => Promise<Blob>, private ask: (a: Ask) => Promise<unknown>,
    /** 적지 못한 까닭을 알린다 */
    private failed: (message: string) => void
  ) {}

  private bookOf(s: Session): Book {
    let b = this.books.get(s)
    if (!b) this.books.set(s, (b = blank()))
    return b
  }
  /** 손을 놓은 때마다 부른다 */
  rest(): void {
    for (const s of this.sessions()) this.keep(s, this.bookOf(s))
  }
  private inTurn<R>(b: Book, work: () => Promise<R>): Promise<R> {
    const next = b.turn.then(work)
    b.turn = next.catch(() => {})
    return next
  }
  private keep(s: Session, b: Book): void {
    if (b.busy || b.held || b.broken) return
    b.busy = this.write(s, b).catch((e: unknown) => this.fail(b, e)).finally(() => { b.busy = null })
  }
  private fail(b: Book, e: unknown): void {
    if (b.broken) return
    b.broken = true
    this.failed(tr('꺼졌을 때 이어서 할 자료를 적지 못했습니다. 지금 저장해 두세요. {why}', { why: e instanceof Error ? e.message : String(e) }))
  }
  private async write(s: Session, b: Book): Promise<void> {
    while (!b.held && b.doc !== s.doc && (b.started || s.changed)) {
      // 저장한 때로 되돌아갔으면 남겨 둘 것이 없다
      if (!s.changed && !s.away) {
        if (await this.inTurn(b, () => this.empty(s, b))) return
        continue
      }
      const { doc } = s
      if (!(await this.tiles(s, b, doc))) continue
      if (b.held) return
      await this.ask({ what: 'state', file: s.id, json: draftOf(doc, (t) => t.id) })
      b.doc = doc
      await this.inTurn(b, () => this.tidy(s, b))
    }
  }
  /** 파일을 지운다. 차례를 기다리는 사이에 고쳤거나 타일을 내려 두었으면 그대로 둔다 */
  private async empty(s: Session, b: Book): Promise<boolean> {
    if (s.changed || s.away) return false
    await this.ask({ what: 'drop', file: s.id })
    Object.assign(b, blank(), { busy: b.busy, turn: b.turn, held: b.held })
    return true
  }
  /** 문서의 타일을 모두 적었는지. 적는 사이에 되돌리고 고쳐 사라진 문서면 false */
  private async tiles(s: Session, b: Book, doc: Doc<Tile>): Promise<boolean> {
    for (const t of tilesOf(doc)) {
      if (b.held) return true
      if (!t.alive) return false
      if (!b.told.has(t.id)) await this.put(s, b, t)
    }
    return true
  }
  private async put(s: Session, b: Book, t: Tile): Promise<void> {
    const bytes = new Uint8Array(await (await t.pack(this.pack)).arrayBuffer())
    await (b.started ??= this.ask({ what: 'start', file: s.id }))
    await this.ask({ what: 'tile', file: s.id, n: t.id, bytes })
    b.told.set(t.id, bytes.byteLength)
    b.size += bytes.byteLength
  }
  /** 되돌리기 목록에서도 사라진 타일이 많이 쌓였으면 뺀다 */
  private async tidy(s: Session, b: Book): Promise<void> {
    // 적는 사이에 되돌리고 고쳤으면, 파일의 마지막 문서는 되돌리기 목록에 없다
    const keep = new Set([...s.cold(), ...(b.doc ? tilesOf(b.doc) : [])].map((t) => t.id).filter((n) => b.told.has(n)))
    const live = [...keep].reduce((n, x) => n + b.told.get(x)!, 0)
    if (b.size - live < this.slack || b.size < live * 2) return
    await this.ask({ what: 'tidy', file: s.id, keep: [...keep] })
    b.told = new Map([...b.told].filter(([n]) => keep.has(n)))
    b.size = live
  }
  /** 줄여 둔 타일을 메모리에서 내린다. 내리지 못했으면 false */
  async shelve(t: Tile): Promise<boolean> {
    const s = [...this.sessions()].find((x) => x.cold().includes(t))
    if (!s) return false
    const b = this.bookOf(s)
    return this.inTurn(b, () => this.shelved(s, b, t))
  }
  private async shelved(s: Session, b: Book, t: Tile): Promise<boolean> {
    if (b.held || b.broken) return false
    try {
      if (!b.told.has(t.id)) await this.put(s, b, t)
    } catch (e) {
      this.fail(b, e)
      return false
    }
    // 적는 사이에 저장하면 파일이 사라진다
    if (b.held || this.books.get(s) !== b) return false
    t.away = async () => new Blob([(await this.ask({ what: 'read', file: s.id, n: t.id })) as Uint8Array<ArrayBuffer>])
    t.packed = null
    return true
  }

  // ── 저장하거나 닫을 때 ──
  /** 앱을 끄기 전에 지금 모습까지 적는다. 끝내면 잃을 그림의 이름을 돌려준다 */
  async finish(): Promise<string[]> {
    this.rest()
    await Promise.all([...this.books.values()].map((b) => b.busy))
    return [...this.books].flatMap(([s, b]) => (b.broken && s.changed ? [s.name] : []))
  }
  /** 적던 것을 마치고 더 적지 않는다 */
  async hold(s: Session): Promise<void> {
    const b = this.bookOf(s)
    b.held = true
    await b.busy
    await b.turn
  }
  release(s: Session): void {
    this.bookOf(s).held = false
    this.rest()
  }
  /** 파일을 지웠다. 다음에 고치면 새 파일에 적는다 */
  forget(s: Session): void {
    this.books.delete(s)
  }
}
