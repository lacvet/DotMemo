/** 기록 → 내보낼 파일 내용. 저장 위치 선택과 화면 렌더링(PDF·PNG)은 host가 맡는다. */
import type { DrawKind } from '../../../shared/draw-code'
import { tr } from '../../../shared/i18n'
import { readFile, stat } from 'node:fs/promises'
import { sameTitle } from '../../../shared/day-title'
import type { Entry, ExportFormat, ExportRequest } from '../../../shared/types'
import type { Core } from '../../core'
import { mimeOf, safeFileName } from '../../repos/attachments'
import type { ProgressFn } from '../data/files'
import type { ZipSource } from '../data/zip'
import { attachmentFile } from '../open-file'
import { toCopy } from './copy'
import { DocxBuilder, type ToPng } from './docx'
import { type HRoot, walk } from './hast'
import { dropSameTitle, koreanDate, type RenderedEntry, toDocument } from './html'
import { isAttachmentRef, readImage, replaceDests } from './links'
import { type ImageFile, render, type RenderContext } from './markdown'
import { STYLES } from './styles'
import { toText } from './text'

export interface ExportHost {
  pdf(html: string): Promise<Buffer>
  /** 긴 문서는 여러 장으로 나뉜다 */
  png(html: string): Promise<Buffer[]>
  mermaid(code: string): Promise<ImageFile | null>
  /** 본문에 적은 SVG나 HTML 코드를 그림으로 */
  draw?(kind: DrawKind, code: string): Promise<ImageFile | null>
  toPng: ToPng
}
export interface OutFile {
  /** 확장자까지 포함한 상대 경로 */
  name: string
  data: string | Buffer
}
const MAX_IMAGE = 50 * 1024 * 1024
export const EXT: Record<ExportFormat, string> = { md: 'md', html: 'html', pdf: 'pdf', docx: 'docx', txt: 'txt', png: 'png' }

export function baseNameOf(e: { title: string; entryDate: string }): string {
  return safeFileName(`${e.entryDate}_${[...(e.title.trim() || tr('제목 없음'))].slice(0, 40).join('').trim()}`)
}
/** 같은 이름이 있으면 번호를 붙인다. Windows와 macOS는 대소문자를 구분하지 않는다. */
export function uniqueName(used: Set<string>, name: string): string {
  const [, stem, ext] = /^(.*?)(\.[^./]+)?$/s.exec(name)!
  let out = name
  for (let i = 2; used.has(out.normalize('NFC').toLowerCase()); i++) out = `${stem} (${i})${ext ?? ''}`
  used.add(out.normalize('NFC').toLowerCase())
  return out
}

export class Exporter {
  private titles: Map<string, string> | null = null
  constructor(
    private core: Core,
    private host: ExportHost
  ) {}

  private context(entryId: string, together: ReadonlySet<string>, prefix: string, format?: ExportFormat): RenderContext {
    const { core } = this
    this.titles ??= new Map(core.db.all<{ id: string; title: string }>("SELECT id, title FROM entries WHERE deleted_at IS NULL AND title <> '' ORDER BY updated_at").map((r) => [r.title.trim().toLowerCase(), r.id]))
    return {
      prefix, names: this.names(entryId),
      image: async (ref) => {
        const file = core.attachments.resolvePath(ref, entryId)
        const real = file && attachmentFile(core, core.attachments.toRef(file))
        if (!file || !real || !mimeOf(file).startsWith('image/') || (await stat(real)).size > MAX_IMAGE) return null
        return { mime: mimeOf(file), data: await readFile(real) }
      },
      wiki: (t) => {
        const id = this.titles!.get(t.trim().toLowerCase())
        return id === undefined ? undefined : together.has(id) ? `#entry-${id}` : null
      },
      block: (id) => {
        const b = core.blocks.resolve(id)
        return b && { text: b.content.replace(/\s+/g, ' ').slice(0, 100), title: b.entryTitle }
      },
      mermaid: (code) => this.host.mermaid(code),
      ...(this.host.draw && { draw: (kind: DrawKind, code: string) => this.host.draw!(kind, code) }),
      drawHtml: format === 'docx'
    }
  }
  private names(entryId: string): Set<string> {
    return new Set(this.core.db.all<{ file_name: string }>('SELECT file_name FROM attachments WHERE entry_id = ?', [entryId]).map((r) => r.file_name))
  }
  projectName(id: string | null): string | null {
    return id ? (this.core.db.get<{ name: string }>('SELECT name FROM projects WHERE id = ?', [id])?.name ?? null) : null
  }

  private async rendered(e: Entry, together: ReadonlySet<string>, format: ExportFormat): Promise<RenderedEntry> {
    // 한 문서로 합칠 때만 id에 접두사를 붙인다. 제목과 각주의 id가 서로 겹치지 않게 한다.
    const body = await render(e.content, this.context(e.id, together, together.size > 1 ? `e${[...together].indexOf(e.id)}-` : '', format))
    dropSameTitle(body, e.title)
    return { id: e.id, title: e.title || tr('제목 없음'), date: e.entryDate, body }
  }

  /** 기록 여러 건을 한 문서로 만든다. 한 건이면 그 기록만 담긴 문서다. */
  async document(list: Entry[], format: Exclude<ExportFormat, 'md'>, styleId: string): Promise<(string | Buffer)[]> {
    const together = new Set(list.map((e) => e.id))
    const items: RenderedEntry[] = []
    for (const e of list) {
      items.push(await this.rendered(e, together, format))
      // 기록이 많아도 저장과 화면이 멈추지 않게 한 건마다 다른 일에 차례를 준다
      await new Promise((r) => setImmediate(r))
    }
    return this.emit(items, format, styleId, list.length === 1 ? list[0]!.title : tr('기록 {n}건', { n: list.length }))
  }
  private async emit(items: RenderedEntry[], format: Exclude<ExportFormat, 'md'>, styleId: string, title: string): Promise<(string | Buffer)[]> {
    if (format === 'txt') {
      const text = items.map((i) => [i.title, i.date && koreanDate(i.date), '', toText(i.body)].filter((l, n) => l || n === 2).join('\n')).join(`\n\n${'─'.repeat(40)}\n\n`)
      // 구버전과 같이 BOM을 붙인다. 옛 Windows 프로그램도 한글을 바르게 연다.
      return [`\uFEFF${text}\n`]
    }
    if (format === 'docx') return [await new DocxBuilder(this.host.toPng).build(items, title)]
    // 눌러서 펼칠 수 없는 형식에서는 접힌 내용도 모두 보이게 한다
    if (format !== 'html') for (const i of items) walk(i.body, (e) => void (e.tagName === 'details' && (e.properties['open'] = true)))
    const { settings } = this.core
    const cssFile = settings.get('custom_preview_css')
    const html = toDocument(items, {
      title: title || tr('제목 없음'),
      // 어두운 바탕은 인쇄에 맞지 않는다
      styleId: format === 'pdf' && STYLES[styleId]?.dark ? 'default' : styleId,
      customCss: settings.get('export_custom_css'), previewCss: cssFile ? await readFile(cssFile, 'utf8').catch(() => '') : ''
    })
    if (format === 'pdf') return [await this.host.pdf(html)]
    return format === 'png' ? this.host.png(html) : [html]
  }
  /** 보고서처럼 기록이 아닌 Markdown */
  async markdown(md: string, format: ExportFormat, title: string, styleId: string): Promise<(string | Buffer)[]> {
    if (format === 'md') return [md]
    const body = await render(md, this.context('', new Set(), '', format))
    const h1 = body.children.find((c) => c.type !== 'text' || c.value.trim())
    const own = h1?.type === 'element' && h1.tagName === 'h1'
    return this.emit([{ id: '', title: own ? '' : title, date: '', body }], format, styleId, title)
  }

  /** 회사 양식에 넣을 본문 조각 */
  body(markdown: string, entryId: string): Promise<HRoot> {
    return render(markdown, this.context(entryId, new Set(), ''))
  }

  /** 클립보드에 넣을 서식 있는 글과 일반 글 */
  async copy(md: string): Promise<{ html: string; text: string }> {
    return toCopy(await render(md, this.context('', new Set(), '')))
  }

  /** Markdown 원문. dir을 주면 첨부 링크를 그 폴더 기준 상대 경로로 바꾸고 필요한 파일을 files에 모은다. */
  source(e: Entry, o: { frontMatter: boolean; /** 본문만. 제목도 붙이지 않는다 */ bare?: boolean; attachments?: { up: string; files: Map<string, string>; voices?: boolean } }): string {
    const { core } = this
    let body = e.content
    if (o.attachments) {
      const { up, files, voices } = o.attachments
      const add = (file: string): string => {
        const ref = core.attachments.toRef(file)
        files.set(`attachments/${ref}`, file)
        return `${up}attachments/${ref}`
      }
      // 받아쓴 글도 녹음과 같이 고를 때만 담는다. 본문에 링크한 것은 아래에서 담긴다
      const quiet = new Set(voices ? [] : [...core.voices.sounds([e.id]), ...core.voices.transcripts([e.id])].map((a) => a.id))
      for (const a of core.attachments.list(e.id)) {
        if (quiet.has(a.id)) continue
        const file = attachmentFile(core, a.id) && core.attachments.resolvePath(a.filePath, e.id)
        if (file) add(file)
      }
      body = replaceDests(body, this.names(e.id), (l) => {
        if (!isAttachmentRef(l)) return null
        const { dest } = readImage('', l.dest)
        const file = core.attachments.resolvePath(dest, e.id)
        return file && attachmentFile(core, core.attachments.toRef(file)) ? add(file) + l.dest.slice(dest.length) : null
      })
    }
    if (o.bare) return body
    const eol = /\r\n/.test(body) ? '\r\n' : '\n'
    const head: string[] = []
    if (o.frontMatter) {
      const q = (s: string): string => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ')}"`
      const project = this.projectName(e.projectId)
      head.push('---', `title: ${q(e.title)}`, `date: ${e.entryDate}`, `created: ${localTime(e.createdAt)}`, `updated: ${localTime(e.updatedAt)}`, `wordcount: ${e.wordCount}`)
      if (project) head.push(`project: ${q(project)}`)
      if (e.tags.length) head.push('tags:', ...e.tags.map((t) => `  - ${q(t.name)}`))
      head.push(`pinned: ${e.isPinned}`, `favorite: ${e.isFavorite}`, '---', '')
    }
    const same = sameTitle(/^\s*#[ \t]+(.+?)[ \t]*(?:\r?\n|$)/.exec(body)?.[1] ?? '', e.title)
    // 프런트매터가 있으면 제목 줄을 항상 붙인다. 다시 가져올 때 하나를 떼므로 본문이 그대로 돌아온다.
    if (e.title.trim() && (o.frontMatter || !same)) head.push(`# ${e.title.trim()}`, '')
    return head.map((l) => l + eol).join('') + body
  }

  /** 요청을 파일 목록으로 만든다. emit이 파일을 하나씩 받아 저장하므로 전체를 메모리에 쌓지 않는다. */
  async run(req: ExportRequest, emit: (f: OutFile) => Promise<void>, progress: ProgressFn = () => {}): Promise<void> {
    const list = req.entryIds.map((id) => this.core.entries.require(id))
    const styleId = req.styleId ?? this.core.settings.get('export_style_id', 'default')
    const used = new Set<string>()
    const pages = async (name: string, data: (string | Buffer)[]): Promise<void> => {
      for (const [i, d] of data.entries()) await emit({ name: i ? name.replace(/(\.\w+)$/, `_${i + 1}$1`) : name, data: d })
    }
    if (req.merge && list.length > 1) {
      progress(10, tr('문서 만드는 중'))
      const name = `${tr('기록 {n}건', { n: list.length })}.${EXT[req.format]}`
      if (req.format === 'md') await emit({ name, data: list.map((e) => this.source(e, { frontMatter: false })).join('\n\n---\n\n') })
      else await pages(name, await this.document(list, req.format, styleId))
      return progress(100, tr('내보내기 완료'))
    }
    for (const [i, e] of list.entries()) {
      progress(Math.round((100 * i) / list.length), tr('내보내는 중 {at}/{n}', { at: i + 1, n: list.length }))
      const folder = req.folderByProject ? `${safeFileName(this.projectName(e.projectId) ?? `_${tr('미분류')}`)}/` : ''
      const name = uniqueName(used, `${folder}${baseNameOf(e)}.${EXT[req.format]}`)
      if (req.format === 'md') await emit({ name, data: this.source(e, { frontMatter: !!req.includeFrontMatter }) })
      else await pages(name, await this.document([e], req.format, styleId))
    }
    progress(100, tr('내보내기 완료'))
  }

  /** Markdown과 첨부를 함께 담을 ZIP 항목 */
  zipItems(req: ExportRequest): ZipSource[] {
    const used = new Set<string>()
    const files = new Map<string, string>()
    const voices = !!req.includeVoices
    const list = req.entryIds.map((id) => this.core.entries.require(id))
    const items = req.merge && list.length > 1 ? [{ name: `${tr('기록 {n}건', { n: list.length })}.md`, data: list.map((e) => this.source(e, { frontMatter: false, attachments: { up: '', files, voices } })).join('\n\n---\n\n') }] : list.map((e): ZipSource => {
      const folder = req.folderByProject ? `${safeFileName(this.projectName(e.projectId) ?? `_${tr('미분류')}`)}/` : ''
      return { name: uniqueName(used, `${folder}${baseNameOf(e)}.md`), data: this.source(e, { frontMatter: !!req.includeFrontMatter, attachments: { up: folder ? '../' : '', files, voices } }) }
    })
    return [...items, ...[...files].map(([name, file]) => ({ name, file }))]
  }
}
function localTime(iso: string): string {
  const d = new Date(iso)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
