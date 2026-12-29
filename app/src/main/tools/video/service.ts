/** 편집 창을 열고, 프로젝트와 원본과 만든 영상의 파일을 맡는다. 영상을 풀고 그리는 일은 창의 작업자가 한다 */
import { stat, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { firstFinish, type Finish, keepFinish, type ToolFrom } from '../../../shared/tools/alone'
import { textOf } from '../../../shared/tools/captions'
import type { AttachTo, Place } from '../../../shared/tools/place'
import { firstKey } from '../../../shared/tools/registry'
import type { Bytes, Given, Light, Made, Opened, ProjectInfo, Put, Taken, VideoInbox } from '../../../shared/tools/video'
import { type Project, readProject, SECOND } from '../../../shared/tools/video-project'
import { plainName } from '../../platform/new-file'
import { places } from '../common/attach'
import { EditorWindow } from '../common/editor-window'
import type { ToolHost } from '../common/host'
import type { MediaFiles } from '../common/media-files'
import { said } from '../common/said'
import { attach, attachFile } from '../common/video-attach'
import type { VideoAdapter } from './adapter'
import { Leftovers } from './leftovers'
import { Lights } from './lights'
import { Outs } from './outs'
import { Projects } from './projects'
import { Sources } from './sources'
import { tr, trLater } from '../../../shared/i18n'
import { atTime } from '../../../shared/i18n/dates'

const FIRST = firstKey('video')
/** 창이 잇달아 이만큼 죽으면 저절로 다시 열지 않는다 */
const DEAD = 2
const AGAIN = trLater('동영상 편집이 갑자기 꺼져 다시 열었습니다. 마지막으로 저장한 데부터 이어집니다.')
const BUSY = trLater('동영상을 만드는 중입니다. 지금 끝내면 만들던 파일은 남지 않습니다. 프로젝트는 저장되어 있습니다.')
const BUSY_MOVING = trLater('동영상을 만드는 중입니다. 다 만들거나 그만둔 뒤에 하세요.')
const HALF = trLater('잠그기 전에 고친 것을 다 저장하지 못했습니다.')
/** 데이터 폴더 옮기기가 그만두어졌는지 보는 간격 (ms) */
const LOOK = 500
const MOVING = trLater('데이터 폴더를 옮기는 중입니다. 앱이 다시 켜진 뒤에 하세요.')
/** 느린 공유 폴더 때문에 목록이 늦어지지 않게 한다 */
const PATIENCE = 800
/** 창을 연 뒤 이만큼 있다가 쓰지 않는 미리 보기 파일을 치운다. 여는 것을 늦추지 않는다 (ms) */
const SWEEP = 20_000
const MOST_CAPTIONS = 5 * 1024 * 1024
const bytesOf = (b: unknown): Bytes => {
  if (!(b instanceof Uint8Array) || !b.byteLength) throw new Error(tr('내용을 받지 못했습니다.'))
  return b as Bytes
}
/** 창이 적어 달라는 것이 모양에 맞는지. 맞지 않는 것을 적으면 다시 열 수 없으므로, 앞서 저장한 것을 그대로 둔다 */
function checked(json: string): Project {
  try {
    return readProject(json)
  } catch (e) {
    console.error('적을 수 없는 프로젝트입니다', e)
    throw new Error(tr('방금 고친 것을 저장할 수 없습니다. 되돌리기(Ctrl+Z)를 누르면 다시 저장합니다.'), { cause: e })
  }
}
const wordsOf = (long: number): string => {
  const s = Math.round(long / SECOND)
  return s < 60 ? tr('{s}초', { s }) : s % 60 ? tr('{m}분 {s}초', { m: Math.floor(s / 60), s: s % 60 }) : tr('{m}분', { m: Math.floor(s / 60) })
}
export class VideoService {
  readonly window: EditorWindow
  private readonly sources: Sources
  private readonly outs: Outs
  private readonly projects: Projects
  /** 창이 아직 프로젝트에 넣지 않은 파일의 자리 */
  private arrived: string[] = []
  /** 그 가운데 창에 건넨 수. 창이 넣었다고 할 때까지 들고 있다 */
  private handed = 0
  /** 그 파일을 열고 바로 할 일 */
  private job: string | null = null
  private work: string | null = null
  /** 지금 고치는 프로젝트. 창이 죽으면 이것을 다시 연다 */
  private current: string | null = null
  private failed: string[] = []
  private from: ToolFrom | undefined
  private dead = 0
  /** 스스로 닫는 중이다. 아니면 창이 죽은 것이다 */
  private leaving = false
  private waiting: ((why: string | null) => void) | null = null
  /** 마지막 저장이 실패한 까닭. 잠긴 동안에는 창에 물을 수 없어 여기에 적어 둔다 */
  private unsaved: string | null = null
  /** 데이터 폴더를 곧 바꾼다. 창은 고치지 못한다 */
  private moving = false
  /** 마지막으로 적었다. 더 적으면 옛 폴더에 남아 없어지므로 거절한다 */
  private shut = false
  /** 최근 작업에 마지막으로 적은 이름과 길이 */
  private told = ''
  private sweeping: NodeJS.Timeout | undefined

  constructor(private host: ToolHost, private os: VideoAdapter, private files: MediaFiles, dir: () => string, private lights: Lights, quiet: boolean) {
    this.sources = new Sources(() => host.core.paths.dataDir)
    files.hold(() => [...this.arrived, ...this.sources.paths()])
    files.onToss(() => void this.sweep())
    this.projects = new Projects(dir)
    const left = new Leftovers(() => join(dir(), 'making.json'))
    this.outs = new Outs(left)
    void left.sweep()
    void files.sweep()
    this.window = new EditorWindow({
      open: (o) => {
        const win = host.openWindow('editor', { keep: true, ...o })
        host.allowFonts(win)
        return win
      }, quiet, quitting: host.isQuitting, locked: host.isLocked, closed: () => this.closed()
    })
    // 잠긴 화면 위에 영상이 보이지 않게 하고, 고치던 것을 마저 적는다. 만들던 영상은 숨긴 채로 이어서 만든다
    host.onLock((now) => {
      this.window.hide(now)
      return now ? null : this.finish()
    })
    host.onQuit((why) => (why === 'move' ? this.beforeMove() : this.finish().then((x) => x ?? (this.outs.busy ? tr(BUSY) : null))))
  }

  // ── 창 ──
  start = async (from?: ToolFrom): Promise<void> => {
    if (this.host.isLocked()) return this.host.showMain()
    this.from = from
    const { files, work, job } = this.host.received()
    // 아무것도 가져오지 않고 켠 것이면 아직 열지 못한 파일의 할 일을 지우지 않는다
    if (files.length || work) this.job = job ?? null
    this.arrived.push(...files)
    if (work) this.work = work
    this.window.show()
  }
  private closed(): void {
    const crashed = !this.leaving && !this.host.isQuitting()
    this.leaving = false
    if (this.host.isQuitting()) this.outs.dropNow()
    void this.outs.stopAll()
    void this.sources.clear().then(this.lights.release).then(() => (this.host.isQuitting() ? undefined : this.sweep()))
    this.unsaved = null
    this.finished(crashed ? tr('동영상 편집이 갑자기 꺼졌습니다. 마지막으로 저장한 데까지 남아 있습니다.') : null)
    if (!crashed) {
      this.current = null
      return
    }
    if (++this.dead < DEAD) {
      this.work ??= this.current
      this.failed.push(tr(AGAIN))
      this.window.show()
    } else {
      this.current = null
      // 넘겨받은 파일 때문에 죽었을 수 있다. 다음에 열 때 또 오지 않게 한다
      this.arrived = []
      this.handed = 0
      this.job = null
      this.host.tell(tr('동영상 편집을 열지 못했습니다. 고치던 것은 저장되어 있습니다. 동영상 편집을 다시 켜 보세요.'))
    }
  }
  close = (): void => {
    // 묻는 사이에 온 파일이 있으면 그대로 두고 연다
    if (this.arrived.length || this.work) {
      this.window.tell()
      return
    }
    this.leaving = true
    this.window.close()
  }
  inbox = async (): Promise<VideoInbox> => {
    clearTimeout(this.sweeping)
    this.sweeping = setTimeout(() => void this.sweep(), SWEEP).unref()
    const first = firstFinish(this.host.core.settings.get(FIRST) ?? '', this.from)
    this.window.late()
    this.handed = this.arrived.length
    const { files, failed } = await this.take(this.arrived)
    const job = files.length ? this.job : null
    const work = this.work
    this.work = null
    return { closing: this.window.takeAsked(), quitting: this.waiting !== null, moving: this.moving, files, job, work, failed: [...this.failed.splice(0), ...failed], first }
  }
  got = (): void => {
    this.arrived.splice(0, this.handed)
    this.handed = 0
    if (!this.arrived.length) this.job = null
    this.dead = 0
    if (this.arrived.length) this.window.tell()
  }
  finished = (why: string | null = null): void => {
    this.waiting?.(why === null ? null : String(why))
    this.waiting = null
  }
  /** 창에 마저 적으라고 하고 기다린다 */
  private async finish(): Promise<string | null> {
    if (!this.window.window || this.host.isLocked()) {
      await this.projects.rest()
      return this.unsaved ?? (this.window.window && this.waiting ? tr(HALF) : null)
    }
    const why = await new Promise<string | null>((done) => {
      this.waiting = done
      this.window.tell()
    })
    await this.projects.rest()
    return why
  }

  /** 데이터 폴더를 옮기기 전에 두 번 온다. 옮기는 중에 온 것이 마지막이다. 그 뒤에 고친 것은 새 폴더에 가지 않으므로 창을 막는다 */
  private async beforeMove(): Promise<string | null> {
    const last = this.host.isMoving()
    if (last && !this.moving) {
      this.moving = true
      const look = setInterval(() => {
        if (this.host.isMoving()) return
        // 옮기지 못했다. 이어서 고친다
        clearInterval(look)
        this.moving = this.shut = false
        this.window.tell()
      }, LOOK)
      look.unref()
    }
    const why = (await this.finish()) ?? (this.outs.busy ? tr(BUSY_MOVING) : null)
    if (last && why === null) this.shut = true
    return why
  }

  canRecord = (): boolean => this.host.opener('record') !== null
  /** 편집 창이 함께 찍히지 않게 비킨다. 끝 카드의 '편집하기'를 누르면 찍은 것과 함께 돌아온다 */
  record = (): void => {
    const open = this.host.opener('record')
    if (!open) throw new Error(tr('이 컴퓨터에서는 화면 녹화를 쓸 수 없습니다.'))
    this.window.aside()
    open()
  }

  // ── 원본 ──
  private async take(paths: readonly string[]): Promise<Taken> {
    const got = await Promise.allSettled(paths.map((p) => this.sources.take(p)))
    return {
      files: got.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])),
      failed: got.flatMap((x) => (x.status === 'rejected' ? [x.reason instanceof Error ? x.reason.message : String(x.reason)] : []))
    }
  }
  private get owner() {
    const win = this.window.window
    if (!win) throw new Error(tr('편집 창이 없습니다.'))
    return win
  }
  pick = async (): Promise<Taken> => this.take(await this.os.pick(this.owner, 'media'))
  drop = (paths: unknown): Promise<Taken> => this.take(Array.isArray(paths) ? paths.filter((p): p is string => typeof p === 'string' && p !== '') : [])
  read = (source: string, from: number, to: number): Promise<Bytes> => (Lights.is(source) ? said(this.lights.read(source, from, to)) : this.sources.read(source, from, to))
  relink = async (source: string): Promise<{ given: Given; same: boolean; also: Given[] } | null> => {
    const [path] = await this.os.pick(this.owner, 'one')
    if (!path) return null
    const { given, same } = await this.sources.relink(source, path)
    return { given, same, also: await this.sources.nearby(this.sources.folderOf(given.source), this.sources.ids().filter((id) => id !== source)) }
  }
  renew = (source: string): Promise<Given> => this.sources.renew(source)

  // ── 미리 보기 파일 ──
  light = async (source: string): Promise<Light | null> => {
    const print = await this.sources.sameAs(source)
    return print === null ? null : this.lights.find(print)
  }
  makeLight = async (source: string): Promise<number | null> => {
    const print = await this.sources.sameAs(source)
    return print === null ? null : said(this.outs.toLight(this.lights, print))
  }
  tossLight = async (source: string): Promise<void> => {
    const spot = this.sources.spot(source)
    if (spot) await this.lights.toss(spot.print)
  }
  /** 쓰는 프로젝트가 없거나 원본을 지운 것을 치운다. 지운 녹화의 모습이 남지 않게 한다 */
  private sweep = async (): Promise<void> => {
    try {
      const spots = (await this.projects.list()).flatMap((x) => Object.values(x.stored?.places ?? {}))
      const used = await Promise.all(spots.map(async (x) => ((await this.sources.isGone(x)) ? [] : [x.print])))
      await this.lights.sweep(new Set([...used.flat(), ...this.sources.prints()]))
    } catch (e) {
      console.warn('미리 보기 파일을 치우지 못했습니다', e)
    }
  }

  // ── 프로젝트 ──
  list = async (): Promise<ProjectInfo[]> => Promise.all((await this.projects.list()).map(async ({ id, at, stored, state }) => {
    if (!stored) return { id, at, state, name: tr('읽지 못한 프로젝트'), long: 0, lost: 0 }
    if (state === 'newer') return { id, at, state, name: String((JSON.parse(stored.project) as { name?: unknown }).name ?? ''), long: 0, lost: 0 }
    const spots = Object.values(stored.places)
    const looked = Promise.all(spots.map((s) => this.sources.has(s).then((ok) => (ok ? 0 : 1))))
    const lost = await Promise.race([looked, new Promise<number[]>((done) => setTimeout(() => done([]), PATIENCE))])
    return { id, at, state, name: readProject(stored.project).name, long: stored.long, lost: lost.reduce((n, x) => n + x, 0) }
  }))
  count = (): Promise<number> => this.projects.count()
  thumb = async (id: string): Promise<string | null> => {
    const got = await this.projects.picture(id)
    return got && `data:image/jpeg;base64,${got.toString('base64')}`
  }
  begin = async (keep: unknown): Promise<string> => {
    if (this.host.isMoving()) throw new Error(tr(MOVING))
    await this.sources.clear(Array.isArray(keep) ? keep : [])
    await this.lights.release()
    this.told = ''
    this.unsaved = null
    this.current = this.projects.begin()
    return this.current
  }
  open = async (id: string): Promise<Opened> => {
    let got: Awaited<ReturnType<Projects['open']>>
    try {
      got = await said(this.projects.open(id))
    } catch (e) {
      if (!(await this.projects.has(id).catch(() => false))) this.host.dropWork(id)
      throw e
    }
    await this.sources.clear()
    await this.lights.release()
    this.told = ''
    this.unsaved = null
    this.current = id
    const { stored, at } = got
    const sources = await Promise.all(Object.entries(stored.places).map(async ([source, spot]) => {
      const state = await this.sources.restore(source, spot)
      return { ...this.sources.given(source), state }
    }))
    return { id, json: stored.project, sources, recovered: at === null ? null : atTime(new Date(at), { dateStyle: 'long', timeStyle: 'short' }) }
  }
  save = async (id: string, json: string, long: number): Promise<void> => {
    try {
      await this.put(id, json, long)
      this.unsaved = null
    } catch (e) {
      this.unsaved = e instanceof Error ? e.message : String(e)
      throw e
    }
  }
  private async put(id: string, json: string, long: number): Promise<void> {
    if (this.shut) throw new Error(tr(MOVING))
    const project = checked(String(json))
    const spots = project.sources.map((s) => {
      const spot = this.sources.spot(s.id)
      if (!spot) throw new Error(tr('‘{name}’의 자리를 알 수 없어 저장하지 못했습니다.', { name: s.name }))
      return [s.id, spot] as const
    })
    await said(this.projects.save(id, { project: json, long: Number(long) || 0, places: Object.fromEntries(spots) }))
    this.dead = 0
    const note = wordsOf(Number(long) || 0)
    if (this.told === `${id}${project.name}${note}`) return
    this.told = `${id}${project.name}${note}`
    // 작은 그림은 알리지 않는다. 운영체제가 따로 베껴 두면 가리기 전의 모습이 남을 수 있다
    this.host.keepWork({ key: id, title: project.name, note })
  }
  picture = (id: string, jpeg: unknown): Promise<void> => said(this.projects.draw(id, bytesOf(jpeg)))
  toss = async (id: string): Promise<void> => {
    // 휴지통이 없는 공유 폴더에서는 실패한다. 그때는 지우지 않고 알린다
    await this.projects.toss(id, (path) => this.os.toss(path)).catch(() => { throw new Error(tr('휴지통으로 보내지 못했습니다.')) })
    if (this.current === id) {
      this.current = null
      await this.sources.clear()
    }
    this.host.dropWork(id)
    void this.sweep()
  }
  pickCaptions = async (): Promise<{ name: string; text: string } | null> => {
    const [path] = await this.os.pick(this.owner, 'captions')
    if (!path) return null
    if ((await said(stat(path))).size > MOST_CAPTIONS) throw new Error(tr('자막 파일이 너무 큽니다.'))
    return { name: basename(path), text: textOf(await said(readFile(path))) }
  }

  // ── 내보내기 ──
  make = async (name: string, ask: boolean): Promise<number | null> => {
    const id = await said(this.outs.toHost((writing) => {
      const guarded = async (part: string): Promise<void> => {
        // '다른 이름으로'에서 원본을 고르면 다 만든 뒤에 원본이 없어진다
        if (await this.sources.isSource(part.replace(/\.part$/, ''))) throw new Error(tr('원본 영상과 같은 파일에는 저장할 수 없습니다. 다른 이름을 고르세요.'))
        await writing(part)
      }
      return ask ? this.host.saveAs(this.owner, String(name), guarded) : this.host.saveFile(String(name), guarded)
    }))
    if (id !== null) this.keepFirst('file')
    return id
  }
  makeFor = async (name: string): Promise<number> => {
    if (this.host.isMoving()) throw new Error(tr(MOVING))
    return said(this.outs.toMedia(this.files, plainName(String(name))))
  }
  write = (id: number, at: number, bytes: unknown): Promise<void> => this.outs.write(id, at, bytes)
  check = (id: number, from: number, to: number): Promise<Bytes> => this.outs.check(id, from, to)
  keep = (id: number, bytes: number): Promise<Made> => this.outs.keep(id, bytes)
  stop = (id: number): Promise<void> => this.outs.stop(id)
  show = (made: number): void => this.host.showFile(this.outs.of(made).path)
  saveSmall = async (name: string, bytes: unknown): Promise<Made> => {
    const path = await this.host.saveFile(String(name), bytesOf(bytes))
    return this.outs.made({ path, name: null })
  }
  attach = async (made: number, to: Exclude<AttachTo, { type: 'here' }>): Promise<Put> => {
    const { path, name } = this.outs.of(made)
    // 그 기록을 고치던 중이면 먼저 저장해야 덧붙인 것과 부딪히지 않는다
    const error = await this.host.flush()
    if (error) throw new Error(tr('편집 중인 기록을 저장하지 못해 붙이지 않았습니다. {error}', { error }))
    const { core } = this.host
    const done = await (name === null ? attachFile(core, path, to, tr('동영상')) : attach(core, this.files, name, to, tr('동영상')))
    this.keepFirst('journal')
    return done
  }
  /** 다음에 같은 곳에서 켰을 때의 첫 단추로 삼는다 */
  private keepFirst(chosen: Finish): void {
    const { settings } = this.host.core
    settings.setMany({ [FIRST]: keepFinish(settings.get(FIRST) ?? '', this.from, chosen) })
  }
  places = (query: string): Place[] => places(this.host.core, String(query))
  openEntry = (id: string): void => {
    this.host.showMain('open_entry', this.host.core.entries.require(id).id)
  }
}
