/** Logseq의 폴더. 글이 모두 목록이고 할 일과 속성을 글자로 적는다 */
import { decodeText, isDate } from '../import-files'
import { codeFree } from '../export/links'
import { stem } from './markdown'
import { inlineTags } from './links'
import { fileSource, type Open, type Parsed } from './reader'
import { readText, type TreeFile } from './tree'

const OPEN = 'TODO|LATER|DOING|NOW|IN-PROGRESS|WAITING|WAIT'
const TASK = new RegExp(`^(\\s*[-*] )(?:(${OPEN})|(DONE)|(CANCELED|CANCELLED))\\s+(?:\\[#[ABC]\\]\\s+)?(.*)$`)
const WHEN = /^\s*(SCHEDULED|DEADLINE):\s*<(\d{4}-\d{2}-\d{2})[^>]*>\s*$/
const HIDDEN = /^\s*(?:id|collapsed|created-at|updated-at)::/
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
/** 일지를 가리키는 링크는 'Dec 28th, 2026'으로 적는다 */
export const journalLinks = (md: string): string => md.replace(/\[\[([A-Z][a-z]{2}) (\d{1,2})(?:st|nd|rd|th), (\d{4})\]\]/g, (all, mon: string, d: string, y: string) => {
  const m = MONTHS.indexOf(mon.toLowerCase())
  return m < 0 ? all : `[[${y}-${String(m + 1).padStart(2, '0')}-${d.padStart(2, '0')}]]`
})

/** refs: 블록의 번호 → 첫 줄의 글 */
export function fromLogseq(text: string, refs: ReadonlyMap<string, string>): string {
  const out: string[] = []
  let task = -1
  let drawer = -1
  const all = text.replace(/\r\n/g, '\n').split('\n')
  for (const [i, line] of all.entries()) {
    if (i <= drawer) continue
    if (/^\s*:LOGBOOK:\s*$/.test(line)) {
      // 시간 기록은 옮기지 않는다. 끝(:END:)이 없으면 어디까지인지 몰라 그대로 둔다
      const end = all.findIndex((l, at) => at > i && /^\s*(?::END:\s*$|[-*] )/.test(l))
      if (end > 0 && /:END:/.test(all[end]!)) { drawer = end; continue }
    }
    const when = WHEN.exec(line)
    if (when && task >= 0) {
      // 마감(DEADLINE)이 있으면 그날, 없으면 하기로 한 날
      const has = / >\d{4}-\d{2}-\d{2}$/.test(out[task]!)
      if (!has) out[task] += ` >${when[2]}`
      else if (when[1] === 'DEADLINE') out[task] = out[task]!.replace(/\d{4}-\d{2}-\d{2}$/, when[2]!)
      continue
    }
    if (HIDDEN.test(line)) continue
    const m = TASK.exec(line)
    if (/^\s*[-*] /.test(line)) task = -1
    if (m) {
      out.push(m[2] ? `${m[1]}[ ] ${m[5]}` : m[4] ? `${m[1]}[x] ~~${m[5]}~~` : `${m[1]}[x] ${m[5]}`)
      task = out.length - 1
    } else out.push(line)
  }
  return journalLinks(out.join('\n'))
    .replace(/\{\{embed\s+(\[\[[^\]]+\]\]|\(\([0-9a-f-]{36}\)\))\s*\}\}/gi, '$1')
    .replace(/\(\(([0-9a-f-]{36})\)\)/gi, (all, id: string) => refs.get(id.toLowerCase()) ?? all)
}
/** 다른 글이 가리키는 블록의 글을 모은다 */
export function blockRefs(text: string, into: Map<string, string>): void {
  let first = ''
  for (const { line } of codeFree(text)) {
    const b = /^\s*[-*] (.*)$/.exec(line)
    if (b) first = b[1]!.replace(new RegExp(`^(?:${OPEN}|DONE|CANCELED|CANCELLED)\\s+`), '')
    const id = /^\s*id::\s*([0-9a-f-]{36})\s*$/i.exec(line)
    if (id && first) into.set(id[1]!.toLowerCase(), first)
  }
}

export const openLogseq: Open = (tree) => {
  const refs = new Map<string, string>()
  const parse = async (f: TreeFile): Promise<Parsed> => {
    const text = decodeText(await readText(f)).replace(/\r\n/g, '\n')
    blockRefs(text, refs)
    const props = new Map<string, string>()
    // 맨 위의 '이름:: 값' 줄. 자리가 있는 것만 옮기고 나머지는 글로 남긴다
    const head = /^(?:(?:- )?[^\s:]+::(?:[ \t][^\n]*)?(?:\n|$))+/.exec(text)?.[0] ?? ''
    const rest = head.split('\n').filter((l) => {
      const m = /^(?:- )?([^:\s]+)::\s*(.*)$/.exec(l)
      if (m) props.set(m[1]!.toLowerCase(), m[2]!.trim())
      return m ? !['title', 'tags', 'id', 'collapsed'].includes(m[1]!.toLowerCase()) : l.trim()
    })
    const day = /(?:^|\/)journals\//.test(f.path) ? isDate(stem(f).replace(/_/g, '-')) : null
    let name = stem(f).replace(/___/g, '/')
    try { name = decodeURIComponent(name) } catch { /* 이름에 든 %는 그대로 둔다 */ }
    const body = (rest.length ? `${rest.map((l) => l.replace(/^- /, '').replace('::', ':')).join('  \n')}\n\n` : '') + fromLogseq(text.slice(head.length), refs)
    const own = (props.get('tags') ?? '').split(',').map((t) => t.replace(/[[\]#]/g, '').trim()).filter(Boolean)
    return { title: day ?? props.get('title') ?? name, body: body.trim() ? body : '', date: day, tags: [...new Set([...own, ...inlineTags(text.slice(head.length))])] }
  }
  return fileSource(tree, {
    app: 'logseq', parse, folder: () => undefined,
    isNote: (f) => /(?:^|\/)(?:journals|pages)\/[^/]*\.(?:md|markdown)$/i.test(f.path), ignore: (f) => /(?:^|\/)logseq\//.test(f.path)
  })
}
