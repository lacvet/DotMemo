/** Markdown·TXT·CSV 파일을 기록으로 가져온다 */
import { createHash } from 'node:crypto'
import { readFile, realpath, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ImportReport, OpenedFile } from '../../shared/types'
import type { Core } from '../core'
import { isInside } from '../db/paths'
import type { ProgressFn } from './data/files'
import { type NoteIn, saveNote } from './import-note'
import { tr } from '../../shared/i18n'
import { csvToTable } from '../../shared/markdown-table'

const MAX_TEXT = 20 * 1024 * 1024
const MAX_ROWS = 1000

/** UTF-8(BOM), UTF-16(BOM), CP949를 구분해 읽는다 */
export function decodeText(b: Buffer): string {
  const text = b[0] === 0xff && b[1] === 0xfe ? new TextDecoder('utf-16le').decode(b)
    : b[0] === 0xfe && b[1] === 0xff ? new TextDecoder('utf-16be').decode(b)
      : utf8(b) ?? new TextDecoder('euc-kr').decode(b)
  // 개행과 탭이 아닌 제어 문자는 검색 색인과 파일 저장을 망가뜨린다
  return text.replace(/^\uFEFF/, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
}
function utf8(b: Buffer): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b)
  } catch {
    return null
  }
}

export interface FrontMatter {
  title?: string
  date?: string
  created?: string
  updated?: string
  project?: string
  tags?: string[]
  pinned?: boolean
  favorite?: boolean
  /** 일정의 시각 'HH:mm' */
  start?: string
  end?: string
  /** 여러 날 일정의 마지막 날 */
  until?: string
}
const scalar = (v: string): string => {
  const s = v.trim()
  if (/^".*"$/s.test(s)) return s.slice(1, -1).replace(/\\(["\\])/g, '$1')
  return /^'.*'$/s.test(s) ? s.slice(1, -1).replace(/''/g, "'") : s
}
/** 맨 위의 --- 묶음을 읽는다. 단순한 `이름: 값`과 목록이 아니면 null이다. 이름은 소문자로 준다 */
export function readYaml(md: string, name = /^([\w-]+):(?:\s+(.*))?$/): { raw: Record<string, string | string[]>; length: number } | null {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(md)
  if (!m) return null
  const raw: Record<string, string | string[]> = {}
  let key = ''
  for (const line of m[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    const item = /^\s*-\s+(.*)$/.exec(line)
    const pair = name.exec(line)
    if (item && key) {
      const list = raw[key]
      raw[key] = [...(Array.isArray(list) ? list : []), scalar(item[1]!)]
    }
    else if (pair) {
      key = pair[1]!.toLowerCase()
      const v = (pair[2] ?? '').trim()
      raw[key] = /^\[.*\]$/.test(v) ? v.slice(1, -1).split(',').map(scalar).filter(Boolean) : scalar(v)
    } else return null // 이 문법이 아니면 front matter로 보지 않는다
  }
  return { raw, length: m[0].length }
}
export const tagsOf = (raw: Record<string, string | string[]>): string[] =>
  [raw['tags'], raw['tag']].flatMap((t) => (Array.isArray(t) ? t : typeof t === 'string' ? t.split(/[,\s]+/) : [])).map((t) => t.replace(/^#/, '').trim()).filter(Boolean)
/** 구버전 내보내기와 흔한 도구(Obsidian 등)가 쓰는 범위만 읽는다. 모르는 항목이 있으면 블록을 본문에 남긴다. */
export function readFrontMatter(md: string): { meta: FrontMatter; body: string } {
  const yaml = readYaml(md)
  if (!yaml) return { meta: {}, body: md }
  const { raw } = yaml
  const one = (k: string): string | undefined => (typeof raw[k] === 'string' && raw[k] ? raw[k] : undefined)
  const tags = tagsOf(raw)
  const known = new Set(['title', 'date', 'created', 'updated', 'wordcount', 'project', 'tags', 'tag', 'pinned', 'favorite'])
  const meta: FrontMatter = { title: one('title'), date: one('date'), created: one('created'), updated: one('updated'), project: one('project'), tags, pinned: one('pinned') === 'true', favorite: one('favorite') === 'true' }
  // 일정의 때는 읽을 수 있는 모양일 때만 받는다. 아니면 글로 남는다
  for (const k of ['start', 'end'] as const) if (/^([01]\d|2[0-3]):[0-5]\d$/.test(one(k) ?? '')) { meta[k] = one(k); known.add(k) }
  const until = isDate(one('until'))
  if (until) { meta.until = until; known.add('until') }
  return { meta, body: Object.keys(raw).every((k) => known.has(k)) ? md.slice(yaml.length) : md }
}

/** 글이 없는 줄을 뺀 CSV의 줄 */
export const parseCsv = (text: string): string[][] => csvRows(text).filter((r) => r.some((c) => c.trim()))
/** 따옴표 안의 쉼표와 줄바꿈까지 처리하는 CSV 읽기. 구분자는 첫 줄에서 고른다. 빈 줄도 남겨 줄 번호가 맞는다 */
export function csvRows(text: string): string[][] {
  const first = text.slice(0, text.search(/\r?\n|$/))
  const sep = [',', '\t', ';'].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0]![0]
  const rows: string[][] = []
  const row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (c === '"' && !cell.trim()) {
      quoted = true
      cell = ''
    } else if (c === sep || c === '\n') {
      row.push(cell.replace(/\r$/, ''))
      cell = ''
      if (c === '\n') rows.push(row.splice(0))
    } else cell += c
  }
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, '')])
  return rows
}
export const isDate = (s: string | undefined): string | null => {
  const m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s ?? '')
  if (!m) return null
  const out = `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`
  const d = new Date(`${out}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(out) ? out : null
}
export const isoTime = (s: string | undefined): string | null => {
  const d = s ? new Date(s) : null
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null
}

export const emptyReport = (): ImportReport => ({ entries: 0, projects: 0, tags: 0, attachments: 0, templates: 0, skipped: 0, warnings: [] })
export async function importFiles(core: Core, paths: string[], projectId: string | null, progress: ProgressFn = () => {}): Promise<ImportReport> {
  const report = emptyReport()
  const before = tagCount(core)
  const made = new Map<string, string>()
  for (const [i, path] of paths.entries()) {
    progress(Math.round((100 * i) / paths.length), tr('가져오는 중 {n}/{n2}', { n: i + 1, n2: paths.length }))
    const name = basename(path)
    try {
      await importOne(core, path, projectId, report, false, made)
    } catch (e) {
      report.skipped++
      report.warnings.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  report.tags = tagCount(core) - before
  progress(100, tr('가져오기 완료'))
  return report
}
/** 전에 연 파일을 이만큼 기억한다 */
const MAX_OPENED = 100
/** 머리글을 이미 읽어 확인한 글(order-file.ts). 파일에서 다시 읽지 않는다 */
export type Given = Pick<NoteIn, 'title' | 'body' | 'entryDate' | 'start' | 'end' | 'until' | 'band' | 'project' | 'tags' | 'status' | 'priority' | 'remind'>
/** 파일을 기록으로 가져와 연다. 같은 내용의 파일을 다시 열면 그사이 고친 기록이라도 그 기록을 연다 */
export async function openFile(core: Core, path: string, given?: Given): Promise<OpenedFile & { projects: number }> {
  const report = emptyReport()
  await checkText(path)
  const hash = createHash('sha256').update(await readFile(path)).digest('hex').slice(0, 24)
  const opened = (core.settings.get('v5_opened_files') ?? '').split(',').filter(Boolean).map((x) => x.split(':') as [string, string])
  const known = core.db.get<{ id: string }>('SELECT id FROM entries WHERE id = ? AND deleted_at IS NULL', [opened.find(([h]) => h === hash)?.[1] ?? ''])
  // 시킨 것은 제목과 글이 같아도 시각이나 알림이 다를 수 있다. 같은 파일을 다시 연 것만 이미 있는 것으로 본다
  const { id, isNew, undo } = known ? { id: known.id, isNew: false, undo: undefined } : await importOne(core, path, null, report, given ? 'never' : true, new Map(), given)
  core.settings.setMany({ v5_opened_files: [[hash, id], ...opened.filter(([h]) => h !== hash)].slice(0, MAX_OPENED).map((x) => x.join(':')).join(',') })
  return { id, title: core.entries.require(id).title, isNew, warnings: report.warnings, projects: report.projects, ...(undo && { undo }) }
}
export const tagCount = (core: Core): number => core.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM tags')!.n

export async function checkText(path: string): Promise<void> {
  const info = await stat(path)
  if (!info.isFile()) throw new Error(tr('파일이 아닙니다.'))
  if (info.size > MAX_TEXT) throw new Error(tr('20MB보다 큰 텍스트 파일은 가져올 수 없습니다.'))
}

/** reuse: 제목과 본문이 같은 기록이 있으면 오류 대신 그 기록을 돌려준다. made: 이번에 함께 가져온 기록의 원래 본문 */
async function importOne(core: Core, path: string, projectId: string | null, report: ImportReport, reuse: boolean | 'never' = false, made = new Map<string, string>(), given?: Given): ReturnType<typeof saveNote> {
  const ext = extname(path).toLowerCase()
  const name = basename(path, extname(path)).normalize('NFC')
  if (!['.md', '.markdown', '.txt', '.csv', '.tsv'].includes(ext)) throw new Error(tr('지원하지 않는 형식입니다. MD, TXT, CSV만 가져올 수 있습니다.'))
  await checkText(path)
  const text = decodeText(await readFile(path))
  const find = await finderFor(path)
  if (given) return saveNote(core, { ...given, from: basename(path), find }, report, made, reuse)
  const parsed = ext === '.md' || ext === '.markdown' ? readFrontMatter(text) : { meta: {} as FrontMatter, body: text }
  const { meta } = parsed
  let { body } = parsed
  let title = meta.title ?? ''
  let keepOriginal = false
  if (ext === '.csv' || ext === '.tsv') {
    const rows = parseCsv(text)
    if (!rows.length) throw new Error(tr('내용이 없습니다.'))
    body = csvToTable(rows.slice(0, MAX_ROWS + 1))
    if (rows.length > MAX_ROWS + 1) {
      keepOriginal = true
      body += tr('\n\n> 전체 {n}행 중 앞의 {MAX_ROWS}행입니다. 원본 파일은 첨부에 있습니다.', { n: rows.length - 1, MAX_ROWS })
      report.warnings.push(tr('{basename}: {n}행 중 앞의 {MAX_ROWS}행만 표로 만들고 원본을 첨부했습니다.', { basename: basename(path), n: rows.length - 1, MAX_ROWS }))
    }
  } else if (ext !== '.txt') {
    const h1 = /^\s*#[ \t]+(.+?)[ \t]*#*[ \t]*(?:\r?\n|$)(?:[ \t]*\r?\n)?/.exec(body)
    if (h1 && (!title || h1[1]!.trim() === title.trim())) {
      title = h1[1]!.trim()
      body = body.slice(h1[0].length)
    }
  }
  const nameDate = isDate(name)
  // '2026-04-13_회의록.md'처럼 내보낸 파일은 날짜를 뗀 나머지가 제목이다
  title ||= (nameDate && name.slice(10).replace(/^[_\s-]+/, '')) || name
  const entryDate = isDate(meta.date) ?? nameDate ?? undefined

  return saveNote(core, {
    from: basename(path), title, body, entryDate, start: meta.start, end: meta.end, until: meta.until, projectId, project: meta.project, tags: meta.tags, isPinned: meta.pinned, isFavorite: meta.favorite,
    created: isoTime(meta.created), updated: isoTime(meta.updated), extra: keepOriginal ? [path] : [], find
  }, report, made, reuse)
}
/** 문서가 가리키는 파일을 그 문서의 폴더 안에서만 찾는다. only면 아래의 예외도 두지 않는다 */
export async function finderFor(path: string, only = false): Promise<(dest: string) => Promise<string | null>> {
  const root = await realpath(dirname(path))
  // 프로젝트별 폴더로 내보낸 ZIP은 첨부가 한 단계 위에 있다. 그 폴더만 예외로 허용한다.
  const shared = only ? root : join(root, '..', 'attachments')
  return (dest) => locate(dest, root, shared)
}
async function locate(dest: string, root: string, shared: string): Promise<string | null> {
  const names = new Set<string>()
  try {
    names.add(/^file:/i.test(dest) ? fileURLToPath(dest) : decodeURIComponent(dest))
  } catch {
    /* 잘못된 % 표기는 원문 그대로 찾는다 */
  }
  names.add(dest)
  for (const n of names) {
    // 공유 폴더는 문서를 가져오는 것만으로 접속하지 않는다
    if (/^(?:[\\/]{2}|file:)/i.test(n)) continue
    for (const form of new Set([n, n.normalize('NFC'), n.normalize('NFD')])) {
      const p = isAbsolute(form) ? form : resolve(root, form.replace(/\\/g, '/'))
      const real = await realpath(p).catch(() => null)
      if (real && (isInside(root, real) || isInside(await realpath(shared).catch(() => root), real)) && (await stat(real)).isFile()) return real
    }
  }
  return null
}
