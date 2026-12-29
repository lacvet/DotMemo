/** 첨부 파일이 이 컴퓨터에 놓이는 자리 */
import { existsSync, mkdirSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { basename, dirname, join, parse } from 'node:path'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import { isInside } from '../../db/paths'
import { FileLocked, isLocked } from '../../locked'
import { safeFileName } from '../../repos/attachments'
import { sha256File } from '../data/files'
import { copyName, QUIET, statOf } from './edited'
import { fetchFile } from './folder'

/** 적어 둔 첨부 경로의 폴더와 파일 이름. 예전에 적은 경로는 다른 운영체제의 것일 수 있다 */
const parts = (path: string): string[] => path.split(/[\\/]/)
const dirOf = (path: string): string | undefined => parts(path).at(-2)
const nameOf = (path: string): string => parts(path).at(-1)!.normalize('NFC')
/** 이 자리가 차 있으면 차례로 써 볼 이름. 요약값이 든 이름의 파일도 고쳐서 내용이 달라졌을 수 있다 */
const namesFor = (file: string, sha: string): string[] => {
  const { dir, name, ext } = parse(file)
  const one = `${name}_${sha.slice(0, 8)}`
  return [file, join(dir, `${one}${ext}`), ...Array.from({ length: 50 }, (_, i) => join(dir, `${one}_${i + 2}${ext}`))]
}

export class Disk {
  /** 이번에 받아 놓은 파일 → 그 내용. 여러 기록이 함께 쓰는 파일을 방금 고친 것으로 보고 미루지 않는다 */
  readonly placed = new Map<string, { stamp: string; sha: string }>()
  private ours = new Map<string, number>()
  private swapping = new Set<string>()

  constructor(private core: Pick<Core, 'attachments' | 'db' | 'paths'>) {}

  start(): void {
    this.placed.clear()
    this.ours.clear()
    this.swapping.clear()
  }
  fileOf(id: string): string | null {
    const a = this.core.attachments.get(id)
    return a && this.locate(a)
  }
  /** 이 첨부의 파일. 적힌 자리에 없으면 같은 이름의 파일을 대신 찾아 주는데, 다른 첨부가 쓰는 파일이면 없는 것으로 본다. 저장하느라 잠깐 없는 파일을 고친 것으로 보지 않게 한다 */
  locate(a: Pick<Attachment, 'id' | 'entryId' | 'filePath'>): string | null {
    const { attachments, db } = this.core
    const file = attachments.resolvePath(a.filePath, a.entryId)
    const dir = file && basename(dirname(file))
    if (!file || !dir || dir === dirOf(a.filePath)) return file
    const rows = db.all<{ file_path: string }>('SELECT file_path FROM attachments WHERE id <> ? AND instr(file_path, ?) > 0', [a.id, dir])
    return rows.some((r) => dirOf(r.file_path) === dir && nameOf(r.file_path) === nameOf(file)) ? null : file
  }
  /** 첨부가 있어야 하는 폴더 */
  folderOf(id: string): string | null {
    const a = this.core.attachments.get(id)
    const dir = a && dirOf(a.filePath)
    return dir ? join(this.core.paths.attachments, dir) : null
  }
  /** 이 폴더에 있어야 하는데 지금은 없는 파일의 이름. 합친 기록은 다른 기록의 폴더에 있는 파일을 쓴다 */
  private lostIn(dir: string): string[] {
    const rows = this.core.db.all<{ id: string; entry_id: string; file_path: string }>(
      'SELECT id, entry_id, file_path FROM attachments WHERE instr(file_path, ?) > 0', [basename(dir)])
    return rows.filter((r) => dirOf(r.file_path) === basename(dir) && !this.locate({ id: r.id, entryId: r.entry_id, filePath: r.file_path }))
      .map((r) => nameOf(r.file_path))
  }
  /**
   * 이 폴더의 첨부 하나가 방금 없어졌는지. 엑셀은 저장할 때 예전 파일을 치우고 새 파일을 놓으므로, 그 사이의 빈자리에 다른 파일을 놓으면 안 된다.
   * 이 앱이 폴더를 바꾼 뒤에는 알 수 없으므로 바꾸기 전에 본 것을 기억한다
   */
  isSwapping(dir: string | null): boolean {
    if (!dir) return false
    if (this.swapping.has(dir)) return true
    const s = statOf(dir)
    if (!s || Math.abs(Date.now() - s.mtimeMs) >= QUIET || this.ours.get(dir) === s.mtimeMs || !this.lostIn(dir).length) return false
    this.swapping.add(dir)
    return true
  }
  /** 이 앱이 파일을 놓거나 치운 폴더 */
  mine(dir: string): void {
    const s = statOf(dir)
    if (s) this.ours.set(dir, s.mtimeMs)
  }
  /** 이 파일을 함께 쓰는 다른 기록의 첨부 */
  sharing(a: Attachment, file: string): Attachment[] {
    const { attachments, db } = this.core
    return db.all<{ id: string }>('SELECT id FROM attachments WHERE id <> ? AND file_name = ?', [a.id, a.fileName])
      .map((r) => attachments.get(r.id)!).filter((x) => this.locate(x) === file)
  }
  targetOf(path: string): string | null {
    const { attachments } = this.core.paths
    const [dir, name, more] = path.split('/')
    const target = dir && name && !more ? join(attachments, safeFileName(dir), safeFileName(name)) : null
    return target && isInside(attachments, target) ? target : null
  }
  /** 충돌 사본을 둘 곳. reuse: 이미 있는 파일의 자리도 돌려준다 */
  copyPath(file: string, sha: string, reuse = false): string {
    const to = join(dirname(file), copyName(file))
    const dir = dirname(to)
    // 저장하느라 잠깐 없는 다른 첨부의 자리도 비어 있지 않은 것으로 본다
    const lost = this.lostIn(dir)
    const free = (p: string): boolean => !lost.includes(nameOf(p)) && (reuse || !existsSync(p))
    return namesFor(to, sha).find(free)!
  }
  /** 같은 이름의 다른 파일이 있으면 둘 다 남긴다 */
  async place(source: string, target: string, sha: string): Promise<string | null> {
    const dir = dirname(target)
    mkdirSync(dir, { recursive: true })
    this.isSwapping(dir)
    for (const to of namesFor(target, sha)) {
      if (!existsSync(to)) {
        try {
          if (!(await fetchFile(source, to, sha))) return null
          this.mine(dir)
          return to
        } catch (e) {
          // 동기화 프로그램이 폴더의 파일을 아직 쓰고 있다
          if ((e as NodeJS.ErrnoException).code === 'EBUSY') return null
          throw e
        }
      }
      if ((await stat(to)).size !== (await stat(source)).size) continue
      const have = await sha256File(to).catch((e) => { throw isLocked(e) ? new FileLocked(to, e) : e })
      if (have === sha) return to
    }
    return null
  }
}
