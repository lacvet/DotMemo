/** 작업 하나: 읽기 창이 읽은 그림의 글을 적는다. 색인에 쓰는 것은 작업자뿐이라 여기서 적는다 */
import { basename, join } from 'node:path'
import { after, found } from './on-disk'
import { readVer } from './batch'
import type { PictureLine, PictureRead } from './ocr'
import { chunker } from './pieces'
import type { Part } from './read/part'
import { reconcile } from './reconcile'
import { eraseStray, type FileRow, Store } from './store'

/** 읽다가 창이 죽는 그림을 다시 읽는 횟수 */
const TRIES = 3

/** 읽은 그림 하나와, 읽기 전에 색인에 있던 값 */
export interface PictureResult extends PictureRead {
  id: number
  ref: string
  size: number
  mtime: number
}
export interface FileTextSaveArgs {
  dataDir: string
  indexDir: string
  stray?: string | null
  results: PictureResult[]
}
export interface FileTextSaveResult {
  imagesLeft: number
  written: number
}

/** 줄마다의 자리를 잃지 않고 조각으로 */
function pictureParts(ref: string, lines: readonly PictureLine[]): Part[] {
  const parts: Part[] = [{ place: 'name', text: basename(ref) }]
  // 조각에 든 줄의 번호를 rows 자리로 받아 자리를 고른다
  const c = chunker((p) => parts.push({ place: 'picture', text: p.text, boxes: p.rows!.map((i) => lines[i]!.box) }) > 0)
  for (const [i, line] of lines.entries()) c.line(line.text, i)
  c.end()
  return parts
}

export function fileTextSave(args: FileTextSaveArgs): FileTextSaveResult {
  if (args.stray) eraseStray(args.stray, args.indexDir)
  const store = Store.open(args.indexDir)
  try {
    let written = 0
    // 읽는 동안 지우거나 가려서 바꾼 첨부를 먼저 색인에 반영한다. 맞출 수 없으면 아무것도 적지 않는다
    if (!reconcile(store, args.dataDir, readVer).skipped) {
      for (const result of args.results) if (write(store, join(args.dataDir, 'attachments'), result)) written++
    }
    store.checkpoint()
    const imagesLeft = store.db.get<{ n: number }>("SELECT COUNT(*) AS n FROM files WHERE state = 'wait' AND kind = 'image'")!.n
    return { imagesLeft, written }
  } finally {
    store.close()
  }
}

function write(store: Store, root: string, result: PictureResult): boolean {
  const file = store.db.get<FileRow>('SELECT * FROM files WHERE id = ? AND ref = ?', [result.id, result.ref])
  // 지워졌거나(번호는 다시 쓰일 수 있다) 바뀐 것은 버린다. 바뀐 것은 다음에 새로 읽는다
  if (!file || file.state !== 'wait' || file.size !== result.size || file.mtime !== result.mtime) return false
  if (after(found(root, file.ref), file) !== 'same') return false
  if (result.state === 'retry') {
    const tries = file.tries + 1
    if (tries < TRIES) {
      store.mark(file.id, 'wait', tries)
      return false
    }
    store.write(file.id, { state: 'broken', parts: [], cut: false, chars: 0, tries: 0, ver: readVer(file.kind) }, Date.now())
    return true
  }
  const parts = result.state === 'ok' || result.state === 'empty' ? pictureParts(file.ref, result.lines) : []
  const chars = result.lines.reduce((n, l) => n + l.text.length, 0)
  store.write(file.id, { state: result.state, parts, cut: result.cut, chars, tries: 0, ver: readVer(file.kind) }, Date.now())
  return true
}
