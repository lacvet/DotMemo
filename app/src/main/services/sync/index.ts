/**
 * 두 컴퓨터 맞추기의 켜기·끄기, 주기 실행, 상태. Electron에 의존하지 않는다.
 * 설정은 데이터 폴더가 아니라 앱 프로필에 둔다. 데이터를 복사하거나 복원해도 같은 컴퓨터로 오해하지 않는다.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { mkdir, readdir, realpath, rm } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import type { SyncConflict, SyncJoined, SyncPeer, SyncPlan, SyncRemoval, SyncState } from '../../../shared/types'
import type { Core } from '../../core'
import { isInside } from '../../db/paths'
import { sharedFolder } from '../../platform/shared-folder'
import { snapshotDb } from '../data/backup'
import { stamp } from '../data/files'
import { type Opened, OPENED_DAYS, stampAt } from './edited'
import { SyncEngine, SyncStopped } from './engine'
import { locate, SyncFolder } from './folder'
import type { Released } from './release'
import { SyncStore } from './store'
import { SETTLE } from './tidy'
import { tr, trLater } from '../../../shared/i18n'

const EVERY = 30_000
const SHUTDOWN = 5000
const KEEP_BACKUPS = 3
/** 올리지 못한 변경이 있을 때와 없을 때, 이만큼 맞추지 못하면 알린다 */
const STALLED = 30 * 60_000
const STALLED_IDLE = 24 * 60 * 60_000
/** 켜거나 끊긴 직후에는 드라이브가 곧 이어질 수 있어 기다린다 */
const GRACE = 2 * 60_000
/** 맞춘 때를 파일에 적는 간격 */
const NOTE_EVERY = 10 * 60_000
/** 이보다 오래 맞추지 못했으면 이어서 맞춘 것으로 보지 않는다. 적는 간격보다 길어야 한다 */
const GAP = 15 * 60_000
/** 화면에 늘어놓는 기록 수 */
const LISTED = 20
const RESTORED = trLater('백업을 복원했거나 데이터 폴더를 바꿔서 멈췄습니다. 다시 이으면 이 컴퓨터의 기록과 폴더의 기록을 합칩니다.')

interface Config {
  enabled: boolean
  folder: string
  /** 폴더의 표시 */
  mark: string
  device: string
  /** DB에 적어 둔 값과 같아야 한다. 다르면 다른 DB다 */
  token: string
  /** 마지막으로 쓴 묶음 번호. DB의 번호가 이보다 작으면 예전 DB로 되돌린 것이다 */
  seq: number
  /** 이 컴퓨터가 예전에 쓰던 자리. 새로 맞춘 뒤에 지운다 */
  old: string[]
  /** 마지막으로 맞춘 때와, 그 뒤 처음 실패한 때. 5.12부터 적는다 */
  lastAt?: string
  failedAt?: string
  /** 끊기지 않고 맞추기 시작한 때 */
  since?: string
  /** 앱에서 연 첨부. 열어 둔 채 앱을 다시 켜거나 다시 이어도 잊지 않는다 */
  opened?: [string, { ids: string[]; at: string }][]
}
export interface SyncHost {
  configFile: string
  name: string
  platform: string
  flush(): Promise<unknown>
  changed(s: SyncState): void
  conflict(list: SyncConflict[]): void
  joined(j: SyncJoined): void
  onError?(e: unknown): void
}

const messageOf = (e: unknown): string => {
  const { code, message } = e as NodeJS.ErrnoException
  if (code === 'ENOSPC') return tr('동기화 폴더에 남은 공간이 없습니다.')
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') return tr('동기화 폴더에 쓸 수 없습니다. 폴더의 권한을 확인하세요.')
  return code ? tr('동기화 폴더를 읽거나 쓰지 못했습니다. ({code})', { code }) : message || String(e)
}
/** 빼지 못했으면 그 까닭으로 실패한다 */
const outcome = (r: Released): Omit<SyncRemoval, 'state'> => {
  if (r && 'why' in r) throw new Error(r.why)
  return { loss: r && 'loss' in r ? r.loss : null, stopped: !!r && 'stopped' in r }
}
/** 심볼릭 링크를 푼 경로. 없는 폴더는 있는 데까지만 푼다 */
const real = async (p: string): Promise<string> => realpath(p).catch(async () => (dirname(p) === p ? p : join(await real(dirname(p)), basename(p))))

export class SyncService {
  private config: Config | null
  private readonly store: SyncStore
  private timer: ReturnType<typeof setInterval> | undefined
  private running: Promise<void> | null = null
  private stopping = false
  /** 앱을 끝내는 중 */
  private last = false
  private readonly opened: Opened
  private busy = false
  private error: string | null = null
  private lastAt: string | null = null
  /** 끊기지 않고 맞추기 시작한 때. 설정에 적지 못해도 여기 것이 맞다 */
  private since: string | undefined
  /** 이번에 앱을 켠 뒤 끊기기 시작한 때 */
  private failedAt = 0
  private waiting = false
  private held: string | null = null
  private conflicts: SyncConflict[] = []
  private joined: SyncJoined | null = null
  /** 자리는 있지만 목록이 없어 이름을 모르는 컴퓨터 */
  private unnamed: string[] = []

  constructor(private core: Core, private host: SyncHost) {
    this.config = this.load()
    this.since = this.config?.since
    this.opened = new Map(Array.isArray(this.config?.opened) ? this.config.opened : [])
    this.store = new SyncStore(core)
    // 다른 컴퓨터의 데이터를 가져온 경우에는 지운다. 꺼 두었으면 다시 켤 때 이어서 하도록 남긴다
    if (this.store.ready && this.store.meta('token') !== this.config?.token) this.store.remove()
    else if (this.store.ready) this.store.refresh()
    core.beforeClose = () => this.halt()
  }

  private load(): Config | null {
    try {
      const c = existsSync(this.host.configFile) ? (JSON.parse(readFileSync(this.host.configFile, 'utf8')) as Config) : null
      return c && typeof c.folder === 'string' && typeof c.device === 'string' ? { ...c, old: Array.isArray(c.old) ? c.old : [] } : null
    } catch {
      return null
    }
  }
  private save(c: Config): void {
    writeFileSync(`${this.host.configFile}.tmp`, JSON.stringify(c, null, 2))
    renameSync(`${this.host.configFile}.tmp`, this.host.configFile)
    this.config = c
  }

  /** 알림에만 쓰는 때와 연 첨부를 적는다. 적지 못해도 맞추기는 이어 간다 */
  private note(patch: Pick<Config, 'lastAt' | 'failedAt' | 'opened' | 'since'>): void {
    try {
      if (this.config) this.save({ ...this.config, ...patch })
    } catch (e) {
      this.host.onError?.(e)
    }
  }
  private failed(): void {
    this.failedAt ||= Date.now()
    if (!this.config?.failedAt) this.note({ failedAt: new Date().toISOString() })
  }
  private succeeded(): void {
    this.failedAt = 0
    const { lastAt, failedAt } = this.config!
    const { since } = this
    const idle = Date.now() - Date.parse(this.lastAt ?? lastAt ?? '')
    this.lastAt = new Date().toISOString()
    if (!since || since > this.lastAt || !(idle >= 0 && idle < GAP)) {
      this.since = this.lastAt
      this.note({ since: this.since })
    }
    if (failedAt || !lastAt || Date.now() - Date.parse(lastAt) >= NOTE_EVERY) this.note({ lastAt: this.lastAt, failedAt: undefined })
  }
  /** 앱에서 첨부를 연다. 그사이 다른 컴퓨터의 파일로 바뀌면, 다음 저장은 바뀌기 전의 내용을 고친 것이다 */
  noteOpened(refOrId: string): void {
    const { attachments, db } = this.core
    if (!this.config) return
    const a = attachments.get(refOrId)
    const file = attachments.resolvePath(a ? a.filePath : refOrId, a?.entryId)
    if (!file) return
    const old = new Date(Date.now() - OPENED_DAYS * 86_400_000).toISOString()
    for (const [name, x] of this.opened) if (x.at < old) this.opened.delete(name)
    const ids = db.all<{ id: string; entry_id: string; file_path: string }>('SELECT id, entry_id, file_path FROM attachments WHERE instr(file_path, ?) > 0', [basename(dirname(file))])
      .filter((r) => attachments.resolvePath(r.file_path, r.entry_id) === file).map((r) => r.id)
    const name = attachments.toRef(file).normalize('NFC')
    const seen = this.opened.get(name)
    // 받은 파일을 덮어 저장하고 아직 맞추지 않았다. 지금 다시 열어도 받은 파일을 덮은 것은 그대로다
    const over = !!seen && this.store.ready && ids.some((x) => !seen.ids.includes(x) && this.store.fileMark(x) !== stampAt(file))
    this.opened.set(name, { ids: over ? seen.ids : ids, at: new Date().toISOString() })
    this.keepOpened()
  }
  private keepOpened(): void {
    const opened = [...this.opened]
    if (JSON.stringify(opened) !== JSON.stringify(this.config?.opened ?? [])) this.note({ opened })
  }
  /** 잠깐 끊긴 것까지 알리면 알림을 보지 않게 된다. 오래 이어질 때만 알린다 */
  private stalled(c: Config, message: string | null, pending: number): SyncState['stalled'] {
    if (!message || !this.failedAt || Date.now() - this.failedAt < GRACE || !c.failedAt) return null
    const since = (at: string): number => Date.now() - Date.parse(at)
    return (pending > 0 && since(c.failedAt) >= STALLED) || since(this.lastAt ?? c.lastAt ?? c.failedAt) >= STALLED_IDLE ? { message, lastAt: this.lastAt ?? c.lastAt ?? null } : null
  }

  state(): SyncState {
    const c = this.config
    const base = { folder: c?.enabled ? c.folder : null, lastAt: this.lastAt, message: null, peers: [], pending: 0, stalled: null, waiting: this.waiting, held: this.held, conflicts: this.conflicts, joined: this.joined, resume: null }
    if (!c?.enabled) return { ...base, status: 'off', lastAt: null, waiting: false, held: null, resume: c && this.core.db.raw.isOpen && this.sameDb(c) ? c.folder : null }
    if (!this.core.db.raw.isOpen) return { ...base, status: 'syncing' }
    // 다시 잇기 전에는 저절로 풀리지 않고, 올릴 것이 몇 개인지도 알 수 없다
    if (!this.sameDb(c)) return { ...base, status: 'paused', message: tr(RESTORED), stalled: this.stalled(c, tr(RESTORED), 1) }
    const known = this.core.db.all<SyncPeer>('SELECT device, name, platform, at FROM sync_peers ORDER BY name')
    const peers = [...known, ...this.unnamed.filter((d) => !known.some((p) => p.device === d)).map((device) => ({ device, name: '', platform: '', at: '' }))]
    const pending = this.store.pending()
    return { ...base, peers, pending, stalled: this.stalled(c, this.error, pending), status: this.busy ? 'syncing' : this.error ? 'error' : 'ok', message: this.busy ? null : this.error }
  }
  private sameDb(c: Config): boolean {
    return this.store.ready && this.store.meta('token') === c.token && Number(this.store.meta('seq')) >= c.seq
  }
  private emit(): void {
    this.host.changed(this.state())
  }

  async inspect(picked: string): Promise<SyncPlan> {
    if (!isAbsolute(picked)) throw new Error(tr('폴더 경로가 올바르지 않습니다.'))
    const { root, exists } = await locate(resolve(picked))
    const [dir, data] = [await real(root), await real(this.core.paths.dataDir)]
    if (isInside(data, dir)) throw new Error(tr('데이터 폴더 안은 고를 수 없습니다. 다른 컴퓨터와 함께 보는 폴더를 고르세요.'))
    if (isInside(dir, data)) throw new Error(tr('데이터 폴더를 품고 있는 폴더는 고를 수 없습니다. 다른 폴더를 고르세요.'))
    const mine = new Set([this.config?.device, ...(this.config?.old ?? [])])
    const peers = exists ? (await new SyncFolder(root, '').peers()).list.filter((p) => !mine.has(p.device)).map((p) => ({ name: p.head.name, at: p.head.at })) : []
    return { folder: root, exists, peers, service: await sharedFolder(root), resume: await this.continues(root) }
  }
  /** 끄기 전에 맞추던 데이터와 폴더 그대로인지. 그러면 오래 꺼 둔 컴퓨터를 켠 것과 같이 바뀐 것만 맞춘다 */
  private async continues(root: string): Promise<boolean> {
    const c = this.config
    if (!c || !this.sameDb(c)) return false
    // 그사이 다른 컴퓨터에서 이 컴퓨터를 뺐어도 이어서 맞춘다. 자기 자리가 없으면 모두 다시 올린다
    return (await new SyncFolder(root, c.device).mark()) === c.mark
  }

  async enable(picked: string): Promise<SyncState> {
    const { folder: root } = await this.inspect(picked)
    await this.halt()
    const resume = await this.continues(root)
    const before = this.config
    const device = resume ? before!.device : randomBytes(6).toString('hex')
    const mark = await new SyncFolder(root, device).create()
    const dir = join(this.core.paths.autoBackups, 'Sync')
    await mkdir(dir, { recursive: true })
    await snapshotDb(this.core.paths.db, join(dir, `pre_sync_${stamp()}.db`))
    for (const f of (await readdir(dir)).filter((n) => /^pre_sync_.*\.db$/.test(n)).sort().reverse().slice(KEEP_BACKUPS)) await rm(join(dir, f), { force: true })

    if (resume) {
      this.store.refresh()
      this.save({ ...before!, enabled: true, folder: root, lastAt: undefined, failedAt: undefined })
    } else {
      const token = randomUUID()
      this.store.setup(token)
      this.save({ enabled: true, folder: root, mark, device, token, seq: 0, old: before?.mark === mark ? [...before.old, before.device] : [], opened: [...this.opened] })
    }
    this.error = this.lastAt = this.joined = null
    this.failedAt = 0
    this.conflicts = []
    await this.runNow()
    if (this.timer) this.start()
    return this.state()
  }
  /** 표와 트리거는 남긴다. 끈 동안 바뀐 항목이 쌓여, 다시 켜면 지운 것까지 이어서 맞출 수 있다 */
  async disable(): Promise<SyncState> {
    await this.halt()
    if (this.config) this.save({ ...this.config, enabled: false })
    this.error = this.joined = null
    this.conflicts = []
    this.emit()
    return this.state()
  }

  get on(): boolean {
    return !!this.config?.enabled
  }
  /** 앱을 켤 때 한 번, 그 뒤로 주기마다 */
  start(): void {
    clearInterval(this.timer)
    this.timer = setInterval(() => void this.run(), EVERY)
    this.timer.unref()
    setTimeout(() => void this.run(), 1500).unref()
  }
  async runNow(): Promise<SyncState> {
    await this.run()
    return this.state()
  }
  /**
   * 쓰지 않는 컴퓨터의 자리를 폴더에서 지운다. 아직 지울 수 없으면 그 까닭으로 실패한다.
   * 그 컴퓨터가 올리다 만 것을 버려야 하면 빼지 않고 loss로 알린다. 사용자가 확인하면 그 keys를 agreed로 다시 부른다
   */
  async removePeer(device: string, agreed: string[] = []): Promise<SyncRemoval> {
    if (typeof device !== 'string' || !this.state().peers.some((p) => p.device === device)) throw new Error(tr('이미 빠진 컴퓨터입니다.'))
    while (this.running) await this.running
    let r: Released = { why: tr('지금은 맞출 수 없어 빼지 못했습니다. 맞추기가 다시 되면 하세요.') }
    await this.run(async (engine) => { r = this.unsettled() ?? (await engine.release(device, Array.isArray(agreed) ? agreed : [])) })
    if (this.error) throw new Error(this.error)
    // 빠진 것이나 그 컴퓨터에서 더 받은 것을 이 컴퓨터의 목록에 반영한다
    const state = await this.runNow()
    return { state, ...outcome(r) }
  }
  /**
   * 꺼 두었다 켠 직후나 이제 막 이은 때에는 폴더가 아직 예전 모습일 수 있다. 그 컴퓨터가 그사이 올린 것이 있는지 모른 채 자리를 지우면,
   * 뒤늦게 오는 것은 받을 곳이 없다. 이어서 한 시간을 맞춘 뒤에만 뺀다
   */
  private unsettled(): Released {
    const left = Math.ceil(((this.since ? Date.parse(this.since) : Date.now()) + SETTLE - Date.now()) / 60_000)
    if (left <= 0) return null
    return { why: tr('맞추기 시작하고 한 시간이 지나야 뺄 수 있습니다. 그 컴퓨터가 올린 것이 늦게 도착할 수 있어서입니다. {left}분 뒤에 다시 하세요.', { left }) }
  }
  private run(after?: (engine: SyncEngine) => Promise<void>): Promise<void> {
    this.running ??= this.once(after).finally(() => { this.running = null })
    return this.running
  }
  private async once(after?: (engine: SyncEngine) => Promise<void>): Promise<void> {
    const c = this.config
    if (!c?.enabled || this.stopping || !this.core.db.raw.isOpen) return
    if (!this.sameDb(c)) {
      this.failed()
      this.emit()
      return
    }
    // 금방 끝나는 확인은 화면에 표시하지 않는다
    const slow = setTimeout(() => { this.busy = true; this.emit() }, 700)
    try {
      const folder = new SyncFolder(c.folder, c.device)
      const engine = new SyncEngine(this.core, this.store, folder, {
        name: this.host.name, platform: this.host.platform, flush: () => this.host.flush(), stopped: () => this.stopping, last: () => this.last, opened: this.opened,
        beforeWrite: (seq) => {
          if (seq <= this.config!.seq) throw new Error(tr(RESTORED))
          this.save({ ...this.config!, seq })
        }
      })
      const r = await engine.run(c.mark)
      this.unnamed = r.unnamed
      if (c.old.length) {
        for (const d of c.old) await folder.retire(d)
        this.save({ ...this.config!, old: [] })
      }
      this.error = null
      this.waiting = r.waiting
      this.held = r.held
      this.succeeded()
      if (r.conflicts.length) {
        this.conflicts = [...r.conflicts, ...this.conflicts].slice(0, LISTED)
        this.host.conflict(r.conflicts)
      }
      // 처음 이을 때 덜 도착한 기록은 다음에 받으므로 이어서 센다
      if (r.kept.length || (r.joined && r.entries)) {
        const news = { entries: r.entries, kept: r.kept.length, list: r.kept.slice(0, LISTED) }
        const had = this.joined
        this.joined = had ? { entries: had.entries + news.entries, kept: had.kept + news.kept, list: [...news.list, ...had.list].slice(0, LISTED) } : news
        this.host.joined(news)
      }
      await after?.(engine)
    } catch (e) {
      if (e instanceof SyncStopped) return
      if (this.error !== messageOf(e)) this.host.onError?.(e)
      this.error = messageOf(e)
      this.failed()
    } finally {
      clearTimeout(slow)
      this.keepOpened()
      this.busy = false
      if (!this.stopping) this.emit()
    }
  }
  /** 돌고 있는 작업을 안전한 지점에서 멈춘다 */
  private async halt(): Promise<void> {
    this.stopping = true
    await this.running
    this.stopping = false
  }
  /** 끝내기 전에 마지막 변경을 올린다. 오래 걸리면 다음에 이어서 한다 */
  async shutdown(): Promise<void> {
    clearInterval(this.timer)
    if (!this.config?.enabled) return
    this.last = true
    const last = this.running ? this.running.then(() => this.run()) : this.run()
    await Promise.race([last, new Promise((r) => setTimeout(r, SHUTDOWN))])
    this.stopping = true
    await Promise.race([this.running, new Promise((r) => setTimeout(r, 1000))])
    if (this.lastAt && !this.failedAt) this.note({ lastAt: this.lastAt })
  }
}
