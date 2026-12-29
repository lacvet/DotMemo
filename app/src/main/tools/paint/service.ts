/** 편집 창을 열고, 만든 그림을 기록과 파일과 클립보드로 내보낸다 */
import { basename } from 'node:path'
import { firstFinish, type Finish, keepFinish, type ToolFrom } from '../../../shared/tools/alone'
import { type AddRequest, type Bytes, DRAFT_LEFT, type Handed, type Marks, MAX_PICTURE, type PaintInbox, type Picked, type Piece, type Put, type PutRequest, type RecentPicture, type Spot } from '../../../shared/tools/paint'
import type { Place } from '../../../shared/tools/place'
import { firstKey, TOOL_TABLE } from '../../../shared/tools/registry'
import { stamp } from '../../services/data/files'
import { places } from '../common/attach'
import { EditorWindow } from '../common/editor-window'
import type { PictureJob, ToolHost } from '../common/host'
import { said } from '../common/said'
import type { PaintAdapter } from './adapter'
import { Arrivals } from './arrivals'
import { Drafts } from './drafts'
import { add, editedName, homeOf, kindOf, put, store } from './put'
import { Sources } from './sources'
import { tr, trLater } from '../../../shared/i18n'

const bytesOf = (b: unknown): Bytes => {
  if (!(b instanceof Uint8Array) || !b.byteLength) throw new Error(tr('그림을 받지 못했습니다. 다시 저장해 주세요.'))
  return b as Bytes
}
function pieceOf({ x, y, w, h }: Piece): Piece {
  if (![x, y, w, h].every(Number.isInteger) || w < 1 || h < 1) throw new Error(tr('자를 자리를 알 수 없습니다. 먼저 저장하고 다시 여세요.'))
  return { x, y, w, h }
}
const FIRST = firstKey('paint')
const OPENS = TOOL_TABLE.paint.alone?.opens?.extensions ?? []
/** 창이 잇달아 이만큼 죽으면 저절로 다시 열지 않는다 */
const DEAD = 2
const AGAIN = trLater('그림 편집이 갑자기 꺼져 다시 열었습니다.')
/** 첫 화면에 보일 최근 그림의 수 */
const RECENT = 12
const EXTENSION = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
const madeName = (now = new Date()): string => tr('그림_{stamp}', { stamp: stamp(now) })

export class PaintService {
  readonly window: EditorWindow
  readonly drafts: Drafts
  private readonly sources = new Sources()
  private readonly arrivals = new Arrivals()
  /** 창이 아직 가져가지 않은 것 */
  private resume: string[] = []
  private failed: string[] = []
  /** 읽는 중인 파일의 수 */
  private coming = 0
  /** 본문의 '/' 메뉴가 기다리는 자리. 넣었으면 그 첨부로, 그만두면 null로 꼭 한 번 답한다 */
  private readonly intos = new Map<number, NonNullable<PictureJob['into']>>()
  private seq = 0
  /** 최근 그림의 번호와 자리 */
  private readonly shelf = new Map<number, string>()
  /** 어디서 켰는지. 첫 단추를 켠 곳마다 따로 기억한다 */
  private from: ToolFrom | undefined
  /** 창이 뜨면 바로 시작할 일 */
  private job: string | null = null
  /** 잇달아 죽은 창의 수. 창이 그림을 가져가면 0이 된다 */
  private dead = 0
  /** 앱이 끝나기를 기다린다 */
  private waiting: ((why: string | null) => void) | null = null

  constructor(private host: ToolHost, private os: PaintAdapter, quiet: boolean) {
    this.drafts = new Drafts(host)
    this.window = new EditorWindow({
      open: (o) => {
        const win = host.openWindow('editor', { keep: true, ...o })
        this.drafts.opened()
        return win
      },
      quiet, quitting: host.isQuitting, locked: host.isLocked, closed: () => this.closed()
    })
    // 잠긴 화면 위에 그림이 보이지 않게 하고, 적던 것을 마저 적는다. 잠금을 풀면 창이 다시 보이기를 청한다(reveal)
    host.onLock((now) => {
      this.window.hide(now)
      return now ? null : this.finish()
    })
    host.onQuit(() => this.finish())
  }
  private closed(): void {
    this.resume = []
    this.job = null
    // 창이 받아 두지 못한 그림은 다시 연다. 닫을 때(close)는 남은 것이 없으므로 화면이 갑자기 꺼진 때뿐이다
    if (this.host.isQuitting()) this.arrivals.clear()
    this.failed.push(...this.arrivals.back().map((name) => tr('‘{name}’을 여는 동안 그림 편집이 두 번 꺼져 열지 않았습니다.', { name })))
    for (const id of [...this.intos.keys()]) if (!this.arrivals.has(id)) this.letGo(id)
    this.sources.clear()
    this.shelf.clear()
    void this.drafts.letGo()
    this.dead++
    // 끝내려던 것이면 까닭이 끝낼지 묻는 창에 보인다. 잠그던 것이면 아무도 까닭을 보지 않는다
    const asked = this.waiting !== null && !this.window.locking && !this.host.isLocked()
    this.finished([...this.failed.filter((x) => x !== tr(AGAIN)), this.left()].filter(Boolean).join('\n') || null)
    if (!this.host.isQuitting()) this.again(asked)
  }
  /** 남은 그림이나 알릴 것이 있으면 창을 다시 연다. 창이 읽지도 못하고 거듭 죽으면 그만두고 창 밖으로 알린다 */
  private again(asked: boolean): void {
    const { only } = this.arrivals
    if (!only && !this.failed.length) return
    if (this.dead < DEAD) {
      if (only) this.failed.push(tr(AGAIN))
      this.window.show()
      return
    }
    if (asked) return
    const left = only ? [tr('그림 편집을 열지 못했습니다. 넘겨받은 그림 {only}장은 앱을 끄기 전까지 남아 있습니다. 그림 편집을 다시 켜 보세요.', { only })] : []
    this.host.tell([...this.failed.splice(0).filter((x) => x !== tr(AGAIN)), ...left].join('\n'))
  }
  /** 화면이 물을 것을 다 묻고 닫는다. 묻는 사이에 온 그림이 있으면 그대로 두고 연다 */
  close = (): void => {
    if (this.arrivals.any) {
      this.window.tell()
      return
    }
    // 닫는 사이에 온 알림 때문에 창을 다시 열지 않는다
    this.failed = []
    this.window.close()
  }

  // ── 열기 ──
  start = async (from?: ToolFrom, job?: string): Promise<void> => {
    if (this.host.isLocked()) return this.host.showMain()
    this.from = from
    this.job = typeof job === 'string' ? job : null
    const { files, work, pictures } = this.host.received()
    for (const p of pictures) this.take(p)
    if (work) this.resume.push(work)
    // 창을 만드는 동안 파일을 읽는다
    const reading = this.bring(files)
    this.window.show()
    await reading
  }
  /** 다른 도구가 넘긴 그림 */
  private take({ png, layers, into }: PictureJob): void {
    const id = ++this.seq
    if (into) this.intos.set(id, into)
    this.arrivals.add(id, { name: `${madeName()}.png`, bytes: png, layers, crop: null, home: null, spot: null, into: into && { id, place: into.place }, fresh: true })
  }
  private async read(path: string): Promise<Handed> {
    const { spot, bytes, moving } = await this.sources.read(path)
    if (moving) this.failed.push(tr('‘{name}’은 움직이는 그림이라 첫 장만 열었습니다. 원래 파일은 바꾸지 않습니다.', { name: spot.name }))
    return { name: basename(path), bytes, layers: null, crop: null, home: null, spot, into: null, fresh: false }
  }
  /** 창에서 고른 파일. 자리를 이쪽이 알아야 나중에 그 파일에 저장할 수 있다 */
  pick = async (): Promise<Picked> => {
    const win = this.window.window
    const got = win ? await Promise.allSettled((await this.os.pick(win, OPENS)).map((p) => this.read(p))) : []
    return {
      pictures: got.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])),
      failed: this.failed.splice(0).concat(got.flatMap((x) => (x.status === 'rejected' ? [x.reason instanceof Error ? x.reason.message : String(x.reason)] : [])))
    }
  }
  private async bring(files: readonly string[]): Promise<void> {
    this.coming += files.length
    for (const path of files) {
      try {
        this.arrivals.add(++this.seq, await this.read(path))
      } catch (e) {
        this.failed.push(e instanceof Error ? e.message : String(e))
      }
      this.coming--
      this.window.tell()
    }
  }
  edit = async (ref: string, entryId: string, nth: number, given?: Marks): Promise<void> => {
    if (this.host.core.entries.require(entryId).isLocked) throw new Error(tr('편집을 막아 둔 기록입니다.'))
    const got = await homeOf(this.host.pictures, ref, entryId, this.host.core, nth, false)
    const marks = given?.layers ? bytesOf(given.layers) : null
    const crop = given?.crop ? pieceOf(given.crop) : null
    if (marks && marks.byteLength > MAX_PICTURE) throw new Error(tr('주석이 너무 커서 넘기지 못했습니다. 먼저 저장하세요.'))
    this.arrivals.add(++this.seq, {
      name: got.home.fileName, bytes: given?.base ? bytesOf(given.base) : got.bytes, layers: given ? marks : got.layers, crop,
      home: given && !given.whole ? { ...got.home, own: false } : got.home, spot: null, into: null, fresh: !!given
    })
    if (!this.window.window) this.from = undefined
    // 그사이 잠겼으면 창은 잠금을 푼 뒤에 보인다
    this.window.show()
    if (this.host.isLocked()) this.host.showMain()
  }
  /** 잠긴 동안에는 부를 수 없다 */
  inbox = (): PaintInbox => {
    // 던질 수 있는 것부터 한다. 가져간 뒤에 던지면 그림이 창에 닿지 않는다
    const first = firstFinish(this.host.core.settings.get(FIRST) ?? '', this.from)
    const shoots = !this.host.isOff('capture')
    this.window.late()
    this.dead = 0
    return {
      closing: this.window.takeAsked(), quitting: this.waiting !== null, pictures: this.arrivals.take(), resume: this.resume.splice(0),
      coming: this.coming > 0, failed: this.failed.splice(0), first, job: this.takeJob(), shoots
    }
  }
  private takeJob(): string | null {
    const { job } = this
    this.job = null
    return job
  }
  got = (ids: unknown): void => {
    if (Array.isArray(ids)) this.arrivals.got(ids)
    if (this.arrivals.more) this.window.tell()
  }

  // ── 끝내기 ──
  /** 이어 하기를 다 적었다. 못 적었으면 까닭이 온다 */
  finished = (why: string | null = null): void => {
    this.waiting?.(why === null ? null : String(why))
    this.waiting = null
  }
  private async finish(): Promise<string | null> {
    await this.sources.rest()
    // 잠긴 동안에는 적을 수 없다. 잠그기 전까지 받아 둔 것은 이미 적혀 있다
    if (this.host.isLocked()) return this.left()
    if (!this.window.window) {
      if (!this.arrivals.only) return null
      // 창을 열지 못해 남은 그림이 있다. 한 번 더 열어 이어 하기에 적는다
      this.window.show()
    }
    const why = await new Promise<string | null>((done) => {
      this.waiting = done
      this.window.tell()
    })
    return why ?? this.left()
  }
  private left(): string | null {
    const { only } = this.arrivals
    return only ? tr('그림 편집이 넘겨받은 그림 {only}장을 아직 열지 못했습니다.', { only }) : null
  }

  // ── 내보내기 ──
  paste = (): Promise<Bytes | null> => this.os.paste()
  copy = async (png: unknown): Promise<void> => {
    await this.os.copy(bytesOf(png))
  }
  /** 다음에 같은 곳에서 켰을 때의 첫 단추로 삼는다 */
  private keepFirst(chosen: Finish): void {
    const { settings } = this.host.core
    settings.setMany({ [FIRST]: keepFinish(settings.get(FIRST) ?? '', this.from, chosen) })
  }
  private fileName(name: unknown, picture: Bytes): string {
    const format = kindOf(picture)
    if (!format) throw new Error(tr('그림을 만들지 못했습니다. 다시 저장해 주세요.'))
    // 연 파일의 이름은 '_편집'을 붙여 이어받고, 새로 만든 그림은 날짜와 시각으로 짓는다
    return typeof name === 'string' && name ? editedName(name, format) : `${madeName()}.${EXTENSION[format]}`
  }
  save = async (name: unknown, picture: unknown): Promise<Spot> => {
    const bytes = bytesOf(picture)
    const path = await this.host.saveFile(this.fileName(name, bytes), bytes)
    this.keepFirst('file')
    return this.sources.made(path)
  }
  saveAs = async (name: unknown, picture: unknown): Promise<Spot | null> => {
    const bytes = bytesOf(picture)
    const path = await said(this.host.saveAs(this.window.window, this.fileName(name, bytes), bytes))
    return path === null ? null : this.sources.made(path)
  }
  saveOver = async (spot: number, picture: unknown): Promise<void> => {
    const bytes = bytesOf(picture)
    const format = kindOf(bytes)
    if (!format) throw new Error(tr('그림을 만들지 못했습니다. 다시 저장해 주세요.'))
    await this.sources.write(spot, bytes, format)
  }
  showSaved = (spot: number): void => this.host.showFile(this.sources.pathOf(spot))

  // ── 최근 그림 ──
  /** 화면에는 자리를 주지 않고 번호로만 말한다 */
  recents = (): RecentPicture[] => {
    const old = new Map([...this.shelf].map(([id, path]) => [path, id]))
    const list = this.host.works().filter((w) => w.path && !w.lost).slice(0, RECENT)
    return list.map(({ title, path, at }) => {
      const id = old.get(path!) ?? ++this.seq
      this.shelf.set(id, path!)
      return { id, name: title, at: Date.parse(at) }
    })
  }
  private onShelf(id: number): string {
    const path = this.shelf.get(id)
    if (!path || this.host.isLocked()) throw new Error(tr('파일을 찾을 수 없습니다. 옮겼거나 지운 것 같습니다.'))
    return path
  }
  recentPicture = async (id: number): Promise<string | null> => this.os.small(this.onShelf(id))
  openRecent = async (id: number): Promise<void> => {
    await this.bring([this.onShelf(id)])
  }

  // ── 기록에 넣기 ──
  put = (r: PutRequest): Promise<Put> => this.keep(r, () => put(this.host.core, this.host.pictures, r), r.home.ref)
  add = (r: AddRequest): Promise<Put> => this.keep(r, async () => {
    const { core, pictures } = this.host
    if (r.to.type !== 'here') {
      const done = await add(core, pictures, r, r.to)
      this.keepFirst('journal')
      return done
    }
    const into = this.intos.get(r.to.into)
    if (!into) throw new Error(tr('넣을 자리를 찾지 못했습니다. 다른 곳에 붙이세요.'))
    const a = store(core, into.place.id, r)
    this.intos.delete(r.to.into)
    into.done(a)
    this.host.showMain()
    return { home: (await homeOf(pictures, a.ref, into.place.id, core, 0, true)).home, notes: [] }
  })
  letGo = (into: number): void => {
    this.intos.get(into)?.done(null)
    this.intos.delete(into)
  }
  /** 가리기 전의 그림이 든 이어 하기 파일까지 지워야 저장이 끝난다 */
  private async keep({ picture, drafts }: PutRequest | AddRequest, work: () => Promise<Put>, was?: string): Promise<Put> {
    bytesOf(picture)
    // 그 기록을 고치던 중이면 먼저 저장해야 본문에 그림을 넣을 때 부딪히지 않는다
    const error = await this.host.flush()
    if (error) throw new Error(tr('편집 중인 기록을 저장하지 못해 그림을 넣지 않았습니다. {error}', { error }))
    const done = await work()
    // 고쳐서 새로 붙였으면 최근 작업에는 새 그림만 남긴다
    this.host.keepAttached(done.home, was)
    for (const id of drafts) {
      await this.drafts.drop(id).catch((e: unknown) => {
        console.error('이어 하기 파일을 지우지 못했습니다', e)
        done.notes.push(tr(DRAFT_LEFT))
      })
    }
    return done
  }
  places = (query: string): Place[] => places(this.host.core, String(query))
  openEntry = (id: string): void => {
    this.host.showMain('open_entry', this.host.core.entries.require(id).id)
  }
}
