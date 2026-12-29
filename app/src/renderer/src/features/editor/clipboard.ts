/** 복사·붙여넣기·끌어 놓기 */
import { Fragment, Slice, type Node as PMNode, type Schema } from '@tiptap/pm/model'
import { closeHistory } from '@tiptap/pm/history'
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { type FilePlace, pastedFile, readFileLink, TOO_BIG } from '../../../../shared/file-link'
import type { Attachment } from '../../../../shared/types'
import { api, isMac } from '../../lib/api'
import { toast, toastError, useToasts } from '../../lib/toast'
import { insertBlocks, insertFileLinks, insertNodes, setLink } from './commands'
import { parseMarkdown } from './engine'
import { listed, tr } from '../../../../shared/i18n'

/** 외부에서 들어온 글에서 제어 문자와 BOM을 뺀다. 기존 본문에는 쓰지 않는다 */
export const clean = (t: string): string => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufeff]/g, '').replace(/\r\n?/g, '\n')

// ── 표 ──
function splitCsv(line: string): string[] {
  const out: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') cell += line[++i]
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && !cell.trim()) quoted = true
    else if (c === ',') {
      out.push(cell)
      cell = ''
    } else cell += c
  }
  return [...out, cell].map((x) => x.trim())
}
/** 구분자 수가 고른 여러 줄이면 표로 본다 */
export function readGrid(text: string): { rows: string[][]; sep: '\t' | ',' } | null {
  const lines = text.replace(/\n+$/, '').split('\n')
  const solid = lines.filter((l) => l.trim())
  if (solid.length < 2 || lines.length - solid.length >= solid.length / 2) return null
  for (const sep of ['\t', ','] as const) {
    const rows = solid.map((l) => (sep === '\t' ? l.split('\t').map((x) => x.trim()) : splitCsv(l)))
    const n = rows[0]!.length
    if (n > 1 && rows.filter((r) => r.length === n).length >= rows.length * 0.9) return { rows, sep }
  }
  return null
}
export function gridNode(schema: Schema, rows: string[][]): PMNode {
  const cols = Math.max(...rows.map((r) => r.length))
  const { nodes: n } = schema
  return n['table']!.create(null, rows.map((r, i) => n['tableRow']!.create(null, Array.from({ length: cols }, (_, j) => n[i ? 'tableCell' : 'tableHeader']!.create(null, n['paragraph']!.create(null, r[j] ? schema.text(r[j]!) : null))))))
}

// ── HTML 다듬기 ──
/** 표 칸은 한 문단이고 병합이 없다. 여러 문단은 줄바꿈으로, 병합 칸은 빈 칸으로 편다 */
export function prepareHtml(html: string): string {
  if (/data-pm-slice/.test(html)) return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const e of doc.querySelectorAll('script,style,meta,link,title,iframe,object,embed,noscript,template')) e.remove()
  for (const cell of doc.querySelectorAll('td,th')) {
    for (const b of [...cell.querySelectorAll('p,div,li,h1,h2,h3,h4,h5,h6')]) {
      if (b.nextSibling && b.textContent?.trim()) b.after(doc.createElement('br'))
      b.replaceWith(...b.childNodes)
    }
    const span = Math.min(50, Number(cell.getAttribute('colspan')) || 1)
    for (let i = 1; i < span; i++) cell.after(doc.createElement(cell.localName))
    cell.removeAttribute('colspan')
  }
  for (const table of doc.querySelectorAll('table')) {
    const rows = [...table.rows]
    rows.forEach((row, r) => {
      ;[...row.cells].forEach((cell, c) => {
        for (let i = 1; i < Math.min(rows.length - r, Number(cell.getAttribute('rowspan')) || 1); i++) rows[r + i]!.insertBefore(doc.createElement('td'), rows[r + i]!.cells[c] ?? null)
        cell.removeAttribute('rowspan')
      })
      // 첫 행은 머리글이다
      if (r === 0) for (const cell of [...row.cells]) if (cell.localName === 'td') {
        const th = doc.createElement('th')
        th.append(...cell.childNodes)
        cell.replaceWith(th)
      }
    })
    const cols = Math.max(0, ...rows.map((x) => x.cells.length))
    for (const row of rows) while (row.cells.length < cols) row.append(doc.createElement(row === rows[0] ? 'th' : 'td'))
  }
  // Google 문서는 본문 전체를 굵기 없는 <b>로 감싼다
  for (const b of doc.querySelectorAll('b[style*="font-weight:normal"],b[style*="font-weight: normal"]')) b.replaceWith(...b.childNodes)
  for (const s of doc.querySelectorAll<HTMLElement>('span[style]')) {
    const st = s.style
    let el: Element = s
    const wrap = (tag: string): void => {
      const w = doc.createElement(tag)
      w.append(...el.childNodes)
      el.append(w)
      el = w
    }
    if (Number(st.fontWeight) >= 600 || st.fontWeight === 'bold') wrap('strong')
    if (st.fontStyle === 'italic') wrap('em')
    if (/line-through/.test(st.textDecoration || st.textDecorationLine)) wrap('s')
  }
  for (const img of doc.querySelectorAll('img')) if (!/^(?:https?:|data:image\/)/i.test(img.getAttribute('src') ?? '')) img.remove()
  return doc.body.innerHTML
}
/** 서식이 있는 HTML인가. 코드 편집기가 넣는 색칠용 HTML은 평문으로 다룬다 */
const RICH = /<(?:h[1-6]|ul|ol|li|table|strong|b|em|i|s|del|a|pre|blockquote|img|code|hr|mark|details)[\s>]/i
const isVsCode = (d: DataTransfer): boolean => d.types.includes('vscode-editor-data')

// ── 첨부 ──
export function attachmentNode(schema: Schema, a: Attachment): PMNode {
  const { nodes: n } = schema
  return a.isImage ? n['image']!.create({ alt: a.fileName.replace(/\.[^.]+$/, '').replace(/[[\]|]/g, ' '), dest: a.ref }) : n['fileLink']!.create({ label: a.fileName.replace(/[[\]]/g, ' '), dest: a.ref })
}
const stamp = (d = new Date()): string => {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/bmp': 'bmp', 'image/svg+xml': 'svg', 'image/avif': 'avif' }
export async function storeFile(entryId: string, f: File): Promise<Attachment[]> {
  const path = api.pathForFile(f)
  if (path) return api.attachments.addFiles(entryId, [path])
  // 화면 갈무리처럼 디스크에 없는 이미지는 붙여넣은 시각으로 이름을 짓는다
  const name = !f.name || /^image\.\w+$/.test(f.name) ? `paste_${stamp()}.${EXT[f.type] ?? 'png'}` : f.name
  return [await api.attachments.addBytes(entryId, new Uint8Array(await f.arrayBuffer()), name, f.type)]
}
interface Failed { name: string; path: string; error: unknown }
/** 첨부하지 못한 이유를 알린다. 100MB가 넘으면 원본을 링크로 넣을 수 있게 한다 */
export function attachFailed(failed: readonly Failed[], insert: (places: FilePlace[]) => void): void {
  if (!failed.length) return
  const why = failed.map((f) => {
    const m = f.error instanceof Error ? f.error.message : String(f.error)
    return m.includes(f.name) ? m : `${f.name}: ${m}`
  })
  const big = failed.flatMap((f, i) => (why[i]!.includes(tr(TOO_BIG)) ? (readFileLink(f.path) ?? []) : []))
  const message = tr('첨부하지 못했습니다. {why}', { why: listed(why) })
  if (big.length) useToasts.getState().push({ kind: 'error', message, action: { label: tr('링크로 넣기'), run: () => insert(big) } }, 12000)
  else toastError(new Error(message))
}
/** 하나를 첨부하지 못해도 나머지는 첨부한다 */
export async function attachPaths(entryId: string, paths: readonly string[]): Promise<{ got: Attachment[]; failed: Failed[] }> {
  const got: Attachment[] = []
  const failed: Failed[] = []
  for (const path of paths) {
    try {
      got.push(...(await api.attachments.addFiles(entryId, [path])))
    } catch (error) {
      failed.push({ name: path.split(/[\\/]/).pop()!, path, error })
    }
  }
  return { got, failed }
}
/** 파일을 저장한 뒤 본문에 넣는다. 저장하는 동안 글을 써도 자리가 밀리지 않는다 */
export async function insertFiles(view: EditorView, entryId: string, files: readonly File[], at?: number): Promise<void> {
  const release = hold(view, at ?? view.state.selection.from)
  const got: Attachment[] = []
  const failed: Failed[] = []
  for (const f of files) {
    try {
      got.push(...(await storeFile(entryId, f)))
    } catch (error) {
      failed.push({ name: f.name || tr('이미지'), path: api.pathForFile(f), error })
    }
  }
  const pos = release()
  attachFailed(failed, (places) => view.isDestroyed || insertFileLinks(view, places))
  if (got.length && !view.isDestroyed) placeAttachments(view, got, pos)
}
export function placeAttachments(view: EditorView, got: readonly Attachment[], pos: number): void {
  const { schema } = view.state
  const tr = view.state.tr
  const $p = tr.doc.resolve(Math.min(pos, tr.doc.content.size))
  tr.setSelection(Selection.near($p))
  const nodes = got.map((a) => attachmentNode(schema, a))
  const { $from } = tr.selection
  const inCell = $from.depth > 2 && /^table(?:Cell|Header)$/.test($from.node(-1).type.name)
  if (inCell || (nodes.length === 1 && nodes[0]!.type.name === 'fileLink' && $from.parent.inlineContent && $from.parent.content.size && !$from.parent.type.spec.code)) {
    tr.replaceWith($from.pos, $from.pos, Fragment.from(nodes))
    tr.setSelection(Selection.near(tr.doc.resolve($from.pos + nodes.length)))
  } else {
    const paras = nodes.map((n) => schema.nodes['paragraph']!.create(null, n))
    const start = insertBlocks(tr, paras)
    const end = start + paras.reduce((n, x) => n + x.nodeSize, 0)
    // 이어서 글을 쓸 자리를 남긴다
    if (!tr.doc.resolve(end).nodeAfter) tr.insert(end, schema.nodes['paragraph']!.create())
    tr.setSelection(Selection.near(tr.doc.resolve(end), 1))
  }
  view.dispatch(tr.scrollIntoView())
}
// ── 자리 기억 ──
type Held = ReadonlyMap<number, { pos: number; assoc: -1 | 1 }>
type PosMeta = { add: number; pos: number; assoc: -1 | 1 } | { drop: number }
const posKey = new PluginKey<Held>('positions')
let seq = 0
/** 비동기 작업을 하는 동안 문서가 바뀌어도 자리를 따라간다 */
export const positions = (): Plugin =>
  new Plugin<Held>({
    key: posKey,
    state: {
      init: () => new Map(),
      apply(tr, map) {
        const meta = tr.getMeta(posKey) as PosMeta | undefined
        if (!meta && !(tr.docChanged && map.size)) return map
        const next = new Map([...map].map(([k, p]) => [k, { ...p, pos: tr.mapping.map(p.pos, p.assoc) }]))
        if (meta && 'add' in meta) next.set(meta.add, { pos: meta.pos, assoc: meta.assoc })
        else if (meta) next.delete(meta.drop)
        return next
      }
    }
  })
export function hold(view: EditorView, pos: number, assoc: -1 | 1 = 1): () => number {
  const id = ++seq
  view.dispatch(view.state.tr.setMeta(posKey, { add: id, pos, assoc } satisfies PosMeta))
  return () => {
    if (view.isDestroyed) return 0
    const now = posKey.getState(view.state)?.get(id)?.pos ?? pos
    view.dispatch(view.state.tr.setMeta(posKey, { drop: id } satisfies PosMeta))
    return Math.min(now, view.state.doc.content.size)
  }
}
/** 붙여넣은 data: 이미지를 첨부 파일로 옮긴다 */
async function adoptDataImages(view: EditorView, entryId: string): Promise<void> {
  const found = new Set<string>()
  view.state.doc.descendants((n) => {
    if (n.type.name === 'image' && /^data:image\/[\w.+-]+;base64,/.test(n.attrs['dest'] as string)) found.add(n.attrs['dest'] as string)
  })
  for (const src of found) {
    const [, mime, b64] = /^data:([^;]+);base64,(.*)$/s.exec(src)!
    const bytes = Uint8Array.from(atob(b64!), (c) => c.charCodeAt(0))
    const a = await api.attachments.addBytes(entryId, bytes, `paste_${stamp()}.${EXT[mime!] ?? 'png'}`, mime!)
    if (view.isDestroyed) return
    const tr = view.state.tr
    view.state.doc.descendants((n, pos) => {
      if (n.type.name === 'image' && n.attrs['dest'] === src) tr.setNodeMarkup(pos, null, { ...n.attrs, dest: a.ref, raw: null })
    })
    view.dispatch(tr)
  }
}

export function clipboard(o: { entryId?: string; toMarkdown: (nodes: readonly PMNode[]) => string }): Plugin {
  return new Plugin({
    props: {
      clipboardTextSerializer(slice) {
        const nodes: PMNode[] = []
        slice.content.forEach((n) => void nodes.push(n))
        if (!nodes.length) return ''
        if (nodes.length === 1 && nodes[0]!.type.spec.code) return nodes[0]!.textContent
        if (nodes[0]!.isInline) return o.toMarkdown([nodes[0]!.type.schema.nodes['paragraph']!.create(null, slice.content)])
        return o.toMarkdown(nodes)
      },
      transformPastedHTML: (html) => prepareHtml(html),
      handlePaste(view, e) {
        const d = e.clipboardData
        if (!d || !view.editable) return false
        const { state } = view
        const { $from, from, to } = state.selection
        const text = clean(d.getData('text/plain'))
        const html = d.getData('text/html')
        const images = [...d.files].filter((f) => f.type.startsWith('image/'))
        if ($from.parent.type.spec.code) {
          if (!text) return true
          view.dispatch(state.tr.insertText(text).scrollIntoView())
          return true
        }
        if (d.files.length && o.entryId && !text.trim() && !(html && RICH.test(html.replace(/<img[^>]*>/gi, '')))) {
          void insertFiles(view, o.entryId, images.length ? images : [...d.files]).catch(toastError)
          return true
        }
        const url = /^https?:\/\/\S+$/i.test(text.trim()) ? text.trim() : null
        if (url) {
          setLink(view, from, to, url)
          return true
        }
        const place = pastedFile(text, isMac)
        if (place) {
          if (from !== to) setLink(view, from, to, place.href)
          else {
            // 글자로 넣은 뒤 링크로 바꾼다. 실행 취소를 한 번 하면 붙여 넣은 글자로 돌아간다
            const raw = text.trim()
            view.dispatch(closeHistory(state.tr.insertText(raw)))
            const end = view.state.selection.from
            view.dispatch(closeHistory(view.state.tr))
            insertFileLinks(view, [place], end - raw.length, end)
          }
          return true
        }
        const shift = (view as unknown as { input: { shiftKey: boolean } }).input?.shiftKey
        if (html && !shift && RICH.test(html) && !isVsCode(d)) {
          if (/data:image\//.test(html) && o.entryId) setTimeout(() => adoptDataImages(view, o.entryId!).catch(toastError))
          return false
        }
        if (!text) return false
        const inCell = $from.depth > 2 && /^table(?:Cell|Header)$/.test($from.node(-1).type.name)
        const grid = inCell ? null : readGrid(text)
        if (grid?.sep === '\t') {
          insertNodes(view, [gridNode(state.schema, grid.rows)])
          return true
        }
        const nodes = parseMarkdown(state.schema, text)
        if (inCell) {
          const br = state.schema.nodes['hardBreak']!
          const inline = nodes.flatMap((n, i) => [...(i ? [br.create()] : []), ...(n.isTextblock ? n.content.content : [state.schema.text(n.textContent || ' ')])])
          view.dispatch(state.tr.replaceSelection(new Slice(Fragment.from(inline), 0, 0)).scrollIntoView())
          return true
        }
        const start = hold(view, from, -1)
        if (nodes.every((n) => n.type.name === 'paragraph')) view.dispatch(view.state.tr.replaceSelection(new Slice(Fragment.from(nodes), 1, 1)).scrollIntoView())
        else insertNodes(view, nodes)
        if (!grid) start()
        else {
          const end = hold(view, view.state.selection.from)
          toast(tr('쉼표로 나뉜 표입니다.'), {
            label: tr('표로 바꾸기'),
            run: () => {
              if (view.isDestroyed) return
              const [a, b] = [start(), end()]
              view.dispatch(view.state.tr.delete(a, Math.max(a, b)))
              insertNodes(view, [gridNode(view.state.schema, grid.rows)])
            }
          })
        }
        return true
      },
      handleDrop(view, e) {
        const files = [...(e.dataTransfer?.files ?? [])]
        if (!files.length || !o.entryId || !view.editable) return false
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY })
        e.preventDefault()
        void insertFiles(view, o.entryId, files, at?.pos).catch(toastError)
        return true
      }
    }
  })
}
