/** Notion이 내보낸 Markdown·CSV·HTML. 이름 끝의 32자리 번호를 떼고, 데이터베이스의 줄을 하위 페이지와 잇는다 */
import { posix } from 'node:path'
import { csvToTable } from '../../../shared/markdown-table'
import { tr } from '../../../shared/i18n'
import { UNLINKABLE } from '../../repos/links'
import { decodeText, isDate, isoTime, parseCsv } from '../import-files'
import { applyAside } from './notion-aside'
import { dayOf, fileSource, type Open, type Parsed } from './reader'
import { dropHeading, readHtml, stem } from './markdown'
import { readText, type TreeFile } from './tree'

const ID = /[ -]?[0-9a-f]{32}(?=(?:_all)?(?:\.[^./]+)?$)/i
export const hasId = (path: string): boolean => ID.test(posix.basename(path))
const clean = (path: string): string => path.split('/').map((s) => s.replace(ID, '')).join('/')
const MOST_ROWS = 1000
const DATE = /^(?:date|날짜|일자|created|created time|생성일|생성 일시|만든 날짜|만든 시간)$/i
const TAGS = /^(?:tags?|태그)$/i

/** 'December 28, 2026 3:00 PM', '2026년 12월 28일 오후 3:00', '2026/12/28', '… → …'(첫날) */
export function notionDate(text: string): string | null {
  const t = text.split('→')[0]!.trim()
  const ko = /^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/.exec(t)
  if (ko) return isDate(`${ko[1]}-${ko[2]}-${ko[3]}`)
  return isDate(t) ?? (/^[A-Z][a-z]+ \d{1,2}, \d{4}/.test(t) ? dayOf(isoTime(t)) : null)
}
/** 데이터베이스의 페이지는 제목 바로 아래에 '이름: 값'이 이어진다. 한 문단으로 붙어 보이지 않게 목록으로 적는다 */
function properties(body: string): { body: string; found: [string, string][] } {
  const m = /^(?:[^\n:]{1,60}: [^\n]*(?:\n|$))+(?=\n|$)/.exec(body)
  if (!m) return { body, found: [] }
  const found = m[0].trimEnd().split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()] as [string, string])
  return { body: `${found.map(([k, v]) => `- **${k}**: ${v}`).join('\n')}\n${body.slice(m[0].length)}`, found }
}

export const openNotion: Open = (tree) => {
  const paths = new Set(tree.files.map((f) => f.path))
  // 지금 보기만 담은 CSV와 모두 담은 _all.csv가 함께 온다. 모두 담은 것을 쓴다
  const partial = (p: string): boolean => /\.csv$/i.test(p) && !/_all\.csv$/i.test(p) && paths.has(p.replace(/\.csv$/i, '_all.csv'))
  const bases = new Set(tree.files.filter((f) => /\.csv$/i.test(f.path)).map((f) => clean(f.path).replace(/(?:_all)?\.csv$/i, '')))
  const folders = new Set(tree.files.filter((f) => f.path.includes('/')).map((f) => clean(f.path).split('/')[0]!))
  const rows = new Map<string, Set<string>>()
  const inBase = (f: TreeFile): string | null => { const dir = posix.dirname(clean(f.path)); return bases.has(dir) ? dir : null }

  const table = async (f: TreeFile): Promise<Parsed> => {
    const all = parseCsv(decodeText(await readText(f)))
    if (!all.length) throw new Error(tr('내용이 없습니다.'))
    const base = clean(f.path).replace(/(?:_all)?\.csv$/i, '')
    const pages = rows.get(base)
    const shown = all.slice(0, MOST_ROWS + 1).map((r, i) => (i && pages?.has(r[0]!.trim()) && !UNLINKABLE.test(r[0]!) ? [`[[${r[0]!.trim()}]]`, ...r.slice(1)] : r))
    const more = all.length > MOST_ROWS + 1 ? tr('\n\n> 전체 {n}행 중 앞의 {MAX_ROWS}행입니다. 원본 파일은 첨부에 있습니다.', { n: all.length - 1, MAX_ROWS: MOST_ROWS }) : ''
    return { title: posix.basename(base), body: csvToTable(shown) + more, extra: more ? f : undefined }
  }
  const page = async (f: TreeFile): Promise<Parsed> => {
    const text = decodeText(await readText(f)).replace(/\r\n/g, '\n')
    const read = /\.html?$/i.test(f.path) ? readHtml(text) : dropHeading(text, null)
    const title = read.title?.trim() || stem({ path: clean(f.path) })
    const base = inBase(f)
    const p = base ? properties(read.body.replace(/^\n+/, '')) : { body: read.body, found: [] }
    if (base) rows.set(base, (rows.get(base) ?? new Set()).add(title))
    const value = (name: RegExp, ok: (v: string) => boolean = Boolean): string | undefined => p.found.find(([k, v]) => name.test(k) && ok(v))?.[1]
    const date = value(DATE, (v) => notionDate(v) !== null)
    return { title, body: applyAside(p.body), date: (date && notionDate(date)) || isDate(title), tags: value(TAGS)?.split(',').map((t) => t.trim()).filter(Boolean) }
  }
  return fileSource(tree, {
    app: 'notion',
    isNote: (f) => /\.(?:md|html?|csv)$/i.test(f.path) && !partial(f.path) && f.path !== 'index.html',
    parse: (f) => (/\.csv$/i.test(f.path) ? table(f) : page(f)),
    folder: (f) => { const top = clean(f.path).split('/')[0]!; return f.path.includes('/') ? top : folders.has(top.replace(/(?:_all)?\.[^.]+$/, '')) ? top.replace(/(?:_all)?\.[^.]+$/, '') : undefined },
    also: (f) => f.path.replace(/_all(?=\.csv$)/i, ''), ignore: (f) => partial(f.path) || f.path === 'index.html'
  })
}
