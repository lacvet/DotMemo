/** 기록을 다른 앱에서 열 수 있는 모양으로 담는다. 링크, 첨부, 할 일의 기한, 콜아웃을 그 앱이 읽는 글로 바꾼다 */
import { posix } from 'node:path'
import { titleDate } from '../../../shared/day-title'
import { tr } from '../../../shared/i18n'
import type { OutApp } from '../../../shared/notes-out'
import type { Entry, ExportRequest } from '../../../shared/types'
import type { Core } from '../../core'
import { safeFileName } from '../../repos/attachments'
import { applyEdits, type Edit } from '../../repos/links'
import type { ProgressFn } from '../data/files'
import type { ZipSource } from '../data/zip'
import { type Exporter, uniqueName } from '../export/entry-files'
import { codeFree, readImage, replaceDests, scanLinks, scanWiki } from '../export/links'

export { enexFile } from './enex'

type MdApp = Exclude<OutApp, 'evernote'>
interface Spot { path: string; title: string }
/** 링크에서 찾은 기록. at: 지금 글의 자리 */
type LinkText = (to: Spot | null, target: string, heading: string, shown: string, at: string) => string | null

/** 다른 앱이 링크에서 특별하게 읽는 글자를 뺀 파일 이름 */
const fileName = (title: string): string => safeFileName([...(title.trim() || tr('제목 없음'))].slice(0, 120).join('').replace(/[[\]#^|]/g, ' ').replace(/\s+/g, ' ').trim() || tr('제목 없음'))
const quote = (s: string): string => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ')}"`
const utc = (iso: string): string => new Date(iso).toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z')
const local = (iso: string): string => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 19) }
const href = (from: string, to: string): string => encodeURI(posix.relative(posix.dirname(from), to) || posix.basename(to)).replace(/[()#?]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
const byPath: LinkText = (to, target, _, shown, at) => (to ? `[${(shown || to.title).replace(/[[\]]/g, ' ')}](${href(at, to.path)})` : shown || target)

const CALLOUT: Record<string, string> = { NOTE: 'note', TIP: 'tip', WARNING: 'warning', DANGER: 'danger', INFO: 'info', SUCCESS: 'success', CAUTION: 'caution', IMPORTANT: 'important' }
/** 코드가 아닌 줄만 바꾼다 */
function lines(md: string, change: (line: string) => string): string {
  const edits: Edit[] = []
  for (const { line, at } of codeFree(md)) {
    const next = change(line)
    if (next !== line) edits.push({ from: at, to: at + line.length, text: next })
  }
  return applyEdits(md, edits)
}
const due = (line: string, write: (rest: string, day: string) => string): string => {
  const m = /^([ \t]*(?:[-*+]|\d+[.)]) \[[ xX]\] .+?)\s+>(\d{4}-\d{2}-\d{2})[ \t]*$/.exec(line)
  return m ? write(m[1]!, m[2]!) : line
}
const bracket = (line: string): string => line.replace(/^((?:>[ \t]?)+)\S+ \*\*([A-Z]+)\*\*[ \t]*$/u, (all, q: string, kind: string) => (CALLOUT[kind] ? `${q}[!${CALLOUT[kind]}]` : all))
const highlight = (line: string): string => line.replace(/==(?=\S)(.+?)(?<=\S)==/g, '**$1**')

interface Shape {
  /** 첨부를 두는 폴더 */
  files: string
  path(e: Entry, folder: string): string
  link: LinkText
  text(md: string): string
  wrap(e: Entry, body: string, folder: string, spot: Spot): string
}
const list = (tags: string[]): string[] => (tags.length ? ['tags:', ...tags.map((t) => `  - ${quote(t)}`)] : [])
const front = (rows: (string | false)[], body: string): string => `---\n${rows.filter(Boolean).join('\n')}\n---\n\n${body}`
const names = (e: Entry): string[] => e.tags.map((t) => t.name)

const SHAPES: Record<MdApp, Shape> = {
  obsidian: {
    files: 'attachments',
    // 일지는 Obsidian의 Daily notes가 읽는 이름으로 둔다
    path: (e, folder) => { const day = titleDate(e.title); return day ? `${tr('일지')}/${day}.md` : `${folder}${fileName(e.title)}.md` },
    link: (to, target, heading, shown) => {
      const name = to && posix.basename(to.path, '.md')
      return !name || (name === target && !shown) ? null : `[[${name}${heading}${shown || name !== target ? `|${(shown || target).replace(/[[\]|]/g, ' ')}` : ''}]]`
    },
    text: (md) => lines(md, (l) => bracket(due(l, (rest, day) => `${rest} 📅 ${day}`))),
    wrap: (e, body, _, spot) => front([
      ...(posix.basename(spot.path, '.md') === e.title.trim() || !e.title.trim() ? [] : ['aliases:', `  - ${quote(e.title.trim())}`]),
      // Obsidian의 태그에는 빈칸을 쓸 수 없다
      ...list(names(e).map((t) => t.replace(/\s+/g, '_'))), `date: ${e.entryDate}`, `created: ${local(e.createdAt)}`, `updated: ${local(e.updatedAt)}`
    ], body)
  },
  joplin: {
    files: '_resources', path: (e, folder) => `${folder || `${tr('미분류')}/`}${fileName(e.title)}.md`, link: byPath, text: (md) => lines(md, bracket),
    wrap: (e, body) => front([`title: ${quote(e.title.trim() || tr('제목 없음'))}`, `updated: ${utc(e.updatedAt)}`, `created: ${utc(e.createdAt)}`, ...list(names(e))], body)
  },
  logseq: {
    files: 'assets',
    path: (e) => { const day = titleDate(e.title); return day ? `journals/${day.replace(/-/g, '_')}.md` : `pages/${fileName(e.title.replace(/\//g, '___'))}.md` },
    link: (to, target, _, shown) => (shown ? `[${shown.replace(/[[\]]/g, ' ')}]([[${to?.title ?? target}]])` : null),
    text: (md) => lines(md, (l) => {
      const at = /^([ \t]*)(?:[-*+]|\d+[.)]) \[([ xX])\] (.*)$/.exec(l)
      if (!at) return l
      const when = /^(.+?)\s+>(\d{4}-\d{2}-\d{2})[ \t]*$/.exec(at[3]!)
      return `${at[1]}- ${at[2] === ' ' ? 'TODO' : 'DONE'} ${when?.[1] ?? at[3]}${when ? `\n${at[1]}  DEADLINE: <${when[2]} ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${when[2]}T00:00:00Z`).getUTCDay()]}>` : ''}`
    }),
    wrap: (e, body, folder) => {
      const rows = [!titleDate(e.title) && e.title.trim() && `title:: ${e.title.trim()}`, names(e).length > 0 && `tags:: ${names(e).map((t) => `[[${t}]]`).join(', ')}`,
        folder && `project:: [[${folder.slice(0, -1)}]]`, `date:: ${e.entryDate}`].filter(Boolean)
      return `${rows.join('\n')}\n\n${body}`
    }
  },
  notion: {
    files: 'attachments', path: (e, folder) => `${folder}${fileName(e.title)}.md`, link: byPath,
    // Notion은 머리글(YAML)과 ==강조==를 읽지 않는다
    text: (md) => lines(md, (l) => highlight(due(l, (rest, day) => `${rest} (~${day})`))),
    wrap: (e, body, folder) => {
      const facts = [e.entryDate, folder.slice(0, -1), names(e).map((t) => `#${t.replace(/\s+/g, '_')}`).join(' ')].filter(Boolean).join(' · ')
      return `# ${e.title.trim() || tr('제목 없음')}\n\n${facts}\n\n${body}`
    }
  }
}

export async function* appFiles(core: Core, x: Exporter, req: ExportRequest, progress: ProgressFn): AsyncGenerator<ZipSource> {
  const shape = SHAPES[req.app as MdApp]
  const entries = req.entryIds.map((id) => core.entries.require(id))
  const used = new Set<string>()
  const spots = new Map<string, Spot>()
  const byTitle = new Map<string, Spot>()
  const folderOf = (e: Entry): string => { const p = x.projectName(e.projectId); return p ? `${safeFileName(p)}/` : '' }
  // 같은 제목이면 나중에 고친 것을 가리킨다. 앱의 링크와 같다
  for (const e of [...entries].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
    const spot = { path: uniqueName(used, shape.path(e, folderOf(e))), title: e.title.trim() }
    spots.set(e.id, spot)
    if (spot.title) byTitle.set(spot.title.toLowerCase(), spot)
    const day = titleDate(e.title)
    if (day) byTitle.set(day, spot)
  }
  const files = new Map<string, string>()
  for (const [i, e] of entries.entries()) {
    progress(Math.round((95 * i) / entries.length), tr('내보내는 중 {at}/{n}', { at: i + 1, n: entries.length }))
    const spot = spots.get(e.id)!
    const mine = new Map<string, string>()
    let body = x.source(e, { frontMatter: false, bare: true, attachments: { up: '', files: mine, voices: !!req.includeVoices } })
    const move = new Map<string, string>()
    const seen = new Set<string>()
    for (const [name, file] of mine) {
      const to = `${shape.files}/${name.replace(/^attachments\//, '')}`
      files.set(to, file)
      move.set(name, to)
    }
    body = moveLinks(shape.text(body), spot.path, shape.link, byTitle)
    body = replaceDests(body, new Set(), (l) => {
      const { dest } = readImage('', l.dest)
      const to = move.get(dest) ?? move.get(decode(dest))
      if (to) seen.add(to)
      return to ? href(spot.path, to) + l.dest.slice(dest.length) : null
    })
    if (req.app === 'obsidian') body = widths(body)
    // 본문에 적지 않은 첨부도 그 앱에서 찾을 수 있게 맨 아래에 링크를 단다
    const rest = [...move.values()].filter((to) => !seen.has(to)).map((to) => `- [${posix.basename(to).replace(/[[\]]/g, ' ')}](${href(spot.path, to)})`)
    if (rest.length) body = `${body.trimEnd()}${body.trim() ? '\n\n' : ''}${rest.join('\n')}\n`
    yield { name: spot.path, data: shape.wrap(e, body, folderOf(e), spot) }
    await new Promise((r) => setImmediate(r))
  }
  for (const [name, file] of files) yield { name, file }
}
const decode = (s: string): string => { try { return decodeURIComponent(s) } catch { return s } }

function moveLinks(md: string, at: string, link: LinkText, byTitle: ReadonlyMap<string, Spot>): string {
  const edits: Edit[] = []
  for (const w of scanWiki(md)) {
    const [target = '', ...rest] = w.inner.split('|')
    const whole = target.trim()
    const cut = whole.indexOf('#')
    const find = (t: string): Spot | undefined => byTitle.get(t.toLowerCase()) ?? byTitle.get(titleDate(t) ?? '')
    const own = find(whole)
    const name = own || cut < 0 ? whole : whole.slice(0, cut).trim()
    const text = link(own ?? find(name) ?? null, name, own || cut < 0 ? '' : whole.slice(cut), rest.join('|').trim(), at)
    if (text !== null) edits.push({ from: w.start, to: w.end, text })
  }
  return applyEdits(md, edits)
}
/** 그림의 크기를 Obsidian이 읽는 자리(설명 끝의 |300)로 옮긴다 */
function widths(md: string): string {
  return applyEdits(md, scanLinks(md).filter((l) => l.image).flatMap((l) => {
    const { alt, width, dest } = readImage(l.label, l.dest)
    return width && dest !== l.dest ? [{ from: l.start, to: l.end, text: `![${alt}|${width}](${dest})` }] : []
  }))
}
