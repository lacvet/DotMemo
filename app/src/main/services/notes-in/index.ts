/** 다른 앱의 자료를 기록으로 가져온다. 어느 앱의 것인지는 폴더의 모양으로 안다 */
import { basename, extname } from 'node:path'
import { tr } from '../../../shared/i18n'
import type { NotesFound, NotesReport } from '../../../shared/notes-in'
import type { Core } from '../../core'
import type { ProgressFn } from '../data/files'
import { emptyReport, tagCount } from '../import-files'
import { saveNote } from '../import-note'
import { openEnex } from './evernote'
import { openJex } from './joplin'
import { openLogseq } from './logseq'
import { openMarkdown } from './markdown'
import { hasId, openNotion } from './notion'
import { joined, type Open, type Source } from './reader'
import { openTree, Shelf, type Tree } from './tree'

function readerOf(tree: Tree): Open | null {
  const paths = tree.files.map((f) => f.path)
  const under = (dir: string): boolean => paths.some((p) => p.startsWith(`${dir}/`) || p.includes(`/${dir}/`))
  if (paths.some((p) => /^[0-9a-f]{32}\.md$/i.test(p)) && (under('resources') || paths.every((p) => /^[0-9a-f]{32}\.md$/i.test(p)))) return openJex
  if (paths.includes('logseq/config.edn') || (under('journals') && under('pages'))) return openLogseq
  if (tree.hidden.has('.obsidian')) return openMarkdown('obsidian')
  const pages = paths.filter((p) => /\.(?:md|csv|html?)$/i.test(p))
  if (pages.length && pages.filter(hasId).length * 2 >= pages.length) return openNotion
  if (under('_resources')) return openMarkdown('joplin')
  return pages.some((p) => !/\.csv$/i.test(p)) ? openMarkdown('markdown') : null
}

export class NotesIn {
  private stop = false
  private busy = false
  constructor(private core: Core, private progress: ProgressFn) {}

  /** 고른 것을 열어 쓰고, 끝나면 푼 파일을 지운다 */
  private async using<T>(paths: readonly string[], fn: (s: Source, unknown: readonly string[]) => Promise<T>): Promise<T | null> {
    if (this.busy) throw new Error(tr('다른 가져오기가 끝난 뒤에 다시 하세요.'))
    this.busy = true
    this.stop = false
    const shelf = new Shelf()
    const trees: Tree[] = []
    try {
      const enex: string[] = []
      const read: { open: Open; tree: Tree }[] = []
      const unknown: string[] = []
      for (const path of paths) {
        if (extname(path).toLowerCase() === '.enex') { enex.push(path); continue }
        const tree = await openTree(path, shelf)
        trees.push(tree)
        const inside = tree.files.filter((f) => /\.enex$/i.test(f.path))
        const open = inside.length ? null : readerOf(tree)
        if (inside.length) enex.push(...(await Promise.all(inside.map((f) => f.real()))))
        else if (open) read.push({ open, tree })
        else unknown.push(basename(path))
      }
      // Notion은 큰 자료를 ZIP 여럿으로, Joplin은 수첩마다 나누어 내보낸다. 서로 가리키는 링크가 이어지게 한 자료로 본다
      const sources = [openNotion, openJex].flatMap((open) => {
        const same = read.filter((r) => r.open === open).map((r) => r.tree)
        return same.length ? [open({ ...same[0]!, files: same.flatMap((t) => t.files) }, shelf)] : []
      })
      sources.push(...read.filter((r) => r.open !== openNotion && r.open !== openJex).map((r) => r.open(r.tree, shelf)))
      if (enex.length) sources.push(openEnex(enex, () => this.stop))
      return sources.length ? await fn(joined(sources), unknown) : null
    } finally {
      for (const t of trees) await t.close().catch(() => {})
      await shelf.clear().catch(() => {})
      this.busy = false
    }
  }

  inspect(paths: string[]): Promise<NotesFound | null> {
    return this.using(paths, async (s) => {
      const notes = await s.count()
      return notes ? { app: s.app, notes, folders: await s.folders() } : null
    }).then((r) => r ?? null)
  }

  async run(paths: string[], project: string | null): Promise<NotesReport> {
    const { core } = this
    const report: NotesReport = { ...emptyReport(), ids: [], stopped: false }
    const before = tagCount(core)
    const made = new Map<string, string>()
    const ok = await this.using(paths, async (s, unknown) => {
      for (const name of unknown) report.warnings.push(`${name}: ${tr('가져올 글을 찾지 못했습니다.')}`)
      const all = await s.count()
      let n = 0
      for await (const note of s.notes()) {
        if (this.stop) break
        this.progress(Math.min(99, Math.round((100 * n) / Math.max(1, all))), tr('가져오는 중 {n}/{n2}', { n: ++n, n2: all }))
        try {
          if ('failed' in note) throw note.failed
          await saveNote(core, { ...note, projectId: project === 'folders' ? null : project, project: project === 'folders' || (project === null && note.own) ? note.project : undefined }, report, made)
        } catch (e) {
          report.skipped++
          report.warnings.push(`${note.from}: ${e instanceof Error ? e.message : String(e)}`)
        }
        // 글이 많아도 화면과 저장이 멈추지 않게 한 건마다 차례를 준다
        await new Promise((r) => setImmediate(r))
      }
      report.ids = [...made.keys()]
      report.stopped = this.stop
      const left = this.stop ? 0 : s.left()
      if (left) report.warnings.push(tr('기록에서 쓰지 않는 파일 {n}개는 가져오지 않았습니다. 원본 폴더에 그대로 있습니다.', { n: left }))
      return true
    })
    if (!ok) throw new Error(tr('가져올 글을 찾지 못했습니다.'))
    report.tags = tagCount(core) - before
    this.progress(100, tr('가져오기 완료'))
    return report
  }
  cancel(): void {
    this.stop = true
  }
}
