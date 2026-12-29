/** 데이터 서비스(백업·가져오기·내보내기·통계·잠금·클립보드) 조립 지점 */
import { sentences, tr } from '../../shared/i18n'
import { statfsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app, BrowserWindow, dialog, shell } from 'electron'
import type { DataScope, SNotionEvents } from '../../shared/api'
import type { FileSearchMode } from '../../shared/types'
import { SEALED_EXT } from '../../shared/backup-password'
import type { Core } from '../core'
import type { Pictures } from '../tools/common/host'
import { registerApi } from '../ipc'
import { BackupService } from './backup-service'
import { STATUS_FILE } from './backup-status'
import { pasteImage, writeClipboard } from './clipboard'
import { ExportApi } from './export-api'
import type { FormsApi } from './forms'
import type { NotesIn } from './notes-in'
import type { TableImport } from './table-import'
import { type FilesHost, LazyFileSearch } from './file-search/lazy'
import { LockService } from './lock'
import { readImage, replaceImage } from './image-edit'
import { attachmentFile, canOpen } from './open-file'
import { thisComputer } from '../platform/in-use'
import { logError } from '../platform/log'
import { SyncService } from './sync'
import { Checkpoint } from './checkpoint'
import { WorkerRunner } from './runner'
import { warmUp } from './warm'
import { hiddenFromAi } from './ai/skip'
import { decisions } from './stats/decisions'
import { projectLines } from './stats/project-lines'
import { overview } from './stats/overview'
import { related } from './stats/related'
import { wordFrequency } from './stats/words'

export interface ServiceHost {
  broadcast<K extends keyof SNotionEvents>(event: K, payload: SNotionEvents[K]): void
}
export interface Services {
  isLocked(): boolean
  pictures: Pictures
  /** 잠그거나(locking) DB를 점검하기 직전에 저장시키는 일. 그 뒤에는 어느 창도 저장할 수 없다 */
  beforeLock(fn: (locking: boolean) => Promise<unknown>): void
  /** 잠금을 풀자마자, 창들이 알기 전에 부를 일 */
  onUnlock(fn: () => void): void
  /** 저장한 뒤 잠근다. 비밀번호가 없으면 아무것도 하지 않는다 */
  lockNow(): Promise<void>
  /** 다른 컴퓨터의 변경을 반영하기 직전에 부를 일 */
  beforeSync(fn: () => Promise<unknown>): void
  /** 데이터가 바뀌었다 */
  dataChanged(scope: DataScope): void
  /** 두 컴퓨터 맞추기가 켜져 있다 */
  syncing(): boolean
  /** 첨부 읽기가 알아야 하는 창, 전원, 메모리, 그림을 읽는 화면 */
  filesHost(host: FilesHost): void
  /** 회사 정책이 AI를 껐으면 까닭을 주는 것 */
  aiRule(fn: () => string | null): void
  /** 찍은 그림의 글자를 읽는다. 어디에도 적지 않는다 */
  readPicture: LazyFileSearch['readPicture']
  /** 첫 창이 떴다. 이때부터 첨부 읽기를 돌린다 */
  watchFiles(): void
  /** 앱 종료 직전 정리 */
  shutdown(): Promise<void>
}

const isE2E = !!process.env['SNOTION_E2E']
const background = !isE2E || process.env['SNOTION_BACKGROUND'] === '1'

export function installServices(core: Core, host: ServiceHost): Services {
  const progress = (task: string, percent: number, message: string): void => host.broadcast('progress', { task, percent, message })
  const runner = new WorkerRunner()
  const computer = thisComputer(app.getPath('userData'))
  const backup = new BackupService(core, runner, { appVersion: app.getVersion(), progress, computer, statusFile: join(app.getPath('userData'), STATUS_FILE), statusChanged: (s) => host.broadcast('backup:changed', s), onError: logError })
  let beforeLock = async (_locking: boolean): Promise<unknown> => null
  let unlocked = (): void => {}
  let aiRule = (): string | null => null
  const lock = new LockService(core.paths, (s) => {
    if (s.unlocked) unlocked()
    host.broadcast('lock:changed', s)
  })
  const exporter = new ExportApi(core, (percent, message) => progress('export', percent, message))
  /** 양식 코드는 처음 쓸 때 읽는다 */
  let formsApi: Promise<FormsApi> | undefined
  const forms = (): Promise<FormsApi> => (formsApi ??= import('./forms').then((m) => new m.FormsApi(join(app.getPath('userData'), 'forms.json'), (entryId) => exporter.formHost(entryId), isE2E)))
  let tableImport: Promise<TableImport> | undefined
  const tables = (): Promise<TableImport> => (tableImport ??= import('./table-import').then((m) => new m.TableImport({
    core, reader: () => new WorkerRunner({ maxOldGenerationSizeMb: 400 }), progress: (percent, message) => progress('table-import', percent, message)
  })))
  let noteReader: Promise<NotesIn> | undefined
  const notesIn = (): Promise<NotesIn> => (noteReader ??= import('./notes-in').then((m) => new m.NotesIn(core, (n, m2) => progress('notes-in', n, m2))))
  let beforeSync = async (): Promise<unknown> => null
  const sync = new SyncService(core, {
    configFile: join(app.getPath('userData'), 'sync.json'), name: computer.name, platform: process.platform,
    flush: () => beforeSync(),
    changed: (s) => host.broadcast('sync:changed', s),
    // 잠긴 화면에 기록 제목을 보이지 않는다
    conflict: (list) => { if (!lock.isLocked()) host.broadcast('sync:conflict', list) },
    joined: (j) => { if (!lock.isLocked()) host.broadcast('sync:joined', j) },
    onError: (e) => logError('sync', e)
  })
  const searchMode = (): FileSearchMode => {
    const mode = core.settings.get('v5_file_search', 'all')
    return mode === 'off' || mode === 'docs' ? mode : 'all'
  }
  // 첨부 읽기는 자기 작업자를 쓴다. 멈출 때 백업 같은 다른 작업까지 끊지 않는다
  const files = new LazyFileSearch({
    paths: () => core.paths,
    mode: searchMode,
    data: () => core.db,
    runner: new WorkerRunner({ maxOldGenerationSizeMb: 512 }),
    freeBytes: (dir) => {
      const disk = statfsSync(dirname(dir))
      return disk.bavail * disk.bsize
    },
    // 잠긴 화면에 파일과 기록의 이름을 보내지 않는다
    broadcast: (state) => { if (!lock.isLocked()) host.broadcast('filesearch:changed', state) },
    onError: (e) => logError('file-search', e)
  })
  const checkpoint = new Checkpoint({ file: () => `${core.db.path}-wal`, open: () => core.db.raw.isOpen, run: () => runner.run('checkpoint', { dataDir: core.paths.dataDir }), onError: (e) => logError('checkpoint', e) })
  const stopSync = core.beforeClose
  core.beforeClose = async () => {
    await files.halt()
    await stopSync()
    // 앞의 둘이 멈추면서 저장할 수 있으므로 맨 뒤에 멈춘다
    await checkpoint.halt()
  }
  warmUp(core)
  if (background) sync.start()
  void backup.recover().catch((e: unknown) => logError('recover', e))
  if (background) backup.startBackground()

  /** 복원으로 잠금 파일이 생기거나 없어질 수 있다 */
  const withLockState = async <R>(work: Promise<R>): Promise<R> => {
    const before = lock.state().enabled
    const r = await work
    if (lock.state().enabled !== before) host.broadcast('lock:changed', lock.state())
    return r
  }

  const pictures: Pictures = {
    read: (ref, entryId) => readImage(core, ref, entryId),
    // 전에 연 적이 있는 그림이면, 다른 프로그램이 옛 내용을 덮어쓴 것으로 보여 가리기 전의 그림이 충돌 사본으로 남는다
    replace: (ref, entryId, bytes, stamp, layers) => replaceImage(core, ref, entryId, bytes, stamp, layers, (at) => sync.noteOpened(at)),
    async leftovers() {
      const { status, resume } = await sync.state()
      return { backup: !!(await backup.status()).lastAt, sync: { status, resume } }
    }
  }
  // 처음 찾을 때 불러온다
  let finder: Promise<ReturnType<typeof import('./file-search/find').findApi>> | null = null
  const find = () => (finder ??= import('./file-search/find').then((m) => m.findApi(core, searchMode)))
  const lockNow = async (): Promise<void> => {
    // 저장하지 못한 창이 있어도 잠근다. 그 본문은 창의 메모리와 초안에 남고 잠금을 풀면 다시 저장된다
    if (lock.state().enabled) await beforeLock(true).catch((e: unknown) => logError('before-lock', e))
    lock.lockNow()
  }

  registerApi({
    backup: {
      list: () => backup.list(),
      async create(target, password) {
        if (target) return backup.create(target, password)
        const ext = password === undefined ? '.zip' : SEALED_EXT
        const dir = core.settings.get('backup_default_path') || app.getPath('documents')
        const o = { title: tr('백업 저장'), defaultPath: join(dir, backup.suggestedName(password !== undefined)), filters: [{ name: password === undefined ? tr('DotMemo 백업') : tr('암호를 건 DotMemo 백업'), extensions: [ext.slice(1)] }] }
        const w = BrowserWindow.fromWebContents(this.event.sender)
        const r = w ? await dialog.showSaveDialog(w, o) : await dialog.showSaveDialog(o)
        if (r.canceled || !r.filePath) return null
        return backup.create(r.filePath.toLowerCase().endsWith(ext) ? r.filePath : `${r.filePath}${ext}`, password)
      },
      restore: (path, password) => withLockState(backup.restore(path, password)),
      remove: (path) => backup.remove(path),
      async runMaintenance() {
        // 점검하는 동안 저장이 기다리지 않도록 모든 창의 편집을 먼저 저장한다
        const error = await beforeLock(false)
        if (error) throw new Error(sentences(tr('편집 중인 내용을 저장하지 못해 점검을 멈췄습니다.'), String(error)))
        // 따로 연 창도 이 알림을 받는 동안 편집을 막는다
        progress('maintenance', 0, tr('점검 준비 중'))
        try {
          return await backup.maintenance()
        } finally {
          progress('maintenance', 100, tr('점검 완료'))
        }
      },
      status: () => backup.status(),
      preview: (path, password) => backup.preview(path, password),
      check: (path, password) => backup.check(path, password),
      entries: (path, password) => backup.entries(path, password),
      entryText: (path, id) => backup.entryText(path, id),
      restoreEntries: (path, ids) => backup.restoreEntries(path, ids),
      closeEntries: () => backup.closeEntries(),
      setSecondDir: (dir) => backup.setSecondDir(dir)
    },
    legacy: {
      inspect: (path, password) => backup.inspect(path, password),
      // 데이터 폴더를 따로 지정해 실행한 경우(테스트·개발)에는 실제 사용자 폴더를 살피지 않는다
      detect: () => backup.detect(process.env['SNOTION_DATA_DIR'] ? null : app.getPath('appData')),
      import: (path, mode, password) => withLockState(backup.importLegacy(path, mode === 'replace' ? 'replace' : 'merge', password))
    },
    notesIn: {
      inspect: async (paths) => (await notesIn()).inspect(paths),
      run: async (paths, project) => (await notesIn()).run(paths, project),
      cancel: async () => (await notesIn()).cancel()
    },
    exporter: {
      run(req) {
        return exporter.run(req, this.event.sender)
      },
      privacy: (ids) => runner.run('privacy', { dataDir: core.paths.dataDir, ids }),
      async importFiles(paths, projectId) {
        const { importFiles } = await import('./import-files')
        return importFiles(core, paths, projectId ?? null, (n, m) => progress('import-files', n, m))
      },
      async openFile(path) {
        const { openDocument } = await import('./order-file')
        return openDocument(core, path, () => aiRule())
      },
      undoEdit: async (undo) => (await import('./order-edit')).undoEdit(core, undo),
      saveMarkdownAs(markdown, format, name) {
        return exporter.saveMarkdownAs(markdown, format, name, this.event.sender)
      },
      saveCsv(csv, name) {
        return exporter.saveCsv(csv, name, this.event.sender)
      },
      saveXlsx(sheet, name) {
        return exporter.saveXlsx(sheet, name, this.event.sender)
      }
    },
    tables: {
      read: async (path, sheet) => (await tables()).read(path, sheet),
      create: async (req) => (await tables()).create(req),
      cancel: async () => (await tables()).cancel(),
      undo: async (id) => (await tables()).undo(id),
      last: async () => (await tables()).last()
    },
    forms: {
      async pick() {
        const { sender } = this.event
        return (await forms()).pick(sender)
      },
      inspect: async (path) => (await forms()).inspect(path),
      plain: async (markdown, entryId) => (await forms()).plain(markdown, entryId),
      async fill(req) {
        const { sender } = this.event
        return (await forms()).fill(req, sender)
      },
      async saveSample(kind) {
        const { sender } = this.event
        return (await forms()).saveSample(kind, sender)
      },
      open: async (path) => (await forms()).open(path)
    },
    stats: {
      overview: () => overview(core.db),
      report: (kind, anchor, options) => runner.run('report', { dataDir: core.paths.dataDir, kind, anchor, options, hide: options?.forAi ? [...hiddenFromAi(core)] : undefined }),
      review: (from, to, projects, forAi) => runner.run('review', { dataDir: core.paths.dataDir, from, to, projects, hide: forAi ? [...hiddenFromAi(core)] : undefined }),
      journals: async (anchor, projects) => (await import('./stats/report')).journalsWithText(core.db, anchor, projects),
      decisions: (o) => decisions(core.db, o),
      projectLines: (id) => projectLines(core.db, id),
      wordFrequency(entryId, limit = 50) {
        if (!entryId) return runner.run('wordFrequency', { dataDir: core.paths.dataDir, limit })
        const e = core.entries.require(entryId)
        return wordFrequency([`${e.title}\n${e.content}`], limit)
      }
    },
    links: { related: (id, limit) => related(core, id, limit) },
    tags: { guess: async (id, sure) => (await import('./order-fit')).guessFor(core, String(id), sure === true) },
    search: {
      files: async (q) => (await find()).files(q),
      filePlaces: async (id, text) => (await find()).filePlaces(id, text),
      filePiece: async (part) => (await find()).filePiece(part),
      fileState: async () => (await files.get()).state(),
      readFiles: async (again) => (await files.get()).read(!!again)
    },
    lock: {
      state: () => lock.state(),
      unlock: (password) => lock.unlock(password),
      lockNow,
      enable: (password) => lock.enable(password),
      change: (a, b) => lock.change(a, b),
      disable: (password) => lock.disable(password)
    },
    sync: { state: () => sync.state(), inspect: (path) => sync.inspect(path), enable: (path) => sync.enable(path), disable: () => sync.disable(), runNow: () => sync.runNow(), removePeer: (device, agreed) => sync.removePeer(device, agreed) },
    clipboard: { write: (data) => writeClipboard(data), writeMarkdown: async (md) => writeClipboard(await exporter.copy(md)), pasteImage: (entryId) => pasteImage(core, entryId) },
    attachments: {
      image: pictures.read,
      replaceImage: pictures.replace,
      async text(id) {
        const file = attachmentFile(core, id)
        if (!file) return null
        const { headText } = await import('./file-text')
        return headText(file)
      },
      async open(refOrId) {
        const file = attachmentFile(core, refOrId)
        if (file) sync.noteOpened(refOrId)
        if (!file || isE2E) return !!file
        if (!canOpen(file) || (await shell.openPath(file))) shell.showItemInFolder(file)
        return true
      },
      reveal(refOrId) {
        const file = attachmentFile(core, refOrId)
        // 폴더에서 이어서 여는 일이 많다
        if (file) sync.noteOpened(refOrId)
        if (file && !isE2E) shell.showItemInFolder(file)
        return !!file
      }
    }
  })

  return {
    isLocked: () => lock.isLocked(),
    pictures,
    beforeLock: (fn) => { beforeLock = fn },
    onUnlock: (fn) => { unlocked = fn },
    lockNow,
    beforeSync: (fn) => { beforeSync = fn },
    dataChanged: (scope) => { checkpoint.poke(); files.changed(scope) },
    syncing: () => sync.on,
    filesHost: (at) => files.use(at),
    aiRule: (fn) => { aiRule = fn },
    readPicture: (png, stopped) => files.readPicture(png, stopped),
    watchFiles: () => files.watch(),
    async shutdown() {
      await files.shutdown()
      await sync.shutdown()
      exporter.close()
      await backup.shutdown()
    }
  }
}
