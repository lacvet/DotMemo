/** 블록과 인라인 조각의 화면. React를 쓰지 않는 가벼운 DOM NodeView다. */
import type { Node as PMNode } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import type { EditorView, NodeView, NodeViewConstructor } from '@tiptap/pm/view'
import { api } from '../../lib/api'
import { openFileLink } from '../../lib/file-link'
import { queryClient } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { useUi } from '../../lib/store'
import { isFileLink } from '../../../../shared/file-link'
import { isDecision } from '../../../../shared/text'
import type { Entry } from '../../../../shared/types'
import { setChecked } from './commands'
import { baseName } from './engine/attachments'
import { CALLOUTS } from './engine'
import { type DrawKind, drawKind, styled } from '../../../../shared/draw-code'
import { isRemote, languageLabel, languageOf, renderDiagram, renderMath, renderPicture, resolveRef, sanitize } from './render'
import type { Anchor, Popup, UiStore } from './ui'
import { tr } from '../../../../shared/i18n'

export interface Ctx {
  entryId?: string
  ui: UiStore
  /** 체크 상자를 누를 수 있는가. 읽기 모드에서도 된다 */
  canToggle: () => boolean
  /** 지금 끝낸 할 일에 적을 날. 적지 않으면 null */
  doneToday: () => string | null
  /** 문서를 새로 불러오는 중. 이때 만들어진 토글만 접힌 채로 시작한다 */
  loading: boolean
  /** 기록 링크가 모두 있는 기록을 가리킨다. 링크마다 찾아 확인하지 않는다 */
  knownLinks?: boolean
}

type Child = Node | string | null | undefined | false
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener)
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  for (const c of children) if (c) el.append(c)
  return el
}
/** 아이콘은 lucide와 같은 24칸 선 그림 */
const PATHS: Record<string, string> = {
  chevron: 'm9 18 6-6-6-6',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
  check: 'M20 6 9 17l-5-5',
  file: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7zM14 2v5h6',
  code: 'm16 18 6-6-6-6M8 6l-6 6 6 6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c5 5 5 15 0 20M12 2c-5 5-5 15 0 20',
  broken: 'M3 3h18v18H3zM3 16l5-5 4 4M14 14l2-2 5 5M4 4l16 16'
}
export function icon(name: keyof typeof PATHS, size = 14): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  for (const [k, v] of Object.entries({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true })) svg.setAttribute(k, String(v))
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', PATHS[name]!)
  svg.append(p)
  return svg
}
/** 요소 기준점. 다시 그려져 사라졌으면 null */
export const anchorOf = (el: Element): Anchor => () => (el.isConnected ? el.getBoundingClientRect() : null)

export function setAttrs(view: EditorView, pos: number, attrs: Record<string, unknown>): void {
  const n = view.state.doc.nodeAt(pos)
  if (n) view.dispatch(view.state.tr.setNodeMarkup(pos, null, { ...n.attrs, ...attrs }))
}
const inside = (el: Node | null) => (e: Event): boolean => !!el?.contains(e.target as Node)
/** contentDOM 밖의 변화는 ProseMirror가 되돌리지 않게 한다 */
const ignoreOutside = (content: Node | null) => (m: { type: string; target: Node }): boolean => m.type !== 'selection' && !(content && (content === m.target || content.contains(m.target)) && m.type !== 'attributes')

export const wikiTarget = (title: string): Promise<{ id: string } | null> =>
  queryClient.fetchQuery({
    queryKey: ['entries', 'wiki', title.toLowerCase()],
    queryFn: async () => {
      const whole = await api.entries.findByTitle(title)
      // [[제목|표시]] · [[제목#소제목]] 표기는 제목 전체가 없을 때만 나눠 본다
      const head = title.split(/[|#]/)[0]!.trim()
      return whole ?? (head && head !== title ? await api.entries.findByTitle(head) : null)
    }
  })
/** 위키링크로 이동. 없는 기록은 만들어서 연다 */
export async function openWiki(title: string, from: string | undefined, newTab: boolean): Promise<void> {
  const hit = await wikiTarget(title)
  if (hit) return useUi.getState().openEntry(hit.id, { newTab })
  const parent = from ? queryClient.getQueryData<Entry | null>(['entry', from]) : null
  const made = await api.entries.create({ title: title.split(/[|#]/)[0]!.trim() || title, projectId: parent?.projectId ?? null })
  useUi.getState().openEntry(made.id, { newTab })
  toast(tr('\'{title}\' 기록을 만들었습니다.', { title: made.title }), {
    label: tr('실행 취소'),
    run: () => void api.entries.remove([made.id]).then(() => useUi.getState().dropEntries([made.id])).catch(toastError)
  })
}
export async function openFile(dest: string): Promise<void> {
  if (await api.attachments.open(dest)) return
  // 첨부가 아닌 [글](C:\\경로)는 밖에 있는 파일이다
  if (isFileLink(dest)) await openFileLink(dest)
  else toastError(new Error(tr('첨부 파일을 찾을 수 없습니다: {baseName}', { baseName: baseName(dest) })))
}

/** 떠 있는 그림들. 첨부가 바뀌면 주소를 다시 물어, 가리기 전의 그림이 화면에 남지 않게 한다 */
const pictures = new Set<() => void>()
let watching = false
function watch(again: () => void): () => void {
  if (!watching) {
    watching = true
    api.on('data:changed', ({ scope }) => { if (scope === 'attachments') for (const f of pictures) f() })
  }
  pictures.add(again)
  return () => void pictures.delete(again)
}

export function nodeViews(ctx: Ctx): Record<string, NodeViewConstructor> {
  const popup = (p: Popup): void => ctx.ui.setState({ popup: p })

  const listItem: NodeViewConstructor = (node, view, getPos) => {
    let cur = node
    const box = h('input', { type: 'checkbox', contenteditable: 'false', 'aria-label': tr('완료') })
    const content = h('div', { class: 'body' })
    const dom = h('li', {}, box, content)
    const paint = (): void => {
      const c = cur.attrs['checked'] as string | null
      dom.toggleAttribute('data-task', c !== null)
      dom.toggleAttribute('data-done', c !== null && c !== ' ')
      box.hidden = c === null
      box.checked = c !== null && c !== ' '
    }
    paint()
    // 편집기의 선택을 옮기지 않는다
    box.addEventListener('mousedown', (e) => e.preventDefault())
    box.addEventListener('click', (e) => {
      e.preventDefault()
      const pos = getPos()
      if (pos !== undefined && ctx.canToggle()) setTimeout(() => setChecked(view, pos, cur.attrs['checked'] === ' ' ? 'x' : ' ', ctx.doneToday()))
    })
    return {
      dom,
      contentDOM: content,
      update(n) {
        if (n.type !== cur.type) return false
        cur = n
        paint()
        return true
      },
      stopEvent: inside(box),
      ignoreMutation: ignoreOutside(content)
    }
  }

  const codeBlock: NodeViewConstructor = (node, view, getPos) => {
    let cur = node
    let drawn = ''
    const label = h('span')
    const lang = h('button', { type: 'button', class: 'lang', 'aria-label': tr('언어 선택') }, label)
    const copy = h('button', { type: 'button', class: 'tool', title: tr('코드 복사'), 'aria-label': tr('코드 복사') }, icon('copy'))
    const show = h('button', { type: 'button', class: 'tool', title: tr('원문 보기'), 'aria-label': tr('원문 보기') }, icon('code'))
    const code = h('code', { spellcheck: 'false' })
    const pre = h('pre', {}, code)
    const preview = h('div', { class: 'diagram', contenteditable: 'false' })
    const bar = h('div', { class: 'codeBar', contenteditable: 'false' }, lang, show, copy)
    const dom = h('div', { class: 'code' }, bar, preview, pre)
    let timer = 0
    const kind = (): string => {
      const l = languageOf(cur.attrs['info'] as string)
      return l === 'mermaid' ? 'mermaid' : l === 'math' || l === 'latex' ? 'math' : (drawKind(l, cur.textContent) ?? '')
    }
    const draw = (): void => {
      clearTimeout(timer)
      const k = kind()
      dom.dataset['preview'] = k
      if (!k) return
      const theme = document.documentElement.dataset['theme'] ?? ''
      // 처음 그릴 때 이 상자는 아직 화면에 붙지 않아 글꼴을 모른다. 본문의 것을 쓴다
      const font = k === 'mermaid' ? getComputedStyle(view.dom).fontFamily || getComputedStyle(document.body).fontFamily : ''
      const key = `${k}:${theme}:${font}:${cur.textContent}`
      if (key === drawn) return
      drawn = key
      const src = cur.textContent
      if (k === 'math') return void renderMath(preview, src, true).catch(toastError)
      if (!src.trim()) {
        preview.replaceChildren(tr('다이어그램 코드를 입력하세요'))
        return
      }
      const work = k === 'mermaid' ? renderDiagram(src, font) : renderPicture(k as DrawKind, src)
      work.then(
        (made) => {
          if (drawn !== key) return
          if (typeof made === 'string') preview.innerHTML = made
          else preview.replaceChildren(made ?? tr('화면에 보이지 않는 HTML'))
          delete preview.dataset['error']
        },
        (e: unknown) => {
          if (drawn !== key) return
          preview.dataset['error'] = ''
          preview.textContent = tr('다이어그램을 그릴 수 없습니다. {why}', { why: e instanceof Error ? e.message.split('\n')[0]! : '' })
        }
      )
    }
    const paint = (): void => {
      label.textContent = languageLabel(cur.attrs['info'] as string)
      // 글자를 칠 때마다 그리지 않는다
      clearTimeout(timer)
      if (drawn) timer = window.setTimeout(draw, 350)
      else draw()
    }
    paint()
    const theme = new MutationObserver(() => kind() === 'mermaid' && draw())
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    lang.addEventListener('click', () => {
      const pos = getPos()
      if (pos !== undefined && view.editable) popup({ type: 'language', pos, anchor: anchorOf(lang) })
    })
    copy.addEventListener('click', () => {
      api.clipboard.write({ text: cur.textContent }).then(() => {
        copy.replaceChildren(icon('check'))
        setTimeout(() => copy.replaceChildren(icon('copy')), 1200)
      }, toastError)
    })
    show.addEventListener('click', () => dom.toggleAttribute('data-source'))
    preview.addEventListener('dblclick', () => {
      const pos = getPos()
      if (pos === undefined || !view.editable) return
      dom.setAttribute('data-source', '')
      view.dispatch(view.state.tr.setSelection(NodeSelection.near(view.state.doc.resolve(pos + 1))))
      view.focus()
    })
    return {
      dom,
      contentDOM: code,
      update(n) {
        if (n.type !== cur.type) return false
        const same = n.textContent === cur.textContent && n.attrs['info'] === cur.attrs['info']
        cur = n
        if (!same) paint()
        return true
      },
      stopEvent: (e) => bar.contains(e.target as Node) || (preview.contains(e.target as Node) && e.type !== 'mousedown'),
      ignoreMutation: ignoreOutside(code),
      destroy() {
        clearTimeout(timer)
        theme.disconnect()
      }
    }
  }

  const math = (display: boolean): NodeViewConstructor => (node, view, getPos) => {
    let cur = node
    const dom = display ? h('div', { class: 'mathBlock' }) : h('span', { class: 'math' })
    const paint = (): void => void renderMath(dom, cur.attrs['tex'] as string, display || cur.attrs['display'] === true).catch(toastError)
    dom.toggleAttribute('data-display', node.attrs['display'] === true)
    paint()
    dom.addEventListener('click', () => {
      const pos = getPos()
      if (pos !== undefined && view.editable) popup({ type: 'math', pos, anchor: anchorOf(dom) })
    })
    return {
      dom,
      update(n) {
        if (n.type !== cur.type) return false
        const same = n.attrs['tex'] === cur.attrs['tex']
        cur = n
        if (!same) paint()
        return true
      },
      ignoreMutation: () => true
    }
  }

  const RAW_LABEL: Record<string, string> = {
    html: 'HTML', comment: tr('주석@@HTML'), yaml: tr('문서 속성'), linkdef: tr('링크 정의'), container: tr('확장 블록'), grid: tr('격자 표'), abbr: tr('약어'), deflist: tr('정의 목록'), footnote: tr('각주')
  }
  const rawBlock: NodeViewConstructor = (node, view) => {
    let cur = node
    const kind = node.attrs['kind'] as string
    const pre = h('pre', { spellcheck: 'false' })
    const preview = h('div', { class: 'html', contenteditable: 'false' })
    const toggle = h('button', { type: 'button', class: 'tool', title: tr('원문 편집'), 'aria-label': tr('원문 편집') }, icon('code'))
    const bar = h('div', { class: 'codeBar', contenteditable: 'false' }, h('span', { class: 'lang' }, RAW_LABEL[kind] ?? tr('원문')), kind === 'html' && toggle)
    const dom = h('div', { class: 'raw', 'data-kind': kind }, bar, preview, pre)
    const paint = (): void => {
      if (kind !== 'html') return
      const src = cur.textContent
      if (styled(src)) {
        const show = (made: Node): void => { if (cur.textContent === src) preview.replaceChildren(made) }
        const none = (text: string): Node => h('span', { class: 'none' }, text)
        renderPicture('html', src).then((made) => show(made ?? none(tr('화면에 보이지 않는 HTML'))), (e: unknown) => show(none(e instanceof Error ? e.message : String(e))))
        return
      }
      const body = sanitize(src)
      const visible = (body.textContent ?? '').trim() || body.querySelector('hr,img,table')
      preview.replaceChildren(visible ? body : h('span', { class: 'none' }, tr('화면에 보이지 않는 HTML')))
    }
    paint()
    toggle.addEventListener('click', () => {
      dom.toggleAttribute('data-source')
      if (dom.hasAttribute('data-source')) view.focus()
    })
    return {
      dom,
      contentDOM: pre,
      update(n) {
        if (n.type !== cur.type || n.attrs['kind'] !== kind) return false
        const same = n.textContent === cur.textContent
        cur = n
        if (!same) paint()
        return true
      },
      stopEvent: inside(bar),
      ignoreMutation: ignoreOutside(pre)
    }
  }

  const callout: NodeViewConstructor = (node, view, getPos) => {
    let cur = node
    const mark = h('button', { type: 'button', class: 'mark', contenteditable: 'false', 'aria-label': tr('콜아웃 종류 바꾸기') })
    const title = h('div', { class: 'title', contenteditable: 'false' })
    const content = h('div', { class: 'body' })
    const dom = h('div', { class: 'callout' }, mark, h('div', { class: 'main' }, title, content))
    const paint = (): void => {
      const kind = cur.attrs['kind'] as string
      dom.dataset['kind'] = CALLOUTS[kind] ? kind : 'NOTE'
      mark.textContent = CALLOUTS[kind]?.emoji ?? '📝'
      const name = cur.attrs['title'] as string
      title.textContent = name || (CALLOUTS[kind] ? tr(CALLOUTS[kind].label) : kind)
      // 정한 것은 제목 대신 내용을 앞세운다
      const decided = kind === 'SUCCESS' && isDecision(name)
      dom.toggleAttribute('data-decision', decided)
      if (decided) mark.textContent = ''
    }
    paint()
    mark.addEventListener('click', () => {
      const pos = getPos()
      if (pos !== undefined && view.editable) popup({ type: 'callout', pos, anchor: anchorOf(mark) })
    })
    return {
      dom,
      contentDOM: content,
      update(n) {
        if (n.type !== cur.type) return false
        cur = n
        paint()
        return true
      },
      stopEvent: inside(mark),
      ignoreMutation: ignoreOutside(content)
    }
  }

  const details: NodeViewConstructor = (node) => {
    const fold = h('button', { type: 'button', class: 'fold', contenteditable: 'false', 'aria-label': tr('펼치기/접기') }, icon('chevron', 16))
    const content = h('div', { class: 'main' })
    const dom = h('div', { class: 'toggle' }, fold, content)
    const set = (open: boolean): void => {
      dom.toggleAttribute('data-open', open)
      fold.setAttribute('aria-expanded', String(open))
    }
    // 펼침은 화면 상태일 뿐 본문에 저장하지 않는다
    set(node.attrs['open'] === true || !ctx.loading)
    fold.addEventListener('click', () => set(!dom.hasAttribute('data-open')))
    return { dom, contentDOM: content, update: (n) => n.type === node.type, stopEvent: inside(fold), ignoreMutation: ignoreOutside(content) }
  }

  const footnoteDef: NodeViewConstructor = (node) => {
    const content = h('div', { class: 'body' })
    const dom = h('div', { class: 'footnote', 'data-label': node.attrs['label'] }, h('span', { class: 'label', contenteditable: 'false' }, String(node.attrs['label'])), content)
    return { dom, contentDOM: content, update: (n) => n.type === node.type && n.attrs['label'] === node.attrs['label'], ignoreMutation: ignoreOutside(content) }
  }

  const table: NodeViewConstructor = (node) => {
    const body = h('tbody')
    const dom = h('div', { class: 'table' }, h('table', {}, body))
    return { dom, contentDOM: body, update: (n) => n.type === node.type, ignoreMutation: ignoreOutside(body) }
  }

  const wikiLink: NodeViewConstructor = (node) => {
    const title = node.attrs['title'] as string
    const shown = title.includes('|') ? title.slice(title.lastIndexOf('|') + 1).trim() || title : title
    const dom = h('span', { class: 'wiki', role: 'link', 'data-title': title }, shown)
    if (!ctx.knownLinks) wikiTarget(title).then((t) => dom.toggleAttribute('data-missing', !t), () => {})
    dom.addEventListener('click', (e) => {
      if (!e.altKey) openWiki(title, ctx.entryId, e.metaKey || e.ctrlKey).catch(toastError)
    })
    return { dom, ignoreMutation: () => true }
  }
  const blockRef: NodeViewConstructor = (node) => {
    const id = node.attrs['id'] as string
    const dom = h('span', { class: 'blockRef', role: 'link' }, `((${id}))`)
    let target: string | null = null
    queryClient.fetchQuery({ queryKey: ['links', 'block', id], queryFn: () => api.links.resolveBlock(id) }).then(
      (b) => {
        dom.toggleAttribute('data-missing', !b)
        if (!b) return dom.setAttribute('title', tr('가리키는 블록을 찾을 수 없습니다. 원본 문단이 바뀌었을 수 있습니다.'))
        target = b.entryId
        dom.textContent = b.content.split('\n').find((l) => l.trim())?.replace(/^\s*(?:#{1,6}|[-*+]|\d+[.)]|>)\s+(?:\[[ xX]\]\s+)?/, '') || `((${id}))`
        dom.title = `${b.entryTitle || tr('제목 없음')}\n\n${b.content}`
      },
      () => {}
    )
    dom.addEventListener('click', (e) => target && useUi.getState().openEntry(target, { newTab: e.metaKey || e.ctrlKey }))
    return { dom, ignoreMutation: () => true }
  }
  const footnoteRef: NodeViewConstructor = (node, view) => {
    const label = node.attrs['label'] as string
    const dom = h('sup', { class: 'noteRef', role: 'link' }, label)
    dom.addEventListener('mouseenter', () => {
      dom.title = view.dom.querySelector(`.footnote[data-label="${CSS.escape(label)}"] .body`)?.textContent ?? tr('각주 내용이 없습니다.')
    })
    dom.addEventListener('click', () => view.dom.querySelector(`.footnote[data-label="${CSS.escape(label)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    return { dom, ignoreMutation: () => true }
  }
  const rawInline: NodeViewConstructor = (node, view, getPos) => {
    const raw = node.attrs['raw'] as string
    const dom = h('span', { class: 'rawInline', title: raw }, raw.startsWith('<!--') ? tr('주석@@HTML') : raw)
    dom.addEventListener('click', () => {
      const pos = getPos()
      if (pos !== undefined && view.editable) popup({ type: 'source', pos, anchor: anchorOf(dom) })
    })
    return { dom, ignoreMutation: () => true }
  }
  const fileLink: NodeViewConstructor = (node) => {
    const dest = node.attrs['dest'] as string
    const dom = h('span', { class: 'file', role: 'link', title: dest }, icon('file'), (node.attrs['label'] as string) || baseName(dest))
    // 밖에 있는 파일은 누르기 전에 있는지 확인하지 않는다
    if (!isFileLink(dest)) resolveRef(ctx.entryId, dest).then((url) => dom.toggleAttribute('data-missing', !url), () => {})
    dom.addEventListener('click', (e) => {
      if (!e.altKey) openFile(dest).catch(toastError)
    })
    return { dom, ignoreMutation: () => true }
  }

  const image: NodeViewConstructor = (node, view, getPos) => {
    let cur = node
    let dest = ''
    const img = h('img', { draggable: 'false' })
    const grip = h('span', { class: 'grip', title: tr('끌어서 크기 바꾸기') })
    const size = h('span', { class: 'size' })
    const note = h('span', { class: 'missing' })
    const dom = h('span', { class: 'image' }, img, note, grip, size)
    const paint = (): void => {
      const a = cur.attrs
      img.alt = a['alt'] as string
      if (a['title']) img.title = (a['title'] as string).slice(1, -1)
      img.style.width = a['width'] ? `${a['width']}px` : ''
      if (a['height']) img.style.height = `${a['height']}px`
      if (a['align']) dom.dataset['align'] = a['align'] as string
      else delete dom.dataset['align']
      dom.toggleAttribute('data-invert', !!a['invert'])
      if (a['dest'] === dest) return
      dest = a['dest'] as string
      delete dom.dataset['missing']
      if (isRemote(dest)) {
        // 앱은 네트워크를 쓰지 않는다. 웹 이미지는 눌러서 브라우저로 연다
        dom.dataset['missing'] = 'remote'
        note.replaceChildren(icon('globe', 16), tr(' 웹 이미지 · {a}', { a: (a['alt'] as string) || dest }))
        note.title = dest
      } else if (dest.startsWith('data:image/')) img.src = dest
      else find()
    }
    const find = (): void => {
      const want = dest
      if (isRemote(want) || want.startsWith('data:')) return
      resolveRef(ctx.entryId, want).then(
        (url) => {
          if (want !== dest) return
          if (url) {
            if (img.getAttribute('src') === url) return
            img.src = url
            delete dom.dataset['missing']
          } else {
            dom.dataset['missing'] = 'file'
            note.replaceChildren(icon('broken', 16), tr(' 이미지를 찾을 수 없음 · {attrs}', { attrs: (cur.attrs['alt'] as string) || baseName(want) }))
            note.title = want
          }
        },
        () => {}
      )
    }
    paint()
    const unwatch = watch(find)
    img.addEventListener('error', () => {
      if (!dest || dom.dataset['missing']) return
      dom.dataset['missing'] = 'file'
      note.replaceChildren(icon('broken', 16), tr(' 이미지를 표시할 수 없음 · {baseName}', { baseName: baseName(dest) }))
    })
    note.addEventListener('click', () => {
      if (dom.dataset['missing'] === 'remote') api.app.openExternal(dest).catch(toastError)
    })
    // 선택된 이미지는 draggable이라, 막지 않으면 브라우저의 끌기가 시작되어 크기 조절이 취소된다
    grip.addEventListener('mousedown', (e) => e.preventDefault())
    grip.addEventListener('pointerdown', (e) => {
      if (!view.editable) return
      e.preventDefault()
      e.stopPropagation()
      grip.setPointerCapture(e.pointerId)
      const from = e.clientX
      const start = img.getBoundingClientRect().width
      const max = Math.min(1200, dom.parentElement?.clientWidth ?? 1200)
      // 가운데 정렬이면 양쪽으로 함께 커진다
      const k = cur.attrs['align'] === 'center' ? 2 : cur.attrs['align'] === 'right' ? -1 : 1
      let width = Math.round(start)
      const move = (m: PointerEvent): void => {
        width = Math.round(Math.max(50, Math.min(max, start + (m.clientX - from) * k)))
        img.style.width = `${width}px`
        img.style.height = ''
        dom.dataset['resizing'] = ''
        size.textContent = `${width}px`
      }
      const up = (): void => {
        grip.removeEventListener('pointermove', move)
        delete dom.dataset['resizing']
        const pos = getPos()
        if (pos !== undefined && Math.abs(width - start) > 1) setAttrs(view, pos, { width, height: null, raw: null })
      }
      grip.addEventListener('pointermove', move)
      grip.addEventListener('lostpointercapture', up, { once: true })
    })
    dom.addEventListener('dblclick', () => !isRemote(dest) && openFile(dest).catch(toastError))
    return {
      dom,
      update(n) {
        if (n.type !== cur.type) return false
        cur = n
        paint()
        return true
      },
      stopEvent: inside(grip),
      ignoreMutation: () => true,
      destroy: unwatch
    }
  }

  return { listItem, codeBlock, mathBlock: math(true), math: math(false), rawBlock, callout, details, footnoteDef, table, wikiLink, blockRef, footnoteRef, rawInline, fileLink, image }
}

/** 접힌 토글과 원문이 가려진 블록 안의 위치를 화면에 드러낸다 */
export function reveal(view: EditorView, pos: number): void {
  let el: Node | null = view.domAtPos(pos).node
  for (; el && el !== view.dom; el = el.parentNode) {
    if (!(el instanceof HTMLElement)) continue
    if (el.classList.contains('toggle')) el.setAttribute('data-open', '')
    if (el.classList.contains('code') || el.classList.contains('raw')) el.setAttribute('data-source', '')
  }
}
export type { NodeView, PMNode }
