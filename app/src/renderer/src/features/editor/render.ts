/** 본문을 화면에 그리는 데 쓰는 무거운 부품. 처음 필요할 때 불러온다. */
import type Katex from 'katex'
import type { Mermaid } from 'mermaid'
import { type DrawKind, drawCode } from '../../../../shared/draw-code'
import { api } from '../../lib/api'
import { type Msg, same, tr, trLater } from '../../../../shared/i18n'

// ── 수식 ──
let katex: Promise<typeof Katex> | undefined
export async function renderMath(el: HTMLElement, tex: string, display: boolean): Promise<void> {
  katex ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => m.default)
  const k = await katex
  el.dataset['tex'] = tex
  if (!tex.trim()) el.textContent = tr('수식을 입력하세요')
  else {
    k.render(tex, el, { displayMode: display, throwOnError: false, trust: false, strict: 'ignore', errorColor: 'var(--danger)' })
  }
  el.dataset['empty'] = String(!tex.trim())
}

// ── 다이어그램 ──
let mermaid: Promise<Mermaid> | undefined
let seq = 0
let turn: Promise<unknown> = Promise.resolve()
/** 넓은 그림을 본문 폭에 맞춰 줄일 때 이보다 작게는 줄이지 않는다. 넘치면 옆으로 민다 */
const LEAST = 0.8
/**
 * 한 번에 하나씩 그린다. 테마나 글꼴이 바뀌면 다시 불러야 한다.
 * font: 보일 자리의 글꼴 이름(계산된 값). Mermaid가 이 이름으로 글자를 재어 상자를 정한다. 'inherit'처럼 재지 못하는 이름이면 10px로 재어 상자가 글보다 작아진다
 */
export function renderDiagram(code: string, font: string): Promise<string> {
  mermaid ??= import('mermaid').then((m) => m.default)
  const job = turn.then(async () => {
    const m = await mermaid!
    const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'
    m.initialize({ startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'default', fontFamily: font, suppressErrorRendering: true })
    // 글꼴을 다 읽기 전에 재면 다른 글꼴의 너비가 나온다
    await Promise.all(['', 'bold '].map((w) => document.fonts.load(`${w}14px ${font}`, code).catch(() => [])))
    const { svg } = await m.render(`snotion-mermaid-${++seq}`, code)
    const wide = Number(/\bviewBox="[-\d.]+ [-\d.]+ ([\d.]+)/.exec(svg)?.[1])
    return wide ? svg.replace(/style="/, `style="min-width:${Math.round(wide * LEAST)}px;`) : svg
  })
  turn = job.catch(() => {})
  return job
}

/** 본문 폭과 비슷한 종이의 너비 */
const PAGE = 760
/** SVG나 HTML 코드를 그림으로 그린다. 보일 것이 없으면 null */
export async function renderPicture(kind: DrawKind, code: string): Promise<HTMLImageElement | null> {
  const made = await drawCode(kind, code, PAGE)
  if (!made) return null
  const img = new Image(Math.round(made.width), Math.round(made.height))
  img.className = 'drawn'
  img.alt = kind === 'svg' ? 'SVG' : 'HTML'
  img.style.minWidth = `${Math.round(Math.min(made.width, made.width * LEAST))}px`
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(made.svg)}`
  await img.decode().catch(() => { throw new Error(tr('SVG나 HTML의 문법을 확인하세요.')) })
  return img
}

// ── 코드 색 ──
const ALIAS: Record<string, string> = { sh: 'bash', zsh: 'bash', svg: 'xml', html: 'xml', xaml: 'xml', 'c#': 'csharp', 'c++': 'cpp', yml: 'yaml', text: '', plaintext: '', txt: '' }
export const LANGUAGES: readonly [string, Msg][] = [
  ['', trLater('일반 텍스트')], ['bash', same('Bash')], ['c', same('C')], ['cpp', same('C++')], ['csharp', same('C#')], ['css', same('CSS')], ['diff', same('Diff')], ['go', same('Go')], ['graphql', same('GraphQL')],
  ['html', same('HTML')], ['ini', same('INI / TOML')], ['java', same('Java')], ['javascript', same('JavaScript')], ['json', same('JSON')], ['kotlin', same('Kotlin')], ['lua', same('Lua')], ['makefile', same('Makefile')],
  ['markdown', same('Markdown')], ['math', trLater('수식 (LaTeX)')], ['mermaid', trLater('Mermaid 다이어그램')], ['objectivec', same('Objective-C')], ['perl', same('Perl')], ['php', same('PHP')], ['python', same('Python')], ['r', same('R')],
  ['ruby', same('Ruby')], ['rust', same('Rust')], ['scss', same('SCSS')], ['shell', same('Shell')], ['sql', same('SQL')], ['svg', same('SVG')], ['swift', same('Swift')], ['typescript', same('TypeScript')], ['vbnet', same('VB.NET')], ['xml', same('XML')], ['yaml', same('YAML')]
]
export const languageOf = (info: string): string => /^[^\s{,]*/.exec(info)![0].toLowerCase()
export const languageLabel = (info: string): string => {
  const lang = languageOf(info)
  const known = LANGUAGES.find(([id]) => id === lang) ?? LANGUAGES.find(([id]) => id && id === ALIAS[lang])
  return known ? tr(known[1]) : info || tr('일반 텍스트')
}

type Paint = typeof import('./code-color').paint
let paint: Paint | undefined
let loading = false
const waiting = new Set<() => void>()
/** 색칠 규칙을 다 읽으면 부른다. 이미 읽었으면 부를 일이 없다. 돌려주는 함수로 그만둔다 */
export function whenColored(then: () => void): () => void {
  if (paint) return () => {}
  waiting.add(then)
  return () => void waiting.delete(then)
}
function loadColors(): void {
  if (loading) return
  loading = true
  import('./code-color').then(
    (m) => {
      paint = m.paint
      for (const f of [...waiting]) f()
      waiting.clear()
    },
    // 색만 없을 뿐 글은 그대로 쓸 수 있다. 다음에 다시 읽어 본다
    () => { loading = false }
  )
}
/** [시작, 끝, 클래스] 목록. 색칠 규칙을 아직 읽지 못했으면 읽기 시작하고 null */
export function highlight(code: string, info: string): [number, number, string][] | null {
  const raw = languageOf(info)
  const lang = ALIAS[raw] ?? raw
  // 아주 긴 코드는 입력이 느려지지 않도록 칠하지 않는다
  if (!lang || lang === 'math' || lang === 'mermaid' || code.length > 60_000) return []
  if (paint) return paint(code, lang)
  loadColors()
  return null
}

// ── HTML ──
const TAGS = new Set('a abbr b blockquote br caption center code col colgroup dd del details div dl dt em font h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p pre q rp rt ruby s samp small span strike strong sub summary sup table tbody td tfoot th thead tr tt u ul var'.split(' '))
const ATTRS = new Set('align alt cite colspan height href open rowspan span src start style title type valign width'.split(' '))
const STYLE = /^(?:color|background|background-color|text-align|font-weight|font-style|text-decoration|width|height|max-width|padding|margin|border|vertical-align)$/i
/** 허용 목록에 있는 태그와 속성만 남긴다. 스크립트·이벤트·외부 요청은 남지 않는다 */
export function sanitize(html: string): DocumentFragment {
  const src = new DOMParser().parseFromString(html, 'text/html').body
  const out = document.createDocumentFragment()
  const copy = (from: Node, to: Node): void => {
    for (const n of from.childNodes) {
      if (n.nodeType === 3) to.appendChild(document.createTextNode(n.nodeValue ?? ''))
      if (n.nodeType !== 1) continue
      const e = n as Element
      const tag = e.localName
      if (['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math', 'title', 'head'].includes(tag)) continue
      if (!TAGS.has(tag)) {
        copy(e, to)
        continue
      }
      const el = document.createElement(tag)
      for (const a of e.attributes) {
        const name = a.name.toLowerCase()
        if (!ATTRS.has(name)) continue
        if (name === 'href' && !/^(?:https?:|mailto:|tel:|#)/i.test(a.value.trim())) continue
        if (name === 'src' && !/^data:image\/(?:png|jpe?g|gif|webp|bmp);/i.test(a.value.trim())) {
          el.setAttribute('data-src', a.value)
          continue
        }
        if (name === 'style') {
          const css = a.value.split(';').filter((d) => STYLE.test(d.split(':')[0]!.trim()) && !/url\(|expression|image|@import|\\/i.test(d)).join(';')
          if (css) el.setAttribute('style', css)
        } else el.setAttribute(name, a.value)
      }
      copy(e, el)
      to.appendChild(el)
    }
  }
  copy(src, out)
  return out
}

// ── 첨부 ──
type Waiter = (url: string | null) => void
const queue = new Map<string, Map<string, Waiter[]>>()
/** 같은 순간에 필요한 첨부 주소를 한 번에 묻는다 */
export function resolveRef(entryId: string | undefined, ref: string): Promise<string | null> {
  const key = entryId ?? ''
  return new Promise((done) => {
    let batch = queue.get(key)
    if (!batch) {
      queue.set(key, (batch = new Map()))
      queueMicrotask(async () => {
        const b = queue.get(key)!
        queue.delete(key)
        const got = await api.attachments.resolve([...b.keys()], entryId).catch(() => ({}) as Record<string, string | null>)
        for (const [r, ws] of b) for (const w of ws) w(got[r] ?? null)
      })
    }
    batch.set(ref, [...(batch.get(ref) ?? []), done])
  })
}
export const isRemote = (dest: string): boolean => /^https?:/i.test(dest)
