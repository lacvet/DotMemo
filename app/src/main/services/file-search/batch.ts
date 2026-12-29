/** 작업 하나: 맞추고, 정한 시간만큼 읽고, 적는다. 작업자에서 돌고 끝나면 사라진다 */
import { basename, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { FileKind } from '../../../shared/file-search'
import { after, found } from './on-disk'
import { type DocumentKind, type Part, ReadFailure, readDocument } from './read'
import { reconcile } from './reconcile'
import { eraseIndex, eraseStray, type FileRow, type FileState, isCorrupt, Store } from './store'

/** 읽는 코드의 판. 그 종류의 판을 올리면 그 종류만 다시 읽는다. xlsx 2: 퍼센트, 앞자리 0, 긴 번호, 시각을 보이는 뜻대로 적는다 */
export const readVer = (kind: FileKind): number => (kind === 'xlsx' || kind === 'image' ? 2 : 1)
/** 읽다가 죽거나 오류가 나는 파일을 다시 읽는 횟수 */
const TRIES = 3

export interface FileTextArgs {
  dataDir: string
  indexDir: string
  /** 예전 버전이 복사해 두었을 수 있는 색인 */
  stray?: string | null
  /** 작업자는 문서만 읽는다. 그림은 읽기 창이 읽고 fileTextSave가 적는다 */
  mode: 'all' | 'docs'
  limitMs: number
  /** 파일 하나를 읽은 시간의 몇 배를 쉬는지 */
  rest: number
  /** 앞 묶음에서 시간 안에 끝내지 못한 파일 */
  slow?: string
  /** 앱을 켠 뒤 첫 묶음: 지운 글의 조각을 바로 정리한다 */
  tidy?: boolean
}
export interface FileTextResult {
  docsLeft: number
  imagesLeft: number
  removed: number
  bytes: number
  /** 지운 글의 조각이 아직 남아 있어 나중에 한 번 더 돌아야 한다 */
  dirty: boolean
  /** 색인이 깨져 지웠다. 다음 묶음이 새로 만든다 */
  corrupt?: boolean
}

/** 진행의 첫 값. 파일 하나를 읽기 시작하면 FILE과 그 ref, 맞추기와 정리처럼 파일의 시간 제한을 걸 수 없는 일은 CHORE */
export const FILE = 0
export const CHORE = 1

export async function fileText(args: FileTextArgs, progress: (percent: number, ref: string) => void, deps = { read: readDocument }): Promise<FileTextResult> {
  if (args.stray) eraseStray(args.stray, args.indexDir)
  const store = Store.open(args.indexDir)
  try {
    return await run(store, args, progress, deps)
  } catch (e) {
    if (!isCorrupt(e)) throw e
    store.close()
    eraseIndex(args.indexDir)
    return { docsLeft: 0, imagesLeft: 0, removed: 0, bytes: 0, dirty: false, corrupt: true }
  } finally {
    if (store.db.raw.isOpen) store.close()
  }
}

async function run(store: Store, args: FileTextArgs, progress: (percent: number, ref: string) => void, deps: { read: typeof readDocument }): Promise<FileTextResult> {
  const started = Date.now()
  progress(CHORE, '')
  recover(store, args.slow)
  const { removed, skipped } = reconcile(store, args.dataDir, readVer)
  if (!skipped) {
    const waiting = store.db.all<FileRow>("SELECT * FROM files WHERE state = 'wait' AND kind != 'image' ORDER BY born DESC, id DESC")
    for (const file of waiting) {
      if (Date.now() - started >= args.limitMs) break
      const at = Date.now()
      progress(FILE, file.ref)
      await readOne(store, join(args.dataDir, 'attachments'), file, deps.read)
      progress(CHORE, '')
      if (args.rest) await sleep((Date.now() - at) * args.rest)
    }
  }
  store.tidy(Date.now(), !!args.tidy)
  store.checkpoint()
  const left = (images: boolean): number =>
    store.db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM files WHERE state = 'wait' AND kind ${images ? '=' : '!='} 'image'`)!.n
  return { docsLeft: skipped ? 0 : left(false), imagesLeft: left(true), removed, bytes: store.bytes(), dirty: store.dirty }
}

/** 앞 작업자가 남긴 것을 정리한다. 시간을 넘긴 것은 slow, 읽다가 죽은 것은 세 번까지 다시 */
function recover(store: Store, slow: string | undefined): void {
  const now = Date.now()
  for (const file of store.db.all<FileRow>("SELECT * FROM files WHERE state = 'work'")) {
    if (file.ref === slow) store.drop(file.id, 'slow', now)
    else if (file.tries >= TRIES) store.drop(file.id, 'broken', now)
    else store.mark(file.id, 'wait', file.tries)
  }
}

async function readOne(store: Store, root: string, file: FileRow, read: typeof readDocument): Promise<void> {
  const path = found(root, file.ref)
  // 열기 전에 적어 둔다. 읽다가 작업자가 죽으면 work로 남는다
  store.mark(file.id, 'work', file.tries + 1)
  const parts: Part[] = []
  let state: FileState
  let result = { cut: false, chars: 0 }
  /** 디스크와 연결의 오류는 파일 탓이 아닐 수 있어 몇 번 더 해 본다 */
  const again = (): FileState => (file.tries + 1 < TRIES ? 'wait' : 'broken')
  try {
    result = await read(file.kind as DocumentKind, path, (p) => parts.push(p) > 0)
    state = parts.length ? 'ok' : 'empty'
    parts.unshift({ place: 'name', text: basename(file.ref) })
  } catch (e) {
    parts.length = 0
    if (e instanceof ReadFailure) state = e.why as FileState
    else state = (e as NodeJS.ErrnoException).syscall ? again() : 'broken'
  }
  // 읽는 사이에 바뀌었으면 읽은 것을 버린다. 다음 맞추기가 다시 잡는다
  // 읽는 사이에 바뀌었거나 알 수 없으면 읽은 것을 버린다. 바뀐 것은 다음 맞추기가 다시 wait로 두고 횟수를 지운다.
  // 그래도 세는 것은, 맞추기가 같다고 보는 파일을 묶음마다 끝없이 다시 읽지 않기 위해서다
  if (after(path, file) !== 'same') {
    state = again()
    parts.length = 0
  }
  store.write(file.id, { state, parts, ...result, tries: state === 'wait' ? file.tries + 1 : 0, ver: readVer(file.kind) }, Date.now())
}
