/**
 * 편집 문서 스키마. 화면(NodeView)이나 앱 API에 의존하지 않아 단위 테스트에서도 그대로 쓴다.
 * - sid: 불러온 원문 조각을 가리키는 번호. 직렬화할 때 노드가 처음과 같으면 원문을 그대로 쓴다.
 * - raw: 인라인 조각의 원문. 속성을 바꾸는 명령은 raw를 null로 지워야 한다.
 */
import { Extension, Mark, mergeAttributes, Node, type Extensions } from '@tiptap/core'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'

const Doc = Node.create({ name: 'doc', topNode: true, content: 'block+' })
const Text = Node.create({ name: 'text', group: 'inline' })

const Paragraph = Node.create({
  name: 'paragraph',
  priority: 1000,
  group: 'block',
  content: 'inline*',
  parseHTML: () => [{ tag: 'p' }],
  renderHTML: ({ HTMLAttributes }) => ['p', HTMLAttributes, 0]
})
const Heading = Node.create({
  name: 'heading',
  group: 'block',
  content: 'inline*',
  defining: true,
  addAttributes: () => ({ level: { default: 1, rendered: false } }),
  parseHTML: () => [1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level } })),
  renderHTML: ({ node, HTMLAttributes }) => [`h${node.attrs['level']}`, HTMLAttributes, 0]
})
const HorizontalRule = Node.create({
  name: 'horizontalRule',
  group: 'block',
  parseHTML: () => [{ tag: 'hr' }],
  renderHTML: ({ HTMLAttributes }) => ['hr', HTMLAttributes]
})
const Blockquote = Node.create({
  name: 'blockquote',
  group: 'block',
  content: 'block+',
  defining: true,
  parseHTML: () => [{ tag: 'blockquote' }],
  renderHTML: ({ HTMLAttributes }) => ['blockquote', HTMLAttributes, 0]
})
const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes: () => ({
    kind: { default: 'NOTE' },
    /** 구버전 앱이 쓰던 이모지 형식이 기본이다 */
    syntax: { default: 'emoji' },
    title: { default: '' },
    fold: { default: '' }
  }),
  parseHTML: () => [{ tag: 'div[data-type=callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes({ 'data-type': 'callout' }, HTMLAttributes), 0]
})

const BulletList = Node.create({
  name: 'bulletList',
  group: 'block list',
  content: 'listItem+',
  addAttributes: () => ({ marker: { default: '-', rendered: false } }),
  parseHTML: () => [{ tag: 'ul' }],
  renderHTML: ({ HTMLAttributes }) => ['ul', HTMLAttributes, 0]
})
const OrderedList = Node.create({
  name: 'orderedList',
  group: 'block list',
  content: 'listItem+',
  addAttributes: () => ({
    marker: { default: '.', rendered: false },
    start: { default: 1, parseHTML: (e) => Number(e.getAttribute('start') ?? 1), renderHTML: (a) => (a['start'] === 1 ? {} : { start: a['start'] }) }
  }),
  parseHTML: () => [{ tag: 'ol' }],
  renderHTML: ({ HTMLAttributes }) => ['ol', HTMLAttributes, 0]
})
/** 체크 상자는 목록 종류가 아니라 항목의 속성이다. Markdown에서는 한 목록에 섞일 수 있다 */
const ListItem = Node.create({
  name: 'listItem',
  content: 'paragraph block*',
  defining: true,
  addAttributes: () => ({
    checked: {
      default: null,
      parseHTML: (e) => {
        const own = e.getAttribute('data-checked')
        if (own !== null) return own
        const box = e.querySelector<HTMLInputElement>(':scope > input[type=checkbox], :scope > label > input[type=checkbox], :scope > p:first-child > input[type=checkbox]')
        return box ? (box.checked || box.hasAttribute('checked') ? 'x' : ' ') : null
      },
      renderHTML: (a) => (a['checked'] === null ? {} : { 'data-checked': a['checked'] })
    }
  }),
  parseHTML: () => [{ tag: 'li' }],
  renderHTML: ({ HTMLAttributes }) => ['li', HTMLAttributes, 0]
})

const CodeBlock = Node.create({
  name: 'codeBlock',
  group: 'block',
  content: 'text*',
  marks: '',
  code: true,
  defining: true,
  addAttributes: () => ({
    /** 펜스 뒤 정보 전체. 첫 낱말이 언어다 */
    info: {
      default: '',
      parseHTML: (e) => e.getAttribute('data-info') ?? /language-([\w+#-]+)/.exec(e.querySelector('code')?.className ?? e.className)?.[1] ?? '',
      renderHTML: (a) => (a['info'] ? { 'data-info': a['info'] } : {})
    }
  }),
  parseHTML: () => [{ tag: 'pre', preserveWhitespace: 'full' }],
  renderHTML: ({ HTMLAttributes }) => ['pre', HTMLAttributes, ['code', 0]]
})
const MathBlock = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  addAttributes: () => ({ tex: { default: '' }, oneline: { default: false, rendered: false } }),
  parseHTML: () => [{ tag: 'div[data-type=mathBlock]' }],
  renderHTML: ({ node, HTMLAttributes }) => ['div', mergeAttributes({ 'data-type': 'mathBlock' }, HTMLAttributes), `$$${node.attrs['tex']}$$`]
})
/** 해석하지 않는 문법. 글자 그대로 보여 주고 글자 그대로 저장한다 */
const RawBlock = Node.create({
  name: 'rawBlock',
  group: 'block',
  content: 'text*',
  marks: '',
  code: true,
  defining: true,
  isolating: true,
  addAttributes: () => ({ kind: { default: 'html' } }),
  parseHTML: () => [{ tag: 'pre[data-type=rawBlock]', preserveWhitespace: 'full', priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => ['pre', mergeAttributes({ 'data-type': 'rawBlock' }, HTMLAttributes), 0]
})
const Details = Node.create({
  name: 'details',
  group: 'block',
  content: 'detailsSummary detailsContent',
  defining: true,
  isolating: true,
  addAttributes: () => ({ open: { default: true, parseHTML: (e) => e.hasAttribute('open'), renderHTML: (a) => (a['open'] ? { open: '' } : {}) } }),
  parseHTML: () => [{ tag: 'details' }],
  renderHTML: ({ HTMLAttributes }) => ['details', HTMLAttributes, 0]
})
const DetailsSummary = Node.create({
  name: 'detailsSummary',
  content: 'inline*',
  defining: true,
  isolating: true,
  selectable: false,
  parseHTML: () => [{ tag: 'summary' }],
  renderHTML: ({ HTMLAttributes }) => ['summary', HTMLAttributes, 0]
})
const DetailsContent = Node.create({
  name: 'detailsContent',
  content: 'block+',
  defining: true,
  selectable: false,
  parseHTML: () => [{ tag: 'div[data-type=detailsContent]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes({ 'data-type': 'detailsContent' }, HTMLAttributes), 0]
})
const FootnoteDef = Node.create({
  name: 'footnoteDef',
  group: 'block',
  content: 'inline*',
  defining: true,
  addAttributes: () => ({ label: { default: '1' } }),
  parseHTML: () => [{ tag: 'div[data-type=footnoteDef]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes({ 'data-type': 'footnoteDef' }, HTMLAttributes), 0]
})

// ── 인라인 ──
const HardBreak = Node.create({
  name: 'hardBreak',
  group: 'inline',
  inline: true,
  selectable: false,
  linebreakReplacement: true,
  addAttributes: () => ({ raw: { default: null, rendered: false } }),
  parseHTML: () => [{ tag: 'br' }],
  renderHTML: () => ['br'],
  renderText: () => '\n'
})
const atom = (name: string, attrs: Record<string, unknown>, text: (a: Record<string, unknown>) => string): Node =>
  Node.create({
    name,
    group: 'inline',
    inline: true,
    atom: true,
    addAttributes: () => Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, { default: v }])),
    parseHTML: () => [{ tag: `span[data-type=${name}]` }],
    renderHTML: ({ node, HTMLAttributes }) => ['span', mergeAttributes({ 'data-type': name }, HTMLAttributes), text(node.attrs)],
    renderText: ({ node }) => text(node.attrs)
  })
export const WikiLink = atom('wikiLink', { title: '' }, (a) => `[[${a['title']}]]`)
export const BlockRef = atom('blockRef', { id: '' }, (a) => `((${a['id']}))`)
export const FootnoteRef = atom('footnoteRef', { label: '' }, (a) => `[^${a['label']}]`)
export const RawInline = atom('rawInline', { raw: '' }, (a) => String(a['raw']))
export const MathInline = atom('math', { tex: '', display: false, raw: null }, (a) => (a['display'] ? `$$${a['tex']}$$` : `$${a['tex']}$`))
export const FileLink = atom('fileLink', { label: '', dest: '', raw: null }, (a) => String(a['label']))
export const ImageNode = Node.create({
  name: 'image',
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
  addAttributes: () => ({
    alt: { default: '' },
    dest: { default: '', parseHTML: (e) => e.getAttribute('data-dest') ?? e.getAttribute('src') ?? '', renderHTML: (a) => ({ src: a['dest'], 'data-dest': a['dest'] }) },
    width: { default: null, parseHTML: (e) => Number.parseInt(e.getAttribute('width') ?? '', 10) || null },
    height: { default: null, rendered: false },
    align: { default: null, parseHTML: (e) => e.getAttribute('data-align'), renderHTML: (a) => (a['align'] ? { 'data-align': a['align'] } : {}) },
    invert: { default: false, parseHTML: (e) => e.hasAttribute('data-invert'), renderHTML: (a) => (a['invert'] ? { 'data-invert': '' } : {}) },
    title: { default: null, rendered: false },
    raw: { default: null, parseHTML: (e) => e.getAttribute('data-raw'), renderHTML: (a) => (a['raw'] ? { 'data-raw': a['raw'] } : {}) }
  }),
  parseHTML: () => [{ tag: 'img[src]' }],
  renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes]
})

// ── 마크 ──
const mark = (name: string, tags: string[], d?: string): Mark =>
  Mark.create({
    name,
    ...(d ? { addAttributes: () => ({ d: { default: d, rendered: false } }) } : {}),
    parseHTML: () => tags.map((tag) => ({ tag })),
    renderHTML: ({ HTMLAttributes }) => [tags[0]!, HTMLAttributes, 0]
  })
const Link = Mark.create({
  name: 'link',
  priority: 900,
  inclusive: false,
  addAttributes: () => ({
    href: { default: '' },
    /** inline [글](주소) · bare 맨 주소 · angle <주소> · ref [글][참조] */
    form: { default: 'inline', rendered: false },
    /** 닫는 대괄호부터의 원문 */
    tail: { default: null, rendered: false }
  }),
  parseHTML: () => [{ tag: 'a[href]', getAttrs: (e) => (/^(?:https?:|mailto:|tel:|file:|#|\/|\.)/i.test(e.getAttribute('href') ?? '') ? null : false) }],
  renderHTML: ({ HTMLAttributes }) => ['a', mergeAttributes(HTMLAttributes, { rel: 'noopener noreferrer' }), 0]
})
/** 본문에 직접 쓴 서식용 HTML (<u>, <kbd>, <span style="color">) */
const Html = Mark.create({
  name: 'html',
  priority: 800,
  excludes: '',
  addAttributes: () => ({ tag: { default: 'u', rendered: false }, open: { default: '<u>', rendered: false }, close: { default: '</u>', rendered: false } }),
  parseHTML: () => ['u', 'kbd'].map((tag) => ({ tag, attrs: { tag, open: `<${tag}>`, close: `</${tag}>` } })),
  renderHTML: ({ mark: m }) => {
    const tag = SAFE_TAG[m.attrs['tag'] as string] ?? (m.attrs['tag'] as string)
    const style = safeStyle(m.attrs['open'] as string)
    return [tag, style ? { style } : {}, 0]
  }
})
const SAFE_TAG: Record<string, string> = { font: 'span' }
/** 여는 태그에서 색, 배경색, 글자 크기만 읽는다 */
export function safeStyle(open: string): string {
  const css = /style\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(open)
  const color = /\scolor\s*=\s*["']?([#\w]+)/i.exec(open)
  const src = css?.[1] ?? css?.[2] ?? (color ? `color:${color[1]}` : '')
  return src
    .split(';')
    .map((d) => /^\s*(font-size)\s*:\s*([\d.]{1,5}(?:em|rem|%|px|pt))\s*$/i.exec(d) ?? /^\s*(color|background|background-color)\s*:\s*(#[0-9a-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d.,%\s/]+\)|var\(--[\w-]+\))\s*$/i.exec(d))
    .filter((m) => m !== null)
    .map((m) => `${m[1]}:${m[2]}`)
    .join(';')
}
/** 이스케이프·엔티티·코드의 원문. 글자가 그대로면 raw를 다시 쓴다 */
const Src = Mark.create({
  name: 'src',
  priority: 10,
  inclusive: false,
  excludes: 'src',
  addAttributes: () => ({ raw: { default: '', rendered: false }, text: { default: '', rendered: false } }),
  renderHTML: () => ['span', 0]
})
const Code = Mark.create({
  name: 'code',
  excludes: 'code',
  priority: 100,
  code: true,
  exitable: true,
  parseHTML: () => [{ tag: 'code' }],
  renderHTML: () => ['code', 0]
})

const Sid = Extension.create({
  name: 'sid',
  addGlobalAttributes: () => [{ types: SID_TYPES, attributes: { sid: { default: 0, rendered: false, keepOnSplit: false } } }]
})
export const BLOCKS = ['paragraph', 'heading', 'horizontalRule', 'blockquote', 'callout', 'bulletList', 'orderedList', 'codeBlock', 'mathBlock', 'rawBlock', 'details', 'footnoteDef', 'table']
const SID_TYPES = [...BLOCKS, 'listItem', 'tableRow', 'tableCell', 'tableHeader']

export const schemaExtensions: Extensions = [
  Doc, Text, Paragraph, Heading, HorizontalRule, Blockquote, Callout, BulletList, OrderedList, ListItem, CodeBlock, MathBlock, RawBlock,
  Details, DetailsSummary, DetailsContent, FootnoteDef,
  // 표 칸은 Markdown에서 한 줄이므로 문단 하나만 담는다
  Table.configure({ resizable: false, renderWrapper: true, View: null }), TableRow, TableCell.extend({ content: 'paragraph' }), TableHeader.extend({ content: 'paragraph' }),
  HardBreak, WikiLink, BlockRef, FootnoteRef, RawInline, MathInline, FileLink, ImageNode,
  Link, Html, Src, Code,
  mark('bold', ['strong', 'b'], '**'), mark('italic', ['em', 'i'], '*'), mark('strike', ['s', 'del', 'strike']), mark('highlight', ['mark']),
  mark('ins', ['ins']), mark('sub', ['sub']), mark('sup', ['sup']), Sid
]
