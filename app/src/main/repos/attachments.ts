import { randomUUID } from 'node:crypto'
import { closeSync, constants, copyFileSync, existsSync, mkdirSync, openSync, readdirSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { copyFile, readFile, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOO_BIG } from '../../shared/file-link'
import { tr } from '../../shared/i18n'
import type { Attachment, AttachmentUndo, TrashedFile } from '../../shared/types'
import type { AppContext } from '../context'
import { isInside } from '../db/paths'
import { chunk, qs, type Row, type Sqlite } from '../db/sqlite'
import { FileLocked, isLocked, onFile } from '../locked'
import { ImageLayers } from './image-layers'

export const MAX_ATTACHMENT_BYTES = 100 * 1024 * 1024
export const FILE_SCHEME = 'snotion-file'
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg', '.avif'])
const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.bmp': 'image/bmp', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.avif': 'image/avif', '.pdf': 'application/pdf', '.txt': 'text/plain', '.md': 'text/markdown', '.csv': 'text/csv',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.zip': 'application/zip', '.json': 'application/json',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
}
export const mimeOf = (p: string): string => MIME[extname(p).toLowerCase()] ?? 'application/octet-stream'

/** 양쪽 OS에서 모두 유효한 파일명으로 정리 */
export function safeFileName(name: string): string {
  const cleaned = name.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim()
  return (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(cleaned) ? `_${cleaned}` : cleaned) || 'file'
}

/**
 * 첨부 폴더(이름은 기록 ID)를 가리키는 곳이 있는지. 기록을 복제하면 본문만 복사하고 합치면 파일을 함께 가리키므로 다른 기록의 폴더를 쓸 수 있다.
 * 파일 이름은 본문에 %20처럼 바뀌어 적히므로 폴더로 찾는다. 파일이 조금 남는 쪽이 지워지는 쪽보다 낫다.
 */
export function folderUsed(db: Sqlite, folder: string, o: { schema?: 'main' | 'src'; except?: string } = {}): boolean {
  const s = o.schema ?? 'main'
  const has = (col: string): string => `instr(${col}, :id) > 0`
  // 빈 문자열은 어느 기록의 ID도 아니다
  return !!db.get(
    `SELECT 1 AS x FROM ${s}.entries WHERE id <> :except AND (${has('content')} OR ${has('cover')})
     UNION ALL SELECT 1 FROM ${s}.attachments WHERE entry_id <> :except AND ${has('file_path')}
     UNION ALL SELECT 1 FROM ${s}.templates WHERE ${has('content')}
     UNION ALL SELECT 1 FROM ${s}.drafts d JOIN ${s}.entries e ON e.id = d.entry_id WHERE e.id <> :except AND ${has('d.content')}
     UNION ALL SELECT 1 FROM ${s}.snapshots WHERE entry_id <> :except AND ${has('content')}
     LIMIT 1`, { id: folder, except: o.except ?? '' })
}

/** 같은 디스크면 이름만 바꾸고, 아니면 복사한 뒤 지운다 */
function moveFile(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true })
  try {
    renameSync(from, to)
  } catch (e) {
    if (isLocked(e)) throw new FileLocked(from, e)
    if ((e as NodeJS.ErrnoException).code !== 'EXDEV') throw e
    copyFileSync(from, to)
    try {
      onFile(from, () => rmSync(from, { force: true }))
    } catch (x) {
      rmSync(to, { force: true })
      throw x
    }
  }
}
/** 비어 있는 폴더만 지운다 */
function dropEmpty(dir: string): void {
  try {
    rmdirSync(dir)
  } catch {
    /* 다른 파일이 남아 있는 폴더 */
  }
}
const TRASH_DAYS = 30
const DAY = 86_400_000
const dirsIn = (d: string): string[] => readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(d, e.name))
/** 옮긴 때를 폴더 이름으로 쓴다. 윈도우에서는 이름에 :을 쓸 수 없다 */
const stampOf = (d: Date): string => d.toISOString().replace(/[:.]/g, '-')
const timeOf = (stamp: string): number => {
  const m = /^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z/.exec(stamp)
  return m ? Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) : Number.NaN
}

export class AttachmentRepo {
  constructor(private ctx: AppContext) {}

  readonly layers = new ImageLayers(() => this.ctx.paths.imageLayers)
  /** 레이어 자료의 짝인 그림이 있을 수 있는 곳 */
  private readonly pictures = (): string[] => [this.ctx.paths.attachments, this.ctx.paths.attachmentTrash]
  /** 그림이 첨부에도 휴지통에도 없는 레이어 자료를 지운다 */
  sweepLayers = (): Promise<void> => this.layers.sweep(this.pictures)
  /** 바꾼 그림의 예전 자료만 지운다 */
  forgetLayers = (name: string): Promise<void> => this.layers.forget(name, this.pictures())
  /** 그림을 지웠거나 바꾸었다. 지우는 일을 기다리게 하지 않는다. 실패하면 하루에 한 번 치울 때 다시 한다 */
  private sweepSoon(): void {
    void this.sweepLayers().catch((e: unknown) => console.error('레이어 자료를 치우지 못했습니다', e))
  }

  private map = (r: Row): Attachment => {
    const file = this.resolvePath(r.file_path, r.entry_id)
    return {
      id: r.id, entryId: r.entry_id, fileName: r.file_name, filePath: r.file_path, mimeType: r.mime_type, fileSize: r.file_size, createdAt: r.created_at,
      isImage: IMAGE_EXT.has(extname(r.file_name).toLowerCase()), url: file ? this.toUrl(file) : null, ref: file ? this.toRef(file) : r.file_path
    }
  }

  list(entryId: string): Attachment[] {
    return this.ctx.db.all('SELECT * FROM attachments WHERE entry_id = ? ORDER BY created_at, rowid', [entryId]).map(this.map)
  }
  listAll(): Attachment[] {
    return this.ctx.db.all('SELECT a.* FROM attachments a JOIN entries e ON e.id = a.entry_id AND e.deleted_at IS NULL ORDER BY a.created_at DESC').map(this.map)
  }
  get(id: string): Attachment | null {
    const r = this.ctx.db.get('SELECT * FROM attachments WHERE id = ?', [id])
    return r ? this.map(r) : null
  }

  /**
   * 본문/DB의 첨부 참조를 실제 파일로 해석한다. 데이터 폴더 밖의 파일은 반환하지 않는다.
   * 1) 상대경로 <entryId>/<file> (v5가 쓰는 형식. 구버전 앱도 attachments 기준 상대경로로 해석한다) 또는 attachments/<entryId>/<file>
   * 2) 구버전 Windows 절대경로 C:\...\attachments\<entryId>\<file> → 꼬리 두 조각을 현재 첨부 폴더에 대응
   * 3) 파일명만 있거나 기록 폴더가 다르면 해당 기록 폴더에서 같은 이름을 찾는다
   */
  resolvePath(ref: string, entryId?: string): string | null {
    const root = this.ctx.paths.attachments
    for (const cand of refCandidates(ref)) {
      const parts = cand.replace(/\\/g, '/').split('/').filter(Boolean)
      const i = parts.map((p) => p.toLowerCase()).lastIndexOf('attachments')
      const tails: string[][] = []
      if (i >= 0 && parts.length - i >= 2) tails.push(parts.slice(i + 1))
      else if (parts.length === 2) tails.push(parts)
      if (entryId && parts.length) tails.push([entryId, parts[parts.length - 1]!])
      for (const t of tails) {
        if (t.some((s) => s === '..')) continue
        const hit = findFile(join(root, ...t))
        if (hit && isInside(root, hit)) return hit
      }
      if (isAbsolute(cand) && isInside(root, cand) && existsSync(cand)) return resolve(cand)
    }
    return null
  }

  toRef(file: string): string {
    return relative(this.ctx.paths.attachments, file).split(sep).join('/')
  }
  /** 이번에 켠 뒤 바꿔 저장한 파일과 그 횟수 */
  private readonly edits = new Map<string, number>()
  toUrl(file: string): string {
    // 화면은 한 번 읽은 그림을 다시 읽지 않는다. 바꾼 그림은 주소를 달리해야 가리기 전의 그림이 보이지 않는다
    const n = this.edits.get(file)
    return `${FILE_SCHEME}://local/${relative(this.ctx.paths.attachments, file).split(sep).map(encodeURIComponent).join('/')}${n ? `?v=${n}` : ''}`
  }
  /** 파일의 내용을 바꾸었다. 크기는 적지 않는다. 맞추기가 다른 프로그램에서 고친 파일과 같이 찾아 새 첨부로 알린다 */
  touched(file: string, entryId: string): void {
    this.renew(file)
    this.ctx.changed('attachments', [entryId])
  }
  private renew(file: string): void {
    this.edits.set(file, (this.edits.get(file) ?? 0) + 1)
  }
  /** snotion-file:// 요청 → 파일 경로 (첨부 폴더 내부만) */
  fromUrl(url: string): string | null {
    const u = new URL(url)
    if (u.host !== 'local') return null
    const p = join(this.ctx.paths.attachments, ...u.pathname.split('/').filter(Boolean).map(decodeURIComponent))
    return isInside(this.ctx.paths.attachments, p) && existsSync(p) ? p : null
  }

  resolveMany(refs: string[], entryId?: string): Record<string, string | null> {
    return Object.fromEntries(refs.map((r) => {
      const f = this.resolvePath(r, entryId)
      return [r, f ? this.toUrl(f) : null]
    }))
  }

  private target(entryId: string, name: string): string {
    return this.free(join(this.ctx.paths.attachments, safeFileName(entryId)), name)
  }
  /** 폴더에서 아직 쓰지 않는 이름. 같은 이름이 있으면 번호를 붙인다 */
  private free(dir: string, name: string): string {
    mkdirSync(dir, { recursive: true })
    const { name: base, ext } = parse(safeFileName(name))
    let out = join(dir, base + ext)
    for (let i = 1; existsSync(out); i++) out = join(dir, `${base}_${i}${ext}`)
    return out
  }
  private insert(entryId: string, file: string, mime?: string): Attachment {
    const id = randomUUID()
    this.ctx.db.run('INSERT INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size) VALUES (?,?,?,?,?,?)', [id, entryId, basename(file), file, mime || mimeOf(file), statSync(file).size])
    this.ctx.changed('attachments', [entryId])
    return this.get(id)!
  }

  async addFiles(entryId: string, paths: string[]): Promise<Attachment[]> {
    const out: Attachment[] = []
    for (const p of paths) {
      const s = await stat(p)
      if (!s.isFile()) continue
      if (s.size > MAX_ATTACHMENT_BYTES) throw new Error(`${tr(TOO_BIG)}: ${basename(p)}`)
      out.push(this.insert(entryId, await this.copyIn(entryId, p)))
    }
    return out
  }
  /**
   * 이름이 하나뿐인 파일을 베껴 넣는다. 첨부에 적는 일과 also는 함께 되거나 함께 안 된다.
   * 도중에 꺼져 목록에 없이 남은 파일은 다 베끼지 못한 것일 수 있어 다시 베낀다. copied: 다 베낀 뒤, 적기 전에 할 일
   */
  async bring(entryId: string, from: string, copied: (to: string) => Promise<void>, also: (made: Attachment) => void): Promise<Attachment> {
    const name = basename(from)
    const { size } = await stat(from)
    if (size > MAX_ATTACHMENT_BYTES) throw new Error(`${TOO_BIG}: ${name}`)
    const dir = join(this.ctx.paths.attachments, safeFileName(entryId))
    const to = join(dir, name)
    const had = this.list(entryId).find((a) => a.fileName === name)
    // 같은 이름의 첨부가 이미 있다. 덮지 않고 그것과 잇는다
    if (had?.url) {
      also(had)
      return had
    }
    mkdirSync(dir, { recursive: true })
    await copyFile(from, to)
    if ((await stat(to)).size !== size) throw new Error(tr('첨부 폴더로 옮기지 못했습니다: {name}', { name }))
    await copied(to)
    try {
      return this.ctx.db.tx(() => {
        const made = this.insert(entryId, to)
        also(made)
        return made
      })
    } catch (e) {
      rmSync(to, { force: true })
      throw e
    }
  }
  /**
   * 여러 파일을 한 번에 넣는다. 모두 베낀 뒤 한 트랜잭션에서 write를 부른다. write는 기록을 만들거나 고치고, attach를 불러 베낀 것을 첨부에 적는다.
   * 하나라도 안 되면 모두 물리고 베낀 것을 지운다. layers: 그 그림을 다시 고치는 자료
   */
  async bringAll<R>(entryId: string, files: readonly { from: string; name: string; layers: Uint8Array | null }[], write: (attach: () => Attachment[]) => R): Promise<R> {
    const copied: string[] = []
    try {
      for (const f of files) {
        const { size } = await stat(f.from)
        if (Math.max(size, f.layers?.byteLength ?? 0) > MAX_ATTACHMENT_BYTES) throw new Error(`${tr(TOO_BIG)}: ${f.name}`)
        const to = await this.copyIn(entryId, f.from, f.name)
        copied.push(to)
        if ((await stat(to)).size !== size) throw new Error(tr('첨부 폴더로 옮기지 못했습니다: {name}', { name: f.name }))
        if (f.layers) this.layers.keep(await readFile(to), f.layers)
      }
      return this.ctx.db.tx(() => write(() => copied.map((to) => this.insert(entryId, to))))
    } catch (e) {
      for (const to of copied) rmSync(to, { force: true })
      dropEmpty(join(this.ctx.paths.attachments, safeFileName(entryId)))
      throw e
    }
  }
  /** 이름을 고른 뒤 복사가 시작되기 전에 같은 이름의 파일이 생길 수 있다. 덮어쓰지 않고 다음 이름을 쓴다 */
  private async copyIn(entryId: string, from: string, name = basename(from)): Promise<string> {
    for (let i = 0; ; i++) {
      const dest = this.target(entryId, name)
      try {
        await copyFile(from, dest, constants.COPYFILE_EXCL)
        return dest
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || i > 100) throw e
      }
    }
  }
  /** layers: 이 그림을 다시 고치는 자료 */
  addBytes(entryId: string, bytes: Uint8Array, fileName: string, mimeType: string, layers: Uint8Array | null = null): Attachment {
    if (Math.max(bytes.byteLength, layers?.byteLength ?? 0) > MAX_ATTACHMENT_BYTES) throw new Error(`${tr(TOO_BIG)}.`)
    if (layers) this.layers.keep(bytes, layers)
    const { dest, fd } = this.claim(entryId, fileName)
    try {
      try {
        writeFileSync(fd, bytes)
      } finally {
        closeSync(fd)
      }
      return this.insert(entryId, dest, mimeType)
    } catch (e) {
      // 쓰다 만 파일이 남으면 다음에 붙이는 것의 이름이 달라진다
      rmSync(dest, { force: true })
      throw e
    }
  }
  /** 빈 새 파일을 만들어 연다. 이름을 고른 뒤 같은 이름의 파일이 생겼으면 copyIn처럼 다음 이름을 쓴다 */
  private claim(entryId: string, name: string): { dest: string; fd: number } {
    for (let i = 0; ; i++) {
      const dest = this.target(entryId, name)
      try {
        return { dest, fd: openSync(dest, 'wx') }
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || i > 100) throw e
      }
    }
  }
  /** 이 첨부의 파일을 다른 기록도 쓰는지 */
  shared(id: string): boolean {
    const a = this.get(id)
    const file = a && this.resolvePath(a.filePath, a.entryId)
    return !!file && this.usedElsewhere(a, file)
  }
  private usedElsewhere(a: Attachment, file: string): boolean {
    // 합친 기록은 원래 기록과 같은 파일을 가리킨다
    const same = this.ctx.db.all('SELECT entry_id, file_path FROM attachments WHERE id <> ? AND file_name = ?', [a.id, a.fileName])
    return same.some((r) => this.resolvePath(r['file_path'], r['entry_id']) === file) || this.folderShared(file, a.entryId)
  }
  private folderShared(file: string, entryId: string): boolean {
    const folder = this.toRef(file).split('/')[0]!
    return (folder !== entryId && !!this.ctx.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [folder])) || folderUsed(this.ctx.db, folder, { except: entryId })
  }
  /** 이 파일을 다른 기록도 쓸 수 있는지. 본문의 참조만 있고 첨부 목록에는 없는 그림도 본다 */
  fileShared(file: string, entryId: string): boolean {
    const rows = this.ctx.db.all('SELECT entry_id, file_path FROM attachments WHERE entry_id <> ? AND file_name = ?', [entryId, basename(file).normalize('NFC')])
    return rows.some((r) => this.resolvePath(r['file_path'], r['entry_id']) === file) || this.folderShared(file, entryId)
  }
  /** 휴지통에서 이 파일을 둘 자리 */
  private trashPath(entryId: string, file: string, now = new Date()): string {
    return this.free(join(this.ctx.paths.attachmentTrash, safeFileName(entryId), stampOf(now)), basename(file))
  }
  /**
   * from을 to에 놓는다. 그 자리에 있던 파일은 기록의 휴지통으로 옮기고, 사본이 이미 있으면 덮어쓴다. 하지 못하면 처음대로 둔다.
   * 돌려주는 함수는 예전 파일을 제자리에 되돌린다
   */
  exchange(from: string, to: string, old: { trash: string } | { copy: string } | null): () => void {
    const stored = old && 'trash' in old ? this.trashPath(old.trash, to) : null
    const back = (): void => {
      this.renew(to)
      if (stored) {
        rmSync(to, { force: true })
        moveFile(stored, to)
        this.tidyTrash(stored)
      } else if (old && 'copy' in old) copyFileSync(old.copy, to)
      else rmSync(to, { force: true })
    }
    if (stored) {
      try {
        moveFile(to, stored)
      } catch (e) {
        this.tidyTrash(stored)
        throw e
      }
    }
    try {
      renameSync(from, to)
    } catch (e) {
      if (stored) back()
      throw isLocked(e) ? new FileLocked(to, e) : e
    }
    // 다른 컴퓨터에서 가린 그림이 왔을 때, 화면에 가리기 전의 그림이 남지 않게 한다
    this.renew(to)
    this.sweepSoon()
    return back
  }
  /** 다른 기록이 쓰는 파일은 두고 목록에서만 뺀다. 아니면 파일을 AttachmentTrash로 옮겨 30일 동안 둔다 */
  remove(id: string, now = new Date()): AttachmentUndo | null {
    const a = this.get(id)
    if (!a) return null
    const file = this.resolvePath(a.filePath, a.entryId)
    let to: string | null = null
    if (file && !this.usedElsewhere(a, file)) {
      to = this.trashPath(a.entryId, file, now)
      moveFile(file, to)
    }
    try {
      this.ctx.db.run('DELETE FROM attachments WHERE id = ?', [id])
    } catch (e) {
      if (file && to) moveFile(to, file)
      throw e
    }
    this.ctx.changed('attachments', [a.entryId])
    return {
      id, entryId: a.entryId, fileName: a.fileName, filePath: a.filePath, mimeType: a.mimeType, fileSize: a.fileSize, createdAt: a.createdAt,
      file: file && this.toRef(file), stored: to && relative(this.ctx.paths.attachmentTrash, to).split(sep).join('/')
    }
  }
  undoRemove(u: AttachmentUndo): void {
    const { db, paths } = this.ctx
    if (this.get(u.id)) return
    if (!db.get('SELECT 1 AS x FROM entries WHERE id = ?', [u.entryId])) throw new Error(tr('첨부가 있던 기록이 없어 되돌리지 못했습니다.'))
    let [name, path] = [u.fileName, u.filePath]
    let undo = (): void => {}
    if (u.stored && u.file) {
      const from = join(paths.attachmentTrash, ...u.stored.split('/'))
      const want = join(paths.attachments, ...u.file.split('/'))
      if (!isInside(paths.attachmentTrash, from) || !isInside(paths.attachments, want)) throw new Error(tr('첨부를 되돌릴 수 없는 위치입니다.'))
      if (!existsSync(from)) throw new Error(tr('‘{name}’ 파일이 남아 있지 않아 되돌리지 못했습니다.', { name: u.fileName }))
      const to = this.free(dirname(want), basename(want))
      moveFile(from, to)
      undo = () => moveFile(to, from)
      if (to !== want) [name, path] = [basename(to), to]
    }
    try {
      db.run('INSERT INTO attachments (id,entry_id,file_name,file_path,mime_type,file_size,created_at) VALUES (?,?,?,?,?,?,?)', [u.id, u.entryId, name, path, u.mimeType, u.fileSize, u.createdAt])
    } catch (e) {
      undo()
      throw e
    }
    if (u.stored) this.tidyTrash(join(paths.attachmentTrash, ...u.stored.split('/')))
    this.ctx.changed('attachments', [u.entryId])
  }
  /** 옮겨 둔 파일을 꺼낸 뒤 비어 버린 폴더를 지운다 */
  private tidyTrash(file: string): void {
    const dir = dirname(file)
    for (const d of [dir, dirname(dir)]) if (d !== this.ctx.paths.attachmentTrash) dropEmpty(d)
  }
  /** 기록이 없어진 파일은 붙일 곳이 없어 빼고, 다른 파일처럼 30일 뒤에 지운다 */
  trash(now = new Date()): TrashedFile[] {
    const root = this.ctx.paths.attachmentTrash
    if (!existsSync(root)) return []
    const folders = dirsIn(root)
    const titles = new Map<string, string>()
    for (const ids of chunk(folders.map((d) => basename(d)))) for (const r of this.ctx.db.all(`SELECT id, title FROM entries WHERE id IN (${qs(ids.length)})`, ids)) titles.set(r.id, r.title)
    const out: TrashedFile[] = []
    for (const folder of folders) {
      const entryId = basename(folder)
      const entryTitle = titles.get(entryId)
      if (entryTitle === undefined) continue
      for (const dir of dirsIn(folder)) {
        const at = timeOf(basename(dir))
        if (Number.isNaN(at)) continue
        for (const f of readdirSync(dir, { withFileTypes: true })) {
          if (!f.isFile()) continue
          out.push({
            stored: `${entryId}/${basename(dir)}/${f.name}`, entryId, entryTitle, fileName: f.name.normalize('NFC'), fileSize: statSync(join(dir, f.name)).size,
            deletedAt: new Date(at).toISOString(), daysLeft: Math.max(0, Math.ceil((at + TRASH_DAYS * DAY - now.getTime()) / DAY))
          })
        }
      }
    }
    return out.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt) || a.fileName.localeCompare(b.fileName, 'ko'))
  }
  private trashed(stored: string): string {
    const root = this.ctx.paths.attachmentTrash
    const parts = stored.split('/')
    const file = join(root, ...parts)
    if (parts.length !== 3 || parts.some((p) => !p || p === '.' || p === '..' || p.includes('\\')) || !isInside(root, file)) throw new Error(tr('휴지통에 있는 파일이 아닙니다.'))
    if (!existsSync(file)) throw new Error(tr('‘{name}’ 파일이 휴지통에 남아 있지 않습니다.', { name: parts[2]! }))
    return file
  }
  restoreTrash(stored: string): Attachment {
    const from = this.trashed(stored)
    const entryId = stored.split('/')[0]!
    const e = this.ctx.db.get('SELECT is_locked FROM entries WHERE id = ?', [entryId])
    if (!e) throw new Error(tr('첨부가 있던 기록이 없어 복원하지 못했습니다.'))
    if (e['is_locked']) throw new Error(tr('기록이 잠겨 있습니다. 잠금을 해제한 뒤 다시 하세요.'))
    const to = this.target(entryId, basename(from))
    moveFile(from, to)
    let a: Attachment
    try {
      a = this.insert(entryId, to)
    } catch (x) {
      moveFile(to, from)
      throw x
    }
    this.tidyTrash(from)
    return a
  }
  removeTrash(stored: string[]): number {
    const files = stored.map((x) => this.trashed(x))
    let failed: unknown
    for (const f of files) {
      try {
        onFile(f, () => rmSync(f, { force: true }))
        this.tidyTrash(f)
      } catch (e) {
        // 하나를 지우지 못해도 나머지는 지운다
        failed ??= e
      }
    }
    this.ctx.changed('attachments', [...new Set(stored.map((x) => x.split('/')[0]!))])
    this.sweepSoon()
    if (failed) throw failed
    return files.length
  }
  /** 옮겨 둔 지 30일이 지난 파일을 지운다 */
  expireTrash(now: Date): void {
    const root = this.ctx.paths.attachmentTrash
    if (!existsSync(root)) return
    for (const entry of dirsIn(root)) {
      const old = dirsIn(entry).filter((d) => timeOf(basename(d)) < now.getTime() - TRASH_DAYS * DAY)
      for (const d of old) rmSync(d, { recursive: true, force: true })
      if (old.length) dropEmpty(entry)
    }
  }
  /** 영구 삭제된 기록의 첨부 폴더를 지운다. 따로 지워 옮겨 둔 파일도 함께 지운다. 다른 곳에서 쓰는 폴더는 남긴다. 윈도우에서 다른 프로그램이 연 파일은 지우지 못하는데, 그래도 나머지는 지운다 */
  cleanup(entryIds: string[]): void {
    const { db, paths } = this.ctx
    const drop = (root: string, id: string): void => {
      const dir = join(root, id)
      if (!id || dir === root || !isInside(root, dir) || !existsSync(dir)) return
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch (e) {
        console.error('첨부 폴더를 지우지 못했습니다', e)
      }
    }
    for (const ids of chunk(entryIds)) {
      const alive = new Set(db.all(`SELECT id FROM entries WHERE id IN (${qs(ids.length)})`, ids).map((r) => r.id))
      for (const id of ids) {
        if (alive.has(id)) continue
        drop(paths.attachmentTrash, id)
        if (existsSync(join(paths.attachments, id)) && !folderUsed(db, id)) drop(paths.attachments, id)
      }
    }
    this.sweepSoon()
  }
}

function refCandidates(ref: string): string[] {
  // 구버전 이미지 크기 표기: #snotion-width=300, ' =300x200'
  const raw = ref.trim().replace(/^<|>$/g, '').replace(/#snotion-width=\d+$/i, '').replace(/\s+=\d+x\d*$/, '')
  const out = [raw]
  if (/^file:\/\//i.test(raw)) {
    try {
      out.push(fileURLToPath(raw, { windows: /^file:\/\/\/[a-z]:/i.test(raw) }))
    } catch {
      /* 잘못된 URL은 원문으로만 시도 */
    }
  }
  try {
    const dec = decodeURIComponent(raw)
    if (dec !== raw) out.push(dec)
  } catch {
    /* %가 포함된 일반 파일명 */
  }
  return out
}

/** macOS(NFD)와 Windows(NFC)의 한글 파일명 정규화 차이를 흡수한다 */
function findFile(p: string): string | null {
  if (existsSync(p)) return p
  const { dir, base } = parse(p)
  if (!existsSync(dir)) return null
  const want = base.normalize('NFC').toLowerCase()
  const hit = readdirSync(dir).find((n) => n.normalize('NFC').toLowerCase() === want)
  return hit ? join(dir, hit) : null
}
