/**
 * 백업·복원·가져오기를 조율한다. 무거운 일은 실행기(worker)에 맡기고, 데이터 교체만 메인 스레드에서 한다.
 * 한 번에 하나만 실행한다: 교체 중에 다른 작업이 DB를 열고 있으면 안 된다.
 */
import { existsSync } from 'node:fs'
import { mkdir, open, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { SEALED_EXT } from '../../shared/backup-password'
import { localDate } from '../../shared/text'
import type { BackupEntry, BackupInfo, BackupPreview, BackupStatus, ImportReport, LegacySource, RestoredEntries } from '../../shared/types'
import type { Core } from '../core'
import { isInside } from '../db/paths'
import { Sqlite } from '../db/sqlite'
import type { Computer } from '../platform/in-use'
import { safeFileName } from '../repos/attachments'
import { BackupLog } from './backup-status'
import { type BackupResult, isDamaged, MANIFEST_NAME, readManifest, tmpOf } from './data/backup'
import { clearWorkDirs, layout, makeWorkDir, type ProgressFn, stamp, subProgress, WORK_DIR } from './data/files'
import { FTS_FLAG, type MaintenanceStep } from './data/maintenance'
import { copying } from './data/merge'
import { copyBackup, removeLeftovers } from './data/mirror'
import { COMPUTER_DIR, timeOf } from './data/recover'
import { type DatedFile, inFuture, newestFirst, oldSafety, shrunk } from './data/retention'
import { sealedHeader } from './data/seal'
import { copyDb, customDirOf } from './data/source'
import { findParts, isSplitPath, removeParts, splitBase } from './data/split'
import { recoverInterruptedSwap, type SwapPlan, swapIn } from './data/swap'
import { videoNotes } from './data/videos'
import { ZipReader } from './data/zip'
import type { Runner } from './jobs'
import { listed, tr } from '../../shared/i18n'

export const RECENT_KEY = 'v5_recent_backups'
const SECOND_KEY = 'v5_backup_second_dir'
const HOUR = 3_600_000
const AUTO = /^AutoBackup_\d{8}_\d{6}\.zip$/i
const SAFETY = /^Safety_.*\.zip$/i
const KEEP_RESTORE = 5
/**
 * 이 컴퓨터의 백업 방식과 클립보드 모음. 예전 백업을 복원해도 지금 값을 지킨다.
 * 클립보드 모음의 설정이 사라지면 모으던 것이 말없이 꺼지고 암호 파일만 남는다
 */
const isOwnSetting = (key: string): boolean => /^(auto_backup_|backup_|v5_backup_|v5_company_|v5_tool_clips_)/.test(key) || key === RECENT_KEY

export interface BackupHost {
  appVersion: string
  computer: Computer
  /** 성공·실패를 적어 둘 파일. 데이터 폴더 밖에 둔다 */
  statusFile: string | null
  statusChanged?(s: BackupStatus): void
  progress(task: string, percent: number, message: string): void
  onError(where: string, e: unknown): void
}

export class BackupService {
  private queue: Promise<unknown> = Promise.resolve()
  private timers: NodeJS.Timeout[] = []
  private closing = false
  private lastFailure = { auto: 0, safety: 0 }
  private lastTarget: string | null = null
  private readonly log: BackupLog
  /** 두 번째 위치로 복사하는 일. 느린 디스크일 수 있어 다른 작업을 막지 않게 따로 줄을 세운다 */
  private copying: Promise<void> = Promise.resolve()
  private readonly stopCopy = new AbortController()
  /** 기록을 고르려고 풀어 둔 백업. 첨부는 되살릴 때 꺼내므로 암호를 창을 닫을 때까지 기억한다 */
  private picked: { path: string; dir: string; date: string; password?: string } | null = null

  constructor(
    private core: Core,
    private runner: Runner,
    private host: BackupHost
  ) {
    this.log = new BackupLog(host.statusFile, core.paths.dataDir, () => {
      // 데이터를 교체하는 동안에는 DB가 닫혀 있다
      if (host.statusChanged && core.db.raw.isOpen) host.statusChanged(this.status())
    })
  }

  status(): BackupStatus {
    return this.log.state({ auto: this.core.settings.get('auto_backup_enabled', 'false') === 'true', hasAttachments: !!this.core.db.get('SELECT 1 AS x FROM attachments LIMIT 1'), second: this.secondDir })
  }

  /** 앞선 작업이 끝난 뒤 실행한다 */
  private exclusive<R>(fn: () => Promise<R>): Promise<R> {
    const run = this.queue.then(() => {
      if (this.closing) throw new Error(tr('앱을 종료하는 중입니다.'))
      return fn()
    })
    this.queue = run.catch(() => {})
    return run
  }
  private progressFor = (task: string): ProgressFn => (percent, message) => this.host.progress(task, percent, message)
  private async withWork<R>(fn: (dir: string) => Promise<R>): Promise<R> {
    const dir = await makeWorkDir(this.core.paths.dataDir)
    try {
      return await fn(dir)
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {})
    }
  }
  private get pendingNote(): string {
    return join(this.dataDir, WORK_DIR, 'pending-backup.txt')
  }
  private async removeUnfinished(): Promise<void> {
    const tmp = await readFile(this.pendingNote, 'utf8').catch(() => '')
    if (isAbsolute(tmp) && /^\..+\.\d+\.tmp$/.test(basename(tmp))) await rm(tmp, { force: true })
  }
  private get dataDir(): string {
    return this.core.paths.dataDir
  }
  private int(key: string, fallback: number): number {
    const n = Number.parseInt(this.core.settings.get(key, String(fallback)), 10)
    return Number.isFinite(n) ? n : fallback
  }

  // ── 시작·종료 ──
  /** 지난 실행에서 끝나지 않은 교체를 되돌리고 남은 임시 파일을 치운다 */
  async recover(): Promise<void> {
    await this.exclusive(async () => {
      if (await recoverInterruptedSwap(this.core)) console.warn('[backup] 끝나지 않은 복원을 되돌렸습니다.')
      await this.removeUnfinished().catch((e: unknown) => console.warn('[backup] 쓰다 만 파일을 지우지 못했습니다.', e))
      clearWorkDirs(this.dataDir)
      await rm(copying(this.core.paths.attachments), { force: true }).catch(() => {})
      // 구버전은 색인을 만든 뒤 VACUUM을 실행해 검색 결과가 어긋날 수 있었다. v5에서 처음 열 때 한 번 다시 만든다.
      if (this.core.settings.get(FTS_FLAG) !== '0') await this.runner.run('rebuildFts', { dataDir: this.dataDir })
    })
  }
  startBackground(): void {
    const tick = (): void => {
      const safety = this.dailySafety().catch((e: unknown) => this.host.onError('safety-backup', e))
      const auto = this.runScheduled().catch((e: unknown) => this.host.onError('auto-backup', e))
      // 외장 디스크를 다시 꽂았으면 그동안의 최신 백업을 채운다
      void Promise.all([safety, auto]).then(() => this.copyToSecond(null))
    }
    this.timers.push(
      setTimeout(() => void this.checkHealth().catch((e: unknown) => this.host.onError('quick-check', e)), 10_000),
      setTimeout(() => {
        tick()
        const every = setInterval(tick, 10 * 60_000)
        every.unref()
        this.timers.push(every)
      }, 60_000)
    )
    for (const t of this.timers) t.unref()
  }
  /** 열리기는 하지만 일부가 깨진 데이터베이스를 찾는다 */
  async checkHealth(): Promise<void> {
    const bad = await this.exclusive(async () => (this.core.db.raw.isOpen ? this.runner.run('quickCheck', { dataDir: this.dataDir }) : null))
    if (bad) this.host.onError('quick-check', new Error(bad))
    this.log.setDamage(bad ? tr('데이터베이스가 손상되었습니다.') : null)
  }
  async shutdown(): Promise<void> {
    this.closing = true
    for (const t of this.timers) clearTimeout(t)
    this.stopCopy.abort()
    await this.runner.stop()
    await this.queue
    // 끊긴 네트워크 폴더는 응답이 아주 늦을 수 있어 끝까지 기다리지 않는다
    await Promise.race([this.copying, delay(2000, undefined, { ref: false })])
    // worker를 중간에 멈추면 쓰던 파일이 백업 폴더에 남는다
    if (this.lastTarget) await rm(tmpOf(this.lastTarget), { force: true })
    clearWorkDirs(this.dataDir)
  }

  // ── 만들기 ──
  private async make(target: string, kind: BackupInfo['kind'], o: { includeAttachments?: boolean; splitBytes?: number; allowDamaged?: boolean; password?: string } = {}, progress?: ProgressFn): Promise<BackupResult> {
    // 강제 종료나 정전으로 끊기면 쓰던 파일이 남는다. 다음 실행에서 지울 수 있게 위치를 적어 둔다.
    const note = this.pendingNote
    await mkdir(dirname(note), { recursive: true })
    await writeFile(note, tmpOf(target))
    this.lastTarget = target
    try {
      const r = await this.runner.run('backup', { dataDir: this.dataDir, target, kind, appVersion: this.host.appVersion, includeAttachments: o.includeAttachments ?? true, splitBytes: o.splitBytes, allowDamaged: o.allowDamaged, password: o.password }, progress)
      if (r.missedVideos) this.host.onError('backup-videos', new Error(tr('동영상 프로젝트 {missedVideos}개를 읽지 못해 백업에 넣지 못했습니다.', { missedVideos: r.missedVideos })))
      return r
    } finally {
      await rm(note, { force: true })
    }
  }
  suggestedName(sealed = false): string {
    return `SNotion_Backup_${stamp()}${sealed ? SEALED_EXT : '.zip'}`
  }
  /** 암호는 직접 만드는 백업에만 건다. 자동·안전 백업은 문제가 생겼을 때 앱이 스스로 되살려야 한다 */
  async create(target: string, password?: string): Promise<BackupInfo> {
    if (!isAbsolute(target)) throw new Error(tr('저장할 위치가 올바르지 않습니다.'))
    const split = this.core.settings.get('backup_split_enabled', 'true') === 'true' ? this.int('backup_split_size_mb', 500) * 1024 ** 2 : 0
    return this.exclusive(async () => {
      const r = await this.make(target, 'manual', { splitBytes: split > 0 ? split : undefined, password }, this.progressFor('backup'))
      const path = r.files[0]!
      this.log.succeeded('manual', path, new Date(r.createdAt), r)
      this.copyToSecond(path)
      const recent = [path, ...this.recent().filter((p) => p !== path)].slice(0, 20)
      this.core.settings.setMany({ [RECENT_KEY]: JSON.stringify(recent) })
      return { path, fileName: basename(path), size: r.size, createdAt: r.createdAt, kind: 'manual', format: 'v5', ...(r.missedVideos > 0 && { missedVideos: r.missedVideos }), ...(password !== undefined && { sealed: true }) }
    })
  }
  private recent(): string[] {
    try {
      const v = JSON.parse(this.core.settings.get(RECENT_KEY, '[]')) as unknown
      return Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : []
    } catch {
      return []
    }
  }

  // ── 자동 백업 ──
  private autoDir(): string {
    const custom = this.core.settings.get('auto_backup_path')
    return custom && isAbsolute(custom) ? custom : this.core.paths.autoBackups
  }
  /** 같은 폴더를 여러 컴퓨터가 쓸 수 있으므로 컴퓨터마다 하위 폴더를 둔다. 이름은 바뀔 수 있어 식별자로 찾는다 */
  private async ownDir(root: string): Promise<string> {
    const { id, name } = this.host.computer
    const tag = `_${id.replace(/[^0-9a-f]/gi, '').slice(0, 6).toLowerCase()}`
    const mine = (await readdir(root).catch(() => [])).find((n) => n.endsWith(tag) && COMPUTER_DIR.test(n))
    return join(root, mine ?? `${safeFileName(name).slice(0, 40)}${tag}`)
  }
  /** 때가 되었으면 백업한다. 마지막 백업 파일의 시각으로 판단하므로 앱을 자주 껐다 켜도 간격이 지켜진다. */
  async runScheduled(now = new Date()): Promise<string | null> {
    // 데이터 폴더를 옮기는 중에는 DB가 닫혀 있다
    if (this.closing || !this.core.db.raw.isOpen || this.core.settings.get('auto_backup_enabled', 'false') !== 'true') return null
    if (now.getTime() - this.lastFailure.auto < HOUR) return null
    return this.exclusive(async () => {
      try {
        let dir = await this.ownDir(this.autoDir())
        let fallback = false
        try {
          await mkdir(dir, { recursive: true })
        } catch {
          // 외장 디스크나 공유 폴더가 연결되어 있지 않으면 기본 위치에라도 남긴다
          fallback = true
          dir = await this.ownDir(this.core.paths.autoBackups)
          await mkdir(dir, { recursive: true })
        }
        const last = newestFirst(await this.datedFiles(dir, AUTO), now)[0]
        if (last && !inFuture(last.time, now) && now.getTime() - last.time < Math.max(1, this.int('auto_backup_interval_hours', 24)) * HOUR) return null
        const target = join(dir, `AutoBackup_${stamp(now)}.zip`)
        const r = await this.make(target, 'auto')
        this.log.succeeded('auto', target, now, { ...r, fallback })
        await this.pruneAuto(dir, target, r.counts['entries'] ?? 0, now, this.autoLimit).catch((e: unknown) => this.host.onError('auto-backup', e))
        this.copyToSecond(target, now)
        return target
      } catch (e) {
        this.lastFailure.auto = now.getTime()
        this.log.failed('auto', e, now)
        throw e
      }
    })
  }
  private async datedFiles(dir: string, re: RegExp): Promise<DatedFile[]> {
    const out: DatedFile[] = []
    for (const f of await readdir(dir).catch(() => [])) if (re.test(f)) out.push({ path: join(dir, f), time: timeOf(f) ?? (await stat(join(dir, f))).mtimeMs })
    return out
  }
  /** 새 백업을 검증까지 마친 뒤에만 부른다. 방금 만든 백업은 어떤 설정에서도 지우지 않는다. */
  private async pruneAuto(dir: string, made: string, entries: number, now: Date, { max, days }: { max: number; days: number }): Promise<void> {
    const old = newestFirst(await this.datedFiles(dir, AUTO), now).filter((f, i) => f.path !== made && (i >= max || (days > 0 && now.getTime() - f.time > days * 24 * HOUR)))
    // 첨부까지 든 큰 파일이므로 기록이 크게 줄었을 때는 그 전 백업을 하나만 더 둔다
    await this.removeOld(old, entries, 1)
  }
  private get autoLimit(): { max: number; days: number } {
    return { max: Math.max(1, this.int('auto_backup_max_count', 7)), days: this.int('backup_retention_days', 0) }
  }
  private async pruneSafety(dir: string, made: string, entries: number, now: Date): Promise<void> {
    await this.removeOld(oldSafety(await this.datedFiles(dir, SAFETY), now).filter((f) => f.path !== made), entries)
  }
  /** 기록이 크게 줄어든 뒤의 백업이 그 전 백업을 밀어내지 않게 한다. files는 최신 순 */
  private async removeOld(files: DatedFile[], entries: number, spare = Number.POSITIVE_INFINITY): Promise<void> {
    let spared = 0
    for (const f of files) {
      const before = spared < spare ? await entriesIn(f.path).catch(() => 0) : 0
      if (shrunk(before, entries)) spared++
      else await rm(f.path, { force: true })
    }
  }
  /** 앱을 며칠 켜 두어도 날마다 안전 백업을 남긴다. 실패하면 한 시간 뒤에 다시 한다 */
  async dailySafety(now = new Date()): Promise<string | null> {
    if (this.closing || now.getTime() - this.lastFailure.safety < HOUR) return null
    return this.exclusive(async () => {
      if (!this.core.db.raw.isOpen) return null
      try {
        return await this.startupSafety(now)
      } catch (e) {
        this.lastFailure.safety = now.getTime()
        this.log.failed('safety', e, now)
        throw e
      }
    })
  }
  /** 하루 한 번 DB만 보관한다. 첨부는 앱이 덮어쓰지 않으므로 넣지 않는다. */
  async startupSafety(now = new Date()): Promise<string | null> {
    const dir = join(this.core.paths.autoBackups, 'Safety')
    await mkdir(dir, { recursive: true })
    const target = join(dir, `Safety_${stamp(now)}.zip`)
    if ((await readdir(dir)).some((f) => f.startsWith(`Safety_${stamp(now).slice(0, 8)}`))) return null
    const r = await this.make(target, 'safety', { includeAttachments: false })
    this.log.succeeded('safety', target, now, r)
    await this.pruneSafety(dir, target, r.counts['entries'] ?? 0, now).catch((e: unknown) => this.host.onError('safety-backup', e))
    this.copyToSecond(target, now)
    return target
  }
  /** 백업을 차례로 복원해 보며 찾는 동안 처음 데이터가 밀려나지 않게 그날의 첫 파일은 남긴다 */
  private async keepNewest(dir: string, re: RegExp, max: number): Promise<void> {
    const files = (await readdir(dir)).filter((f) => re.test(f)).sort().reverse()
    const first = files.findLast((f) => f.includes(`_${stamp().slice(0, 8)}_`))
    for (const f of files.slice(max)) if (f !== first) await rm(join(dir, f), { force: true })
  }

  // ── 두 번째 위치 ──
  private get secondDir(): string {
    return this.core.settings.get(SECOND_KEY)
  }
  /** 두 번째 위치로 복사하던 일이 끝날 때까지 기다린다 */
  copied(): Promise<void> {
    return this.copying
  }
  async setSecondDir(dir: string | null): Promise<BackupStatus> {
    if (dir) {
      await this.checkSecond(dir)
      this.core.settings.setMany({ [SECOND_KEY]: dir })
      this.copyToSecond(null)
    } else this.core.settings.setMany({ [SECOND_KEY]: '' })
    return this.status()
  }
  /** 두 번째 위치로 쓸 수 없으면 이유를 던진다 */
  private async checkSecond(dir: string, auto = this.autoDir()): Promise<void> {
    if (!isAbsolute(dir)) throw new Error(tr('폴더를 다시 고르세요.'))
    if (!(await stat(dir).catch(() => null))?.isDirectory()) throw new Error(tr('폴더가 연결되어 있지 않습니다.'))
    const real = (p: string): Promise<string> => realpath(p).catch(() => resolve(p))
    const at = await real(dir)
    if (isInside(await real(this.dataDir), at)) throw new Error(tr('기록을 보관하는 폴더 안입니다. 다른 디스크의 폴더를 고르세요.'))
    const first = await real(auto)
    if (at === first || isInside(await real(await this.ownDir(first)), at)) throw new Error(tr('자동 백업 폴더와 같은 곳입니다. 다른 디스크의 폴더를 고르세요.'))
  }
  /** made = 방금 만든 백업. 없으면 종류마다 최신 것이 있는지만 확인한다 */
  private copyToSecond(made: string | null, now = new Date()): void {
    this.copying = this.copying.then(() => this.fillSecond(made, now)).catch((e: unknown) => console.error('[second-backup]', e))
  }
  private async fillSecond(made: string | null, now: Date): Promise<void> {
    if (this.closing || !this.core.db.raw.isOpen) return
    const root = this.secondDir
    if (!root) return
    // 복사하는 동안 복원으로 DB가 닫힐 수 있으므로 설정은 먼저 읽는다
    const limit = this.autoLimit
    const manual = this.recent().find((p) => existsSync(p) && !isInside(root, p))
    const autoDir = this.autoDir()
    const firsts = new Set([autoDir, this.core.paths.autoBackups])
    try {
      await this.checkSecond(root, autoDir)
      const dir = await this.ownDir(root)
      // 폴더가 연결되지 않았을 때 엉뚱한 곳에 만들지 않도록 상위 폴더는 만들지 않는다
      await mkdir(dir).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'EEXIST') throw e })
      await removeLeftovers(dir)
      const newest = async (dirs: string[], re: RegExp): Promise<string | undefined> => newestFirst((await Promise.all(dirs.map((d) => this.datedFiles(d, re)))).flat(), now)[0]?.path
      const safety = await newest([join(this.core.paths.autoBackups, 'Safety')], SAFETY)
      const auto = await newest(await Promise.all([...firsts].map((d) => this.ownDir(d))), AUTO)
      let copied = false
      for (const path of new Set([safety, auto, manual, made])) {
        if (!path || isInside(root, path) || !existsSync(path)) continue
        // 직접 만든 백업은 같은 이름으로 다시 만들 수 있다
        if (!(await copyBackup(path, dir, { force: path === made, signal: this.stopCopy.signal }))) continue
        copied = true
        const to = join(dir, basename(path))
        if (path === safety) await this.pruneSafety(dir, to, await entriesIn(to), now)
        if (path === auto) await this.pruneAuto(dir, to, await entriesIn(to), now, limit)
      }
      this.log.secondSaved(root, dir, now, copied)
    } catch (e) {
      if (this.closing) return
      if (this.log.secondFailed(root, e, now)) this.host.onError('second-backup', e)
    }
  }

  // ── 목록·삭제 ──
  async list(): Promise<BackupInfo[]> {
    const auto = this.core.paths.autoBackups
    const seen = new Map<string, BackupInfo>()
    const add = async (path: string, kind: BackupInfo['kind'], computer?: string, second?: boolean): Promise<void> => {
      const key = resolve(isSplitPath(path) ? splitBase(path) : path)
      if (seen.has(key)) return
      const info = await describe(path, kind).catch(() => null)
      if (info) seen.set(key, { ...info, ...(computer && { computer }), ...(second && { second }) })
    }
    const scan = async (dir: string, re: RegExp, kind: BackupInfo['kind'], computer?: string): Promise<void> => {
      for (const f of await readdir(dir).catch(() => [])) if (re.test(f)) await add(join(dir, f), kind, computer)
    }
    for (const root of new Set([this.autoDir(), auto])) {
      await scan(root, AUTO, 'auto')
      const mine = await this.ownDir(root)
      for (const n of await readdir(root).catch(() => [])) {
        const other = COMPUTER_DIR.exec(n)?.[1]
        if (other) await scan(join(root, n), AUTO, 'auto', join(root, n) === mine ? undefined : other)
      }
    }
    await scan(join(auto, 'Safety'), /\.zip$/i, 'safety')
    // 두 컴퓨터 맞추기를 켜기 직전의 사본
    await scan(join(auto, 'Sync'), /\.db$/i, 'safety')
    await scan(join(auto, 'Migration'), /\.db$/i, 'migration')
    // 구버전 앱의 수동·빠른 백업(DB 사본)
    await scan(join(this.dataDir, 'backups'), /\.db$/i, 'manual')
    const manual = this.core.settings.get('backup_default_path')
    if (manual) await scan(manual, /^SNotion_Backup_.*(\.zip|\.snbackup|\.part001)$/i, 'manual')
    for (const p of this.recent()) if (existsSync(p)) await add(p, 'manual')
    const root = this.secondDir
    if (root) {
      const id = (name: string, size: number): string => `${name.normalize('NFC')}\n${size}`
      const first = new Map([...seen.values()].map((b) => [id(b.fileName, b.size), b]))
      const mine = await this.ownDir(root)
      for (const n of await Promise.race([readdir(root).catch(() => []), delay(3000, [] as string[], { ref: false })])) {
        const name = COMPUTER_DIR.exec(n)?.[1]
        if (!name) continue
        for (const f of await readdir(join(root, n)).catch(() => [])) {
          if (f.startsWith('.') || !/\.(zip|snbackup|part001)$/i.test(f)) continue
          const path = join(root, n, f)
          const size = isSplitPath(f) ? await findParts(path).then((x) => x.size, () => -1) : ((await stat(path).catch(() => null))?.size ?? -1)
          const twin = first.get(id(isSplitPath(f) ? splitBase(f) : f, size))
          if (twin) twin.copy = path
          else await add(path, AUTO.test(f) ? 'auto' : SAFETY.test(f) ? 'safety' : 'manual', join(root, n) === mine ? undefined : name, true)
        }
      }
    }
    return [...seen.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
  async remove(path: string): Promise<void> {
    const hit = (await this.list()).find((b) => resolve(b.path) === resolve(path))
    if (!hit) throw new Error(tr('목록에 있는 백업만 지울 수 있습니다.'))
    for (const p of [hit.path, ...(hit.copy ? [hit.copy] : [])]) await (isSplitPath(p) ? removeParts(p) : rm(p, { force: p !== hit.path }))
    const recent = this.recent()
    if (recent.includes(hit.path)) this.core.settings.setMany({ [RECENT_KEY]: JSON.stringify(recent.filter((p) => p !== hit.path)) })
  }

  // ── 복원·가져오기 ──
  private async safetyBeforeReplace(progress: ProgressFn): Promise<string> {
    const dir = join(this.core.paths.autoBackups, 'Safety')
    // 맞추기와 설정은 가만히 있어도 DB에 쓰므로 기록과 첨부만 본다. 시각은 더해서 견준다. 가장 늦은 것만 보면 시각이 앞선 기록이 하나 있을 때 고친 글을 놓친다
    const written = (): string => {
      try {
        return JSON.stringify(this.core.db.get("SELECT (SELECT COUNT(*) FROM entries) AS n, (SELECT SUM(CAST(ROUND(unixepoch(updated_at, 'subsec') * 1000) AS INTEGER)) FROM entries) AS at, (SELECT COUNT(deleted_at) FROM entries) AS trashed, (SELECT COUNT(*) FROM attachments) AS files, (SELECT MAX(rowid) FROM attachments) AS file"))
      } catch (e) {
        // 깨진 데이터는 셀 수 없다. 그래도 복원은 해야 한다
        if (isDamaged(e)) return ''
        throw e
      }
    }
    // 보관하는 동안에도 빠른 메모나 다른 창에서 적을 수 있다. 그사이 적은 것이 있으면 다시 보관한다
    for (let i = 0; i < 3; i++) {
      const before = written()
      const target = join(dir, `PreRestore_${stamp()}.zip`)
      await this.make(target, 'safety', { allowDamaged: true }, progress)
      if (written() !== before) {
        await rm(target, { force: true })
        continue
      }
      await this.keepNewest(dir, /^PreRestore_.*\.zip$/i, KEEP_RESTORE)
      return target
    }
    throw new Error(tr('지금 데이터를 보관하는 동안 기록이 계속 바뀌어 멈췄습니다. 데이터는 그대로입니다. 잠시 뒤 다시 시도하세요.'))
  }
  /** 테스트에서 교체 도중 실패를 흉내 낼 때 쓴다 */
  onSwapStep?: (step: string) => void
  /** 교체한 뒤 알릴 것을 돌려준다 */
  private async swap(stageDir: string, plan: SwapPlan): Promise<string[]> {
    const own = Object.fromEntries(Object.entries(this.core.settings.all()).filter(([k]) => isOwnSetting(k)))
    // 바꿔 넣은 뒤에 적으면 그 사이에 꺼졌을 때 자동 백업이 백업 당시의 설정으로 남는다
    const db = new Sqlite(layout(stageDir).db)
    try {
      db.tx(() => { for (const [k, v] of Object.entries(own)) db.run('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)', [k, v]) })
    } finally {
      db.close()
    }
    await swapIn(this.core, stageDir, plan, this.onSwapStep)
    this.log.setDamage(null)
    const warnings: string[] = []
    const lost = await this.runner.run('missingAttachments', { dataDir: this.dataDir }).catch((e: unknown) => this.host.onError('restore', e))
    if (lost?.count) {
      const names = listed(lost.titles.slice(0, 5).map((t) => tr('‘{t}’', { t })))
      warnings.push(tr('첨부 {count}개는 파일이 없어 열 수 없습니다. 첨부가 든 백업이 있으면 ‘가져오기’에서 합치세요: {names}', {
        count: lost.count, names: lost.titles.length > 5 ? tr('{names} 외 {n}건', { names, n: lost.titles.length - 5 }) : names
      }))
    }
    const videos = await this.runner.run('addVideos', { stageDir, dataDir: this.dataDir }).catch((e: unknown) => this.host.onError('restore', e))
    warnings.push(...(videos ? videoNotes(videos) : [tr('동영상 프로젝트를 되살리지 못했습니다.')]))
    return warnings
  }

  async restore(path: string, password?: string): Promise<ImportReport> {
    const kind = await this.kindOf(path)
    if (kind === 'legacy') {
      const r = await this.importLegacy(path, 'merge', password, 'restore')
      return { ...r, warnings: [tr('구버전 백업은 현재 데이터에 합치는 방식으로 복원했습니다. 현재 기록은 지우지 않았습니다.'), ...r.warnings] }
    }
    return this.exclusive(() => this.withWork(async (work) => {
      const p = this.progressFor('restore')
      const stageDir = join(work, 'stage')
      const warnings: string[] = []
      let plan: SwapPlan = { attachments: 'keep', snippets: 'keep', encryption: 'keep' }
      if (kind === 'db') {
        await mkdir(stageDir, { recursive: true })
        await copyDb(path, layout(stageDir).db)
        await this.runner.run('prepareDb', { path: layout(stageDir).db })
        warnings.push(tr('데이터베이스만 들어 있는 백업이라 첨부 파일과 스니펫은 현재 것을 그대로 두었습니다.'))
      } else {
        let zip = path
        if (isSplitPath(path)) {
          zip = join(work, 'joined.zip')
          await this.runner.run('joinParts', { path, target: zip }, subProgress(p, 0, 10))
        }
        const m = await this.runner.run('extractBackup', { path: zip, stageDir, password }, subProgress(p, 10, 50))
        const s = layout(stageDir)
        plan = { attachments: m.includesAttachments ? 'replace' : 'keep', snippets: existsSync(s.snippets) ? 'replace' : 'remove', encryption: existsSync(s.encryption) ? 'replace' : 'keep' }
        if (!m.includesAttachments) warnings.push(tr('첨부 파일이 들어 있지 않은 백업이라 첨부는 현재 것을 그대로 두었습니다.'))
        if (plan.encryption === 'replace') warnings.push(tr('백업 당시의 잠금 비밀번호도 함께 복원했습니다. 다음에 앱을 열 때 그 비밀번호를 입력해야 합니다.'))
      }
      const safety = await this.safetyBeforeReplace(subProgress(p, 50, 95))
      warnings.push(...(await this.swap(stageDir, plan)))
      p(100, tr('복원 완료'))
      const n = (t: string): number => this.core.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`)!.n
      return { entries: n('entries'), projects: n('projects'), tags: n('tags'), attachments: n('attachments'), templates: n('templates'), skipped: 0, warnings: [...warnings, tr('복원 전 데이터는 {basename}에 보관했습니다.', { basename: basename(safety) })] }
    }))
  }

  private async kindOf(path: string): Promise<'v5' | 'legacy' | 'db'> {
    if (!isSplitPath(path) && !existsSync(path)) throw new Error(tr('백업 파일을 찾을 수 없습니다.'))
    if (/\.db$/i.test(path)) return 'db'
    // 구버전에는 암호를 거는 기능이 없었다. 암호는 풀 때 확인한다
    if (await sealedHeader(path)) return 'v5'
    if (!isSplitPath(path)) return (await hasManifest(path)) ? 'v5' : 'legacy'
    return this.withWork(async (work) => {
      const zip = join(work, 'joined.zip')
      await this.runner.run('joinParts', { path, target: zip })
      return (await hasManifest(zip)) ? 'v5' : 'legacy'
    })
  }

  async preview(path: string, password?: string): Promise<BackupPreview> {
    const n = (t: string): number => this.core.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`)!.n
    const backup = await this.withWork((work) => this.runner.run('previewBackup', { path, work, password }))
    return { now: { entries: n('entries'), attachments: n('attachments') }, backup }
  }
  check(path: string, password?: string): Promise<void> {
    return this.withWork((work) => this.runner.run('checkBackup', { path, work, password }, this.progressFor('check')))
  }

  // ── 기록 골라 되살리기 ──
  entries(path: string, password?: string): Promise<BackupEntry[]> {
    return this.exclusive(async () => {
      await this.dropPicked()
      const dir = await makeWorkDir(this.dataDir)
      try {
        const list = await this.runner.run('openPick', { path, work: dir, dataDir: this.dataDir, password })
        this.picked = { path, dir, password, date: localDate(new Date((await describe(path, 'manual')).createdAt)) }
        return list
      } catch (e) {
        await rm(dir, { recursive: true, force: true }).catch(() => {})
        throw e
      }
    })
  }
  private pickedFrom(path: string): { dir: string; date: string; password?: string } {
    if (this.picked?.path !== path) throw new Error(tr('백업을 닫았습니다. 다시 열어 주세요.'))
    return this.picked
  }
  async entryText(path: string, id: string): Promise<string> {
    return this.runner.run('pickText', { work: this.pickedFrom(path).dir, id })
  }
  restoreEntries(path: string, ids: string[]): Promise<RestoredEntries> {
    return this.exclusive(async () => {
      const { dir, date, password } = this.pickedFrom(path)
      const r = await this.runner.run('restorePick', { work: dir, dataDir: this.dataDir, ids, date, password }, this.progressFor('restore'))
      this.core.entries.resetCache()
      this.core.changed('all')
      return r
    })
  }
  /** 여는 중이면 다 연 뒤에 치운다 */
  closeEntries(): Promise<void> {
    return this.exclusive(() => this.dropPicked())
  }
  private async dropPicked(): Promise<void> {
    const dir = this.picked?.dir
    this.picked = null
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {})
  }

  inspect(path: string, password?: string): Promise<LegacySource | null> {
    if (!isAbsolute(path)) return Promise.resolve(null)
    return this.withWork((work) => this.runner.run('inspect', { path, work, password }))
  }
  /** 구버전 앱이 쓰던 위치에서 데이터를 찾는다. 지금 쓰는 폴더는 제외한다. */
  async detect(appData: string | null): Promise<LegacySource[]> {
    const dirs = [this.core.paths.defaultDir, ...(appData ? [join(appData, 'SNotion')] : [])]
    for (const d of [...dirs]) {
      const custom = customDirOf(d)
      if (custom && isAbsolute(custom)) dirs.push(custom)
    }
    const out: LegacySource[] = []
    for (const d of new Set(dirs.map((x) => resolve(x)))) {
      if (d === resolve(this.dataDir) || !existsSync(layout(d).db)) continue
      const s = await this.inspect(d).catch(() => null)
      if (s && resolve(s.path) !== resolve(this.dataDir) && !out.some((o) => o.path === s.path)) out.push(s)
    }
    return out
  }
  async importLegacy(path: string, mode: 'merge' | 'replace', password?: string, task = 'import'): Promise<ImportReport> {
    if (!isAbsolute(path)) throw new Error(tr('가져올 위치가 올바르지 않습니다.'))
    if (resolve(path) === resolve(this.dataDir) || resolve(path) === resolve(this.core.paths.db)) throw new Error(tr('지금 사용 중인 데이터입니다. 다른 폴더나 파일을 고르세요.'))
    const unknown = new Error(tr('DotMemo 데이터를 찾지 못했습니다. snotion.db가 있는 폴더나 백업 ZIP을 고르세요.'))
    if (mode === 'replace' && existsSync(path) && (await stat(path)).isFile() && !isSplitPath(path) && ((await sealedHeader(path)) || (await hasManifest(path).catch(() => false)))) return this.restore(path, password)
    return this.exclusive(() => this.withWork(async (work) => {
      const p = this.progressFor(task)
      if (mode === 'merge') {
        const r = await this.runner.run('merge', { path, work, dataDir: this.dataDir, password }, p)
        if (!r) throw unknown
        this.core.entries.resetCache()
        this.core.changed('all')
        return r
      }
      const s = await this.runner.run('stageReplacement', { path, work, dataDir: this.dataDir, password }, subProgress(p, 0, 60))
      if (!s) throw unknown
      const safety = await this.safetyBeforeReplace(subProgress(p, 60, 95))
      const notes = await this.swap(s.stageDir, s.plan)
      p(100, tr('가져오기 완료'))
      return { ...s.report, warnings: [...s.report.warnings, ...notes, tr('교체 전 데이터는 {basename}에 보관했습니다.', { basename: basename(safety) })] }
    }))
  }

  // ── 유지보수 ──
  maintenance(): Promise<MaintenanceStep[]> {
    return this.exclusive(() => this.runner.run('maintenance', { dataDir: this.dataDir }, this.progressFor('maintenance')))
  }
}

async function entriesIn(path: string): Promise<number> {
  const zip = await ZipReader.open(path)
  try {
    return (await readManifest(zip)).counts['entries'] ?? 0
  } finally {
    zip.close()
  }
}
async function hasManifest(path: string): Promise<boolean> {
  const zip = await ZipReader.open(path)
  try {
    return !!zip.find(MANIFEST_NAME)
  } finally {
    zip.close()
  }
}
async function describe(path: string, kind: BackupInfo['kind']): Promise<BackupInfo> {
  const s = await stat(path)
  const base = { path, fileName: basename(path), size: s.size, createdAt: new Date((kind !== 'migration' && timeOf(basename(path))) || s.mtimeMs).toISOString(), kind }
  try {
    if (/\.db$/i.test(path)) return { ...base, format: 'db', ...(s.size === 0 && { broken: true }) }
    const head = await sealedHeader(path)
    if (head) return { ...base, ...head, fileName: basename(isSplitPath(path) ? splitBase(path) : path), ...(isSplitPath(path) && { size: (await findParts(path)).size }), format: 'v5', sealed: true }
    if (isSplitPath(path)) {
      const { parts, size } = await findParts(path)
      return { ...base, fileName: basename(splitBase(path)), size, format: (await tail(parts.at(-1)!)).includes(MANIFEST_NAME) ? 'v5' : 'legacy' }
    }
    const zip = await ZipReader.open(path)
    try {
      if (!zip.find(MANIFEST_NAME)) return { ...base, format: 'legacy' }
      const m = await readManifest(zip)
      return { ...base, createdAt: m.createdAt, format: 'v5', ...(m.damaged && { broken: true }) }
    } finally {
      zip.close()
    }
  } catch {
    // 목록에서 빼면 백업이 사라진 것으로 보인다
    return { ...base, fileName: basename(isSplitPath(path) ? splitBase(path) : path), format: 'v5', broken: true }
  }
}
/** ZIP의 파일 목록은 끝에 있고 v5 백업의 목록 파일은 항상 마지막 항목이다. 조각을 합치지 않고 형식을 알 수 있다. */
async function tail(path: string): Promise<Buffer> {
  const f = await open(path, 'r')
  try {
    const { size } = await f.stat()
    const b = Buffer.alloc(Math.min(size, 65_536))
    await f.read(b, 0, b.length, size - b.length)
    return b
  } finally {
    await f.close()
  }
}
