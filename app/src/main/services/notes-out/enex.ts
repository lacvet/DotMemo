/** Evernote의 ENEX. 본문은 정해진 태그만 쓰는 ENML이고, 첨부는 base64로 함께 담는다 */
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { tr } from '../../../shared/i18n'
import type { ExportRequest } from '../../../shared/types'
import type { Core } from '../../core'
import { mimeOf } from '../../repos/attachments'
import type { ProgressFn } from '../data/files'
import type { Exporter } from '../export/entry-files'
import { type HEl, type HNode, isEl, textOf } from '../export/hast'

const KEEP = new Set(['a', 'b', 'blockquote', 'br', 'code', 'del', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'li', 'ol', 'p', 'pre', 's', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'u', 'ul'])
const DROP = new Set(['script', 'style', 'svg', 'head'])
const VOID = new Set(['br', 'hr'])
export const xml = (s: string): string => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** CDATA를 닫는 글자가 안에 있으면 둘로 나눈다 */
const cdata = (s: string): string => `<![CDATA[${s.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`
const stamp = (iso: string): string => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')

interface Resource { data: Buffer; mime: string; name: string }
type Add = (r: Resource) => string
const media = (mime: string, hash: string, width?: unknown): string => `<en-media type="${xml(mime)}" hash="${hash}"${Number(width) > 0 ? ` width="${Number(width)}"` : ''}/>`

export function toEnml(nodes: readonly HNode[], add: Add): string {
  return nodes.map((n) => {
    if (n.type === 'text') return xml(n.value)
    if (!isEl(n)) return ''
    const inner = (): string => toEnml(n.children, add)
    const p = n.properties
    if (DROP.has(n.tagName)) return ''
    if (n.tagName === 'input') return `<en-todo checked="${p['checked'] === true || p['checked'] === ''}"/>`
    if (n.tagName === 'mark') return `<span style="background-color: rgb(255, 224, 96);">${inner()}</span>`
    if (n.tagName === 'math') return `<code>${xml(textOf(find(n, 'annotation') ?? n))}</code>`
    if (n.tagName === 'img') {
      const m = /^data:([\w/+.-]+);base64,(.*)$/s.exec(String(p['src'] ?? ''))
      return m ? media(m[1]!, add({ data: Buffer.from(m[2]!, 'base64'), mime: m[1]!, name: '' }), p['width']) : xml(String(p['alt'] ?? ''))
    }
    if (n.tagName === 'a') return /^(?:https?|mailto):/i.test(String(p['href'] ?? '')) ? `<a href="${xml(String(p['href']))}">${inner()}</a>` : inner()
    if (!KEEP.has(n.tagName)) return BLOCK.has(n.tagName) ? `<div>${inner()}</div>` : inner()
    if (VOID.has(n.tagName)) return `<${n.tagName}/>`
    return `<${n.tagName}>${inner()}</${n.tagName}>`
  }).join('')
}
const BLOCK = new Set(['section', 'article', 'figure', 'figcaption', 'details', 'summary', 'header', 'footer', 'main', 'dl', 'dt', 'dd'])
const find = (n: HEl, tag: string): HEl | undefined => { for (const c of n.children) if (isEl(c)) { const hit = c.tagName === tag ? c : find(c, tag); if (hit) return hit } return undefined }

async function* chunks(core: Core, x: Exporter, req: ExportRequest, progress: ProgressFn): AsyncGenerator<string> {
  yield `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE en-export SYSTEM "http://xml.evernote.com/pub/evernote-export4.dtd">\n<en-export export-date="${stamp(new Date().toISOString())}" application="DotMemo">\n`
  for (const [i, id] of req.entryIds.entries()) {
    progress(Math.round((99 * i) / req.entryIds.length), tr('내보내는 중 {at}/{n}', { at: i + 1, n: req.entryIds.length }))
    const e = core.entries.require(id)
    const by = new Map<string, Resource>()
    const add: Add = (r) => {
      const hash = createHash('md5').update(r.data).digest('hex')
      if (!by.has(hash) || (r.name && !by.get(hash)!.name)) by.set(hash, r)
      return hash
    }
    const body = toEnml((await x.body(e.content, e.id)).children, add)
    // 본문에 그려진 그림 말고 나머지 첨부도 글 끝에 붙인다. 회의 녹음은 고를 때만
    const files = new Map<string, string>()
    x.source(e, { frontMatter: false, bare: true, attachments: { up: '', files, voices: !!req.includeVoices } })
    let tail = ''
    for (const file of files.values()) {
      const data = await readFile(file)
      const before = by.size
      const hash = add({ data, mime: mimeOf(file), name: basename(file) })
      if (by.size > before) tail += `<div>${media(mimeOf(file), hash)}</div>`
    }
    // 차례는 형식(evernote-export4.dtd)에 정해져 있다: 제목, 본문, 때, 태그, 첨부
    yield `<note><title>${xml(e.title.trim().slice(0, 255) || tr('제목 없음'))}</title>`
    yield `<content>${cdata(`<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!DOCTYPE en-note SYSTEM "http://xml.evernote.com/pub/enml2.dtd">\n<en-note>${body}${tail}</en-note>`)}</content>`
    const tags = [...e.tags.map((t) => t.name), x.projectName(e.projectId) ?? ''].filter(Boolean)
    yield `<created>${stamp(e.createdAt)}</created><updated>${stamp(e.updatedAt)}</updated>${tags.map((t) => `<tag>${xml(t)}</tag>`).join('')}`
    for (const r of by.values()) {
      yield `<resource><data encoding="base64">\n${r.data.toString('base64').replace(/(.{76})/g, '$1\n')}\n</data><mime>${xml(r.mime)}</mime>${r.name ? `<resource-attributes><file-name>${xml(r.name)}</file-name></resource-attributes>` : ''}</resource>`
    }
    yield '</note>\n'
  }
  yield '</en-export>\n'
}
export const enexFile = (to: string, core: Core, x: Exporter, req: ExportRequest, progress: ProgressFn): Promise<void> =>
  pipeline(Readable.from(chunks(core, x, req, progress)), createWriteStream(to))
