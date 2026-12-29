/** 앱마다 다른 읽기가 함께 쓰는 것: 글 하나의 모양, 날짜, 두 번 훑기 */
import { posix } from 'node:path'
import { titleDate } from '../../../shared/day-title'
import type { NoteApp } from '../../../shared/notes-in'
import type { NoteIn } from '../import-note'
import { moveLinks, Places, Used } from './links'
import type { Shelf, Tree, TreeFile } from './tree'

/** project: 폴더(수첩)의 이름 */
export type Note = NoteIn & { project?: string; /** 폴더가 아니라 글에 적힌 프로젝트다 */ own?: boolean }
export interface Source {
  app: NoteApp
  /** 기록이 될 글의 수 */
  count(): Promise<number>
  notes(): AsyncGenerator<Note | { from: string; failed: unknown }>
  /** 폴더나 수첩의 이름. 프로젝트가 된다 */
  folders(): Promise<string[]>
  /** 어느 글에서도 쓰지 않아 남은 파일의 수. 다 읽은 뒤에 부른다 */
  left(): number
}
export type Open = (tree: Tree, shelf: Shelf) => Source

export interface Parsed {
  title: string
  body: string
  /** 글에 적힌 날짜 */
  date?: string | null
  tags?: string[]
  created?: string | null
  updated?: string | null
  isPinned?: boolean
  isFavorite?: boolean
  /** 글에 적힌 프로젝트. 폴더의 이름보다 먼저 본다 */
  project?: string
  /** 함께 붙일 원본 */
  extra?: TreeFile
}
export const localDay = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** 시각이 있으면 이 컴퓨터의 날짜로 */
export const dayOf = (iso: string | null | undefined): string | null => (iso ? localDay(new Date(iso)) : null)

/** 파일 하나가 글 하나인 앱. 먼저 제목을 모두 모은 다음 링크를 바꾼다 */
export function fileSource(tree: Tree, how: {
  app: NoteApp
  isNote(f: TreeFile): boolean
  parse(f: TreeFile): Promise<Parsed>
  folder(f: TreeFile): string | undefined
  /** 이 글을 가리키는 다른 자리 */
  also?(f: TreeFile): string
  /** 기록도 첨부도 아닌 앱의 파일. 남은 수에 넣지 않는다 */
  ignore?(f: TreeFile): boolean
}): Source {
  const list = tree.files.filter(how.isNote)
  const places = new Places(tree.files.filter((f) => !how.isNote(f)))
  return {
    app: how.app,
    count: async () => list.length,
    folders: async () => [...new Set(list.map(how.folder).filter((x): x is string => !!x))],
    async *notes() {
      const broken = new Map<TreeFile, unknown>()
      for (const f of list) await how.parse(f).then((p) => { places.name(f.path, p.title); if (how.also) places.name(how.also(f), p.title) }, (e: unknown) => broken.set(f, e))
      for (const f of list) {
        const from = posix.basename(f.path)
        if (broken.has(f)) {
          yield { from, failed: broken.get(f) }
          continue
        }
        const p = await how.parse(f)
        const used = new Used(places)
        const sure = p.date ?? dayOf(p.created)
        const body = moveLinks(p.body, f.path, places, used)
        yield {
          from, title: p.title, body, find: used.find, files: used.key, tags: p.tags, isPinned: p.isPinned, isFavorite: p.isFavorite,
          entryDate: sure ?? (f.at ? localDay(f.at) : undefined), guessed: !sure && !!f.at, created: p.created, updated: p.updated, extra: p.extra && [await p.extra.real()],
          own: !!p.project, project: p.project ?? (titleDate(p.title) ? undefined : how.folder(f))
        }
      }
    },
    left: () => tree.files.filter((f) => !how.isNote(f) && !how.ignore?.(f) && !places.used.has(f)).length
  }
}
/** 여럿을 골랐을 때 차례로 읽는다 */
export const joined = (all: readonly Source[]): Source => ({
  app: all[0]!.app,
  count: async () => { let n = 0; for (const s of all) n += await s.count(); return n },
  async *notes() { for (const s of all) yield* s.notes() },
  folders: async () => [...new Set((await Promise.all(all.map((s) => s.folders()))).flat())],
  left: () => all.reduce((n, s) => n + s.left(), 0)
})
/** 맨 위 폴더의 이름 */
export const topFolder = (f: TreeFile): string | undefined => (f.path.includes('/') ? f.path.split('/')[0] : undefined)
