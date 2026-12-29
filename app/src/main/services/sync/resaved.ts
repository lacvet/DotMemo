/** 다른 프로그램에서 고쳐 저장한 첨부를 새 첨부로 바꾼다. 까닭은 edited.ts에 있다 */
import { rm } from 'node:fs/promises'
import { basename } from 'node:path'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { FileLocked, isLocked } from '../../locked'
import { sha256File } from '../data/files'
import type { Delayed } from './delayed'
import type { Disk } from './disk'
import { COPIES, copyId, type Edited, editedId, editedRange, EMPTY, FIRST_LOOK, OFTEN, OFTEN_QUIET, QUIET, stampAt, stampOf, statOf } from './edited'
import { fetchFile, type SyncFolder } from './folder'
import type { Form } from './form'
import { DELETED, type Items } from './items'
import type { OpenedFiles } from './opened'
import type { Peers } from './peers'
import { CHUNK } from './port'
import type { Report } from './report'
import type { Rows } from './rows'
import type { SyncStore } from './store'
import type { Versions } from './versions'

export interface ResavedPort {
  core: Core
  store: SyncStore
  folder: Pick<SyncFolder, 'findFile' | 'isOwn'>
  items: Pick<Items, 'shaOf'>
  disk: Pick<Disk, 'locate' | 'fileOf' | 'folderOf' | 'isSwapping' | 'copyPath' | 'placed'>
  form: Pick<Form, 'noteForm' | 'formOf'>
  opened: Pick<OpenedFiles, 'has' | 'isStale' | 'follow'>
  rows: Pick<Rows, 'copyRow' | 'dropRow'>
  versions: Pick<Versions, 'isNew'>
  delayed: Pick<Delayed, 'held' | 'note'>
  report: Pick<Report, 'tellCopy' | 'titleOf'>
  peers: Pick<Peers, 'older'>
  now(): string
  breathe(): Promise<void>
  /** 앱을 끝내기 전의 마지막 맞추기인지 */
  last(): boolean
}
export class Resaved {
  constructor(private readonly port: ResavedPort) {}

  /** 마지막으로 맞춘 뒤 고쳐 저장한 첨부를 찾아 새 첨부로 바꾼다. 크기와 고친 시각이 그대로인 파일은 읽지 않는다 */
  async findEdited(): Promise<void> {
    const { core, store, disk, versions, delayed, peers, breathe, last } = this.port
    const { db } = core
    const all = db.all<{ id: string; entry_id: string; file_path: string; file_size: number; mark: string | null }>(
      "SELECT a.id, a.entry_id, a.file_path, a.file_size, m.value AS mark FROM attachments a JOIN sync_state s ON s.kind = 'attachment' AND s.id = a.id AND s.hash <> ? LEFT JOIN sync_meta m ON m.key = 'file/' || a.id",
      [DELETED])
    const changed: { id: string; mtime: number; first: boolean; known: boolean }[] = []
    for (let i = 0; i < all.length; i += CHUNK) {
      for (const a of all.slice(i, i + CHUNK)) {
        const file = disk.locate({ id: a.id, entryId: a.entry_id, filePath: a.file_path })
        const now = file && statOf(file)
        // 잠깐 없는 파일을 지운 것으로 보지 않는다. 엑셀은 다른 이름으로 저장한 뒤 바꿔치기한다
        if (now && stampOf(now) !== a.mark) {
          changed.push({ id: a.id, mtime: now.mtimeMs, first: !a.mark && now.size === a.file_size, known: !!a.mark?.includes(' ') })
        }
      }
      await breathe()
    }
    const until = Date.now() + FIRST_LOOK
    for (const { id, mtime, first, known } of changed) {
      if (first && Date.now() > until) continue
      const st = store.get('attachment', id)
      // 한 번도 올리지 않은 것은 올릴 때 다시 잰다
      if (!st || (!known && st.batch === 0 && versions.isNew(id, st))) continue
      try {
        const x = await this.look(id)
        if (typeof x === 'string') continue
        if (peers.older.length) delayed.note('older', x.file)
        else if (Date.now() - mtime < OFTEN_QUIET && !last() && this.isOften(id)) delayed.note('often', x.file)
        else await this.adopt(id, x)
      } catch (e) {
        if (!(e instanceof FileLocked)) throw e
        delayed.held.set(id, e)
      }
      await breathe()
    }
  }
  private isOften(id: string): boolean {
    const { core, now } = this.port
    const day = new Date(Date.parse(now()) - 86_400_000).toISOString()
    return core.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM sync_state WHERE kind = 'attachment' AND id > ? AND id < ? AND hash = ? AND at > ?", [...editedRange(id), DELETED, day]
    )!.n >= OFTEN
  }
  /** busy: 저장하는 도중일 수 있어 다음에 본다. 파일이 없으면 same이다 */
  async look(id: string): Promise<Edited | 'same' | 'busy'> {
    const { store, items, disk, form } = this.port
    const file = disk.fileOf(id)
    const s = file && statOf(file)
    if (!file || !s) return disk.isSwapping(disk.folderOf(id)) ? 'busy' : 'same'
    const stamp = stampOf(s)
    const mark = store.fileMark(id)
    if (mark === stamp) return 'same'
    if (mark?.startsWith(`${stamp} `)) return { file, sha: mark.slice(stamp.length + 1), size: s.size, stamp }
    const put = disk.placed.get(file)
    let sha = put?.stamp === stamp ? put.sha : ''
    if (!sha) {
      const age = Math.abs(Date.now() - s.mtimeMs)
      if (age < (s.size ? QUIET : EMPTY)) return 'busy'
      // 오래 비어 있는 파일은 고친 것으로 알리지 않는다. 다른 컴퓨터의 온전한 파일을 밀어낸다
      if (!s.size) return 'same'
      try {
        sha = await sha256File(file)
      } catch (e) {
        if (isLocked(e)) throw new FileLocked(file, e)
        return 'busy'
      }
      if (stampAt(file) !== stamp) return 'busy'
    }
    const same = sha === (mark?.startsWith('- ') ? mark.slice(2) : items.shaOf(id))
    store.setFileMark(id, same ? stamp : `${stamp} ${sha}`)
    if (same) await form.noteForm(id, file)
    return same ? 'same' : { file, sha, size: s.size, stamp }
  }
  /** 고친 파일을 이 첨부의 새 내용으로 받아들인다. 그사이 또 바뀌었거나 보내면 안 되는 파일이면 false */
  async adopt(id: string, x: Edited): Promise<boolean> {
    const { core, folder, items, form, opened } = this.port
    const a = core.attachments.get(id)
    const kind = a && (await form.formOf(a, x.file, x.stamp, items.shaOf(id), a.fileSize))
    if (!kind || kind === 'odd' || !(await this.keepReceived(a, x))) return false
    // 다른 컴퓨터가 올린 내용이면 받은 파일을 놓고 적기 전에 꺼진 것이다. 열어 둔 프로그램은 모르는 내용이다
    const seen = opened.has(x.file) && (await folder.findFile(x.sha, x.size))
    return this.replace(id, x, kind === 'raw', !!seen && !folder.isOwn(seen))
  }
  /**
   * 앱에서 연 뒤에 다른 컴퓨터의 파일로 바뀐 자리에 저장했다. 그 프로그램은 바뀌기 전의 내용을 고친 것이므로, 덮인 파일을 폴더에서 받아 충돌 사본으로 남긴다.
   * 아직 할 수 없으면 false
   */
  private async keepReceived(a: Attachment, x: Edited): Promise<boolean> {
    const { core, folder, items, disk, opened, rows, report } = this.port
    const own = items.shaOf(a.id)
    if (!opened.isStale(x.file, a.id) || !own || core.attachments.get(copyId(a.id, own))) return true
    const source = await folder.findFile(own, a.fileSize)
    if (!source) return true
    if (this.isCrowded(a.entryId)) return false
    const copy = disk.copyPath(x.file, own)
    if (!(await fetchFile(source, copy, own))) return false
    if (stampAt(x.file) !== x.stamp || !core.attachments.get(a.id)) {
      await rm(copy, { force: true })
      return false
    }
    core.db.tx(() => rows.copyRow(a, copyId(a.id, own), own, copy, true))
    report.tellCopy(a.entryId, basename(copy))
    return true
  }
  /** 이 기록에 충돌 사본이 하루 동안 너무 많이 생겼는지 */
  isCrowded(entry: string): boolean {
    const { core, delayed, report, now } = this.port
    const day = new Date(Date.parse(now()) - 86_400_000).toISOString()
    const { n } = core.db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM attachments a JOIN sync_state s ON s.kind = 'attachment' AND s.id = a.id WHERE a.entry_id = ? AND a.file_name LIKE '% (충돌 사본)%' AND s.at > ?",
      [entry, day])!
    if (n < COPIES) return false
    delayed.note('full', report.titleOf(entry))
    return true
  }
  /** 고친 첨부를 새 첨부로 바꾼다. 그사이 또 바뀌었으면 false */
  private replace(id: string, x: Edited, raw: boolean, theirs: boolean): boolean {
    const { core, store, opened, rows } = this.port
    const next = editedId(id, x.sha)
    const done = core.db.tx(() => {
      const a = core.attachments.get(id)
      if (!a || next === id || stampAt(x.file) !== x.stamp) return false
      rows.copyRow(a, next, x.sha, x.file, false)
      store.setRaw(next, raw)
      rows.dropRow(id)
      return true
    })
    if (done) opened.follow(x.file, id, theirs ? undefined : next)
    return done
  }
}
