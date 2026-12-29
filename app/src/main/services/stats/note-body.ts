/**
 * 기록의 본문을 보고서에 넣을 조각으로 나눈다. 문단은 여러 줄이어도 한 항목이고, 목록은 단계를 지키며, 그림·표·HTML·구성도는 적은 그대로 둔다.
 * 할 일, 정한 것, 이슈, 주의 상자는 보고서의 다른 자리에 나오므로 뺀다.
 */
import type { Blockquote, Html, List, ListItem, RootContent } from 'mdast'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { frontmatterFromMarkdown } from 'mdast-util-frontmatter'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { mathFromMarkdown } from 'mdast-util-math'
import { frontmatter } from 'micromark-extension-frontmatter'
import { gfm } from 'micromark-extension-gfm'
import { math } from 'micromark-extension-math'
import { sameTitle, titleDate } from '../../../shared/day-title'
import { styled } from '../../../shared/draw-code'
import { plainInline } from '../../../shared/text'
import { isAttachmentRef, isFileRef, readImage, replaceDests, scanLinks } from '../export/links'
import { BOX, HEAD } from './decisions'
import { ALERT, ISSUE } from './issues'

export interface Piece {
  /** head: 본문의 소제목. item: 글머리표 하나. block: 글머리표 없이 두는 것(그림, 표, 인용, 항목에 딸린 문단) */
  kind: 'head' | 'item' | 'block'
  /** 문단에서 온 항목 */
  para?: boolean
  /** 그림, 표, 코드, 수식, HTML */
  figure?: boolean
  /** 들여쓰기를 뺀 줄 */
  text: string[]
  /** 글머리표: '-' 또는 '3.' */
  mark: string
  /** 본문의 줄 번호(0부터) */
  line: number
  /** 이것이 딸린 소제목이나 항목 */
  up: Piece | null
}
/** 첨부의 이름과 자리. 보고서는 여러 기록의 글을 모으므로 그림이 어느 기록의 것인지 적어 두어야 한다 */
export interface NoteFiles {
  names: ReadonlySet<string>
  /** 첨부 폴더에서 본 자리(<기록>/<파일>). 없는 파일이면 null */
  ref(dest: string): string | null
}
/** 넣을 그림: 모두, 표만(AI로 보낼 때), 넣지 않음 */
export type Figures = 'all' | 'table' | 'none'
export interface BodyOptions {
  /** 기록의 제목. 본문이 같은 제목으로 시작하면 뺀다 */
  title: string
  figures: Figures
  files?: NoteFiles
  /** 줄에 적은 #프로젝트를 뗀다 */
  strip?: (text: string) => string
}

/** 못 끝낸 할 일을 다른 날로 옮기고 남긴 줄. 한 일이 아니다 */
const MOVED = /(?: >\d{4}-\d{2}-\d{2})? → \[\[([^\]|]+)\]\]$/
const TASK = /^(?:(?:[-*+]|\d+[.)])\s+)+\[[ xX]\](?:\s|$)/
/** 앱이 AI가 넣은 기록 끝에 붙인 ‘이어진 기록: [[…]]’(order-fit.ts). 한 일이 아니다 */
const KIN = /^(?:이어진 기록|Related notes|関連するノート|相关笔记|Ghi chú liên quan)[:：] ?\[\[[^\]\n]+\]\](?: · \[\[[^\]\n]+\]\])*$/
/** 빠른 메모의 시각 */
const QUICK = /^⚡ ?\d{1,2}:\d{2}$/u
const WORD = /[\p{L}\p{N}]/u
/** 문단의 글이 글머리표나 제목으로 읽히는 모양 */
const BLOCKISH = /^(?:[-*+>]|#{1,6}|\d+[.)])(?:\s|$)/
const NONE: NoteFiles = { names: new Set(), ref: () => null }
const EXTENSIONS = {
  extensions: [frontmatter(['yaml']), gfm({ singleTilde: false }), math()],
  mdastExtensions: [frontmatterFromMarkdown(['yaml']), gfmFromMarkdown(), mathFromMarkdown()]
}

/** 기록 링크는 이름만 남긴다. 보고서를 받는 사람은 그 기록을 열 수 없다 */
const names = (s: string): string => s.replace(/\[\[([^\]|]+?)(?:\\?\|([^\]]+))?\]\]/g, (_, a: string, b?: string) => b ?? a)
const movedAway = (s: string): boolean => {
  const m = MOVED.exec(s)
  return !!m && (m[0].startsWith(' >') || !!titleDate(m[1]!))
}

export function noteBody(content: string, { title, figures, files = NONE, strip = (s) => s }: BodyOptions): Piece[] {
  // 첨부의 자리를 먼저 바꾼다. 줄 수는 그대로다
  const source = replaceDests(content.replace(/\r\n?/g, '\n'), files.names, (l) => {
    if (!isAttachmentRef(l)) return null
    const { dest } = readImage('', l.dest)
    const ref = files.ref(dest)
    return ref === null ? null : ref + l.dest.slice(dest.length)
  })
  const lines = source.split('\n')
  const out: Piece[] = []
  const add = (p: Omit<Piece, 'mark'> & { mark?: string }): Piece => { const made = { mark: '-', ...p }; out.push(made); return made }
  const at = (n: RootContent): number => n.position!.start.line - 1
  /** 원문의 줄. 목록 안에 있으면 그만큼 들여 쓴 것을 뺀다 */
  const raw = (from: RootContent, to: RootContent = from): string[] => {
    const lead = from.position!.start.column - 1
    return lines.slice(at(from), to.position!.end.line).map((l, i) => (i ? l.slice(Math.min(lead, l.length - l.trimStart().length)) : l.slice(lead)))
  }

  /** 문단의 한 줄 */
  const inline = (line: string): string => {
    let s = line.replace(/\s+>\d{4}-\d{2}-\d{2}$/, '').replace(/\\$/, '')
    for (const l of scanLinks(s, files.names).reverse()) {
      if (l.image ? figures !== 'all' : isFileRef(l.dest) || l.dest.startsWith('#')) s = s.slice(0, l.start) + (l.image ? '' : l.label) + s.slice(l.end)
    }
    s = strip(names(s).replace(/\[\^[^\]\s]+\]/g, '')).trim()
    return BLOCKISH.test(s) && !BLOCKISH.test(line) ? `\\${s}` : s
  }
  /** 문단을 글과 그림으로 나눈다. 그림만 있는 줄은 그림이고, 이어진 글은 줄이 여럿이어도 하나다 */
  const paragraph = (list: string[], line: number): { figure: boolean; text: string[]; line: number }[] => {
    const parts: { figure: boolean; text: string[]; line: number }[] = []
    list.forEach((l, i) => {
      const t = l.trim()
      if (!t || KIN.test(t) || movedAway(t)) return
      const links = scanLinks(t, files.names)
      const rest = links.reduceRight((s, x) => s.slice(0, x.start) + s.slice(x.end), t)
      const only = links.length > 0 && !WORD.test(rest)
      // 글 없이 파일만 붙인 줄
      if (only && links.every((x) => !x.image && isFileRef(x.dest))) return
      const figure = only && links.some((x) => x.image)
      const text = figure ? t : inline(t)
      if (figure ? figures !== 'all' : !WORD.test(text)) return
      const last = parts.at(-1)
      if (last && last.figure === figure && last.line + last.text.length === line + i) last.text.push(text)
      else parts.push({ figure, text: [text], line: line + i })
    })
    return parts
  }
  const paras = (list: string[], line: number, up: Piece | null, kind: 'item' | 'block' = 'item'): Piece | null => {
    let last: Piece | null = null
    for (const { figure, ...x } of paragraph(list, line)) last = add({ kind: figure ? 'block' : kind, [figure ? 'figure' : 'para']: true, ...x, up })
    return last
  }

  /** 할 일이나 정한 것 바로 밑에 빈 줄 없이 이어 적은 글. 그 줄은 다른 자리에 나와도 이 글은 나오지 않으니 여기에 둔다 */
  const after = (li: ListItem, up: Piece | null): void => {
    const first = li.children[0]
    if (first?.type !== 'paragraph') return
    const from = lines.slice(at(first), first.position!.end.line).findIndex((l, i) => i > 0 && !/^\s/.test(l))
    if (from > 0) paras(raw(first).slice(from), at(first) + from, up)
  }
  const items = (list: List, up: Piece | null): void => {
    list.children.forEach((li: ListItem, i) => {
      const own = lines[li.position!.start.line - 1]!.slice(li.position!.start.column - 1).trimEnd()
      const [first, ...rest] = li.children
      let me: Piece | null = null
      const mine = !TASK.test(own) && !movedAway(own)
      const texts = mine && first?.type === 'paragraph' ? paragraph(raw(first), at(first)) : []
      if (!mine) after(li, up)
      for (const x of texts) {
        if (x.figure) add({ kind: 'block', figure: true, text: x.text, line: x.line, up: me ?? up })
        else if (me) add({ kind: 'block', text: x.text, line: x.line, up: me })
        else me = add({ kind: 'item', text: x.text, line: x.line, up, mark: list.ordered ? `${(list.start ?? 1) + i}.` : '-' })
      }
      // 끝낸 할 일처럼 줄 자체는 빼도 그 아래에 적은 글은 남긴다
      blocks(first?.type === 'paragraph' ? rest : li.children, me ?? up, !!me)
    })
  }
  const quote = (n: Blockquote, up: Piece | null, kind: 'item' | 'block'): void => {
    const inner = raw(n).map((l) => l.replace(/^\s*>\s?/, ''))
    const head = inner[0]!.trim().normalize('NFC')
    if (ALERT.test(head) || BOX.test(head)) return
    if (QUICK.test(head)) return void paras(inner.slice(1), at(n) + 1, up, kind)
    if (WORD.test(inner.join(''))) add({ kind: 'block', text: inner.map((l) => `> ${names(l)}`.trimEnd()), line: at(n), up })
  }
  /** 여는 태그의 짝이 빈 줄 뒤에 있으면 거기까지가 한 덩어리다. 돌려주는 것은 함께 넣은 마지막 자리다 */
  const htmlEnd = (list: readonly RootContent[], i: number): number => {
    const tag = /^\s*<([a-z][\w-]*)/i.exec((list[i] as Html).value)?.[1]
    if (!tag) return i
    const [open, close] = [new RegExp(`<${tag}(?=[\\s>])`, 'gi'), new RegExp(`</${tag}\\s*>`, 'gi')]
    for (let to = i, depth = 0; to < list.length; to++) {
      const text = raw(list[to]!).join('\n')
      depth += (text.match(open)?.length ?? 0) - (text.match(close)?.length ?? 0)
      if (depth <= 0) return to
    }
    return i
  }
  const html = (text: string[], line: number, up: Piece | null, kind: 'item' | 'block'): void => {
    const all = text.join('\n')
    if (/^\s*<[!?]/.test(all)) return
    if (figures !== 'all') {
      if (!styled(all)) paras([plainInline(all.replace(/\s+/g, ' '))], line, up, kind)
      return
    }
    if (!WORD.test(all.replace(/<[^>]*>/g, '')) && !/<(?:img|svg|table|hr)\b/i.test(all)) return
    // 닫지 않은 것은 뒤의 글까지 삼킨다
    const until = /^\s*<(script|style|pre|textarea)\b/i.exec(all)?.[1]
    if (until && !new RegExp(`</${until}>`, 'i').test(all)) text = [...text, `</${until}>`]
    text = text.map((l) => l.replace(/(\ssrc\s*=\s*)(["'])(.*?)\2/gi, (m, name: string, q: string, dest: string) => {
      const ref = isFileRef(dest) ? files.ref(dest) : null
      return ref === null ? m : `${name}${q}${ref}${q}`
    }))
    add({ kind: 'block', figure: true, text, line, up })
  }
  /** 이어진 덩어리. inside면 항목에 딸린 것이라 문단에 글머리표를 새로 달지 않는다 */
  const blocks = (list: readonly RootContent[], up: Piece | null, inside = false): void => {
    const kind = inside ? 'block' : 'item'
    let before: Piece | null = null
    for (let i = 0; i < list.length; i++) {
      const n = list[i]!
      const line = at(n)
      let made: Piece | null = null
      switch (n.type) {
        case 'paragraph': made = paras(raw(n), line, up, kind); break
        // '다음을 확인했다:' 뒤의 목록은 그 문단에 딸린 것이다
        case 'list': items(n, before?.kind === 'item' && /[:：]$/.test(before.text.at(-1)!) ? before : up); break
        case 'blockquote': quote(n, up, kind); break
        case 'html': {
          const end = htmlEnd(list, i)
          html(raw(n, list[end]!), line, up, kind)
          i = end
          break
        }
        case 'table': if (figures !== 'none') add({ kind: 'block', figure: true, text: raw(n).map((l) => strip(names(l))), line, up }); break
        case 'code': {
          const text = raw(n)
          const fence = /^\s*(`{3,}|~{3,})/.exec(text[0]!)?.[1]
          if (!fence) paras(text, line, up, kind)
          else if (figures === 'all' && n.value.trim()) {
            const end = text.at(-1)!.trim()
            const closed = text.length > 1 && end.startsWith(fence) && !end.slice(fence.length).replaceAll(fence[0]!, '')
            add({ kind: 'block', figure: true, text: closed ? text : [...text, fence], line, up })
          }
          break
        }
        case 'math': {
          if (figures !== 'all' || !n.value.trim()) break
          const text = raw(n)
          const closed = text.length > 1 && text.at(-1)!.trim().startsWith('$$')
          add({ kind: 'block', figure: true, text: closed ? text : [...text, '$$'], line, up })
          break
        }
      }
      before = made
    }
  }

  const tree = fromMarkdown(source, EXTENSIONS)
  const heads: { level: number; piece: Piece | null }[] = []
  const above = (): Piece | null => heads.findLast((h) => h.piece)?.piece ?? null
  /** 정한 것과 이슈의 목록은 보고서의 그 자리에 나온다. 목록이 아닌 글은 거기에 나오지 않으니 여기에 둔다 */
  let apart: { level: number; /** 문단도 이슈로 모았다 */ prose: boolean } | null = null
  for (let i = 0; i < tree.children.length; i++) {
    const n = tree.children[i]!
    if (n.type === 'heading') {
      const text = raw(n)
      // 밑줄로 만든 제목은 이 앱에서 문단으로 보인다
      if (!/^\s*#/.test(text[0]!)) { if (!apart?.prose) paras(text.slice(0, -1), at(n), above()); continue }
      const own = plainInline(text[0]!.trim().replace(/\s+#+$/, ''))
      const key = own.normalize('NFC')
      while (heads.length && heads.at(-1)!.level >= n.depth) heads.pop()
      if (apart && n.depth <= apart.level) apart = null
      if (!apart && (ISSUE.test(key) || HEAD.test(key))) {
        const next = tree.children.findIndex((x, k) => k > i && x.type === 'heading' && x.depth <= n.depth)
        const inside = tree.children.slice(i + 1, next < 0 ? undefined : next)
        apart = { level: n.depth, prose: ISSUE.test(key) && !inside.some((x) => x.type === 'list') }
      }
      const name = strip(own).trim()
      heads.push({ level: n.depth, piece: !name || sameTitle(own, title) ? null : add({ kind: 'head', text: [name], line: at(n), up: above() }) })
      continue
    }
    if (apart && n.type === 'list') { for (const li of n.children) after(li, above()); continue }
    if (apart?.prose && n.type === 'paragraph') continue
    // 이어진 것을 함께 보아야 하므로 다음 제목까지 한 번에 넘긴다
    let end = i + 1
    while (end < tree.children.length && tree.children[end]!.type !== 'heading' && !(apart && ['list', 'paragraph'].includes(tree.children[end]!.type))) end++
    blocks(tree.children.slice(i, end), above())
    i = end - 1
  }
  return out
}

/** 결론을 적은 소제목. 다섯 언어를 모두 읽는다 */
const GIST = /요약|결론|핵심|\bsummary\b|\bconclusions?\b|\btl;?dr\b|\bkey (?:points|takeaways)\b|まとめ|結論|要約|要点|总结|结论|摘要|tóm tắt|kết luận/i
const [MOST, LONGEST] = [3, 200]
/** 긴 문단은 문장이 끝나는 곳에서 자른다. 문장을 새로 짓지 않는다 */
function shorten(p: Piece): Piece {
  if (p.text.join(' ').length <= LONGEST) return p
  const all = plainInline(p.text.join(' '))
  const ends = [...all.slice(0, LONGEST).matchAll(/[.!?。！？](?=\s|$)|[。！？]/g)]
  const end = ends.at(-1)
  p.text = [end && end.index > 40 ? all.slice(0, end.index + 1) : `${all.slice(0, LONGEST).trimEnd()}…`]
  return p
}
/** 기록 하나를 몇 줄로 줄인다. ‘결론’이나 ‘요약’에 적은 글을 쓰고, 그런 제목이 없으면 첫 문단이나 첫 항목 셋을 쓴다 */
export function gist(pieces: readonly Piece[]): Piece[] {
  const under = (p: Piece, head: Piece): boolean => { for (let u = p.up; u; u = u.up) if (u === head) return true; return false }
  const texts = pieces.filter((p) => p.kind === 'item')
  const heads = pieces.filter((p) => p.kind === 'head' && GIST.test(p.text[0]!.normalize('NFC')))
  const said = texts.filter((p) => heads.some((h) => under(p, h)))
  const pool = said.length ? said : texts
  const first = pool[0]
  if (!first) return []
  // 다른 항목에 딸린 것은 설명이다
  const top = pool.filter((p) => p.up?.kind !== 'item')
  const picked = said.length ? top : first.para ? [first] : top.filter((p) => p.up === first.up && !p.para)
  return (picked.length ? picked : [first]).slice(0, MOST).map(shorten)
}

/** 조각을 Markdown 줄로 적는다. 함께 넣지 않는 윗항목은 건너뛰고 그만큼 당겨 적는다 */
export function bodyLines(pieces: readonly Piece[]): string[] {
  const here = new Set(pieces)
  // 아래에 남은 글이 없는 소제목은 적지 않는다
  const used = new Set<Piece>()
  for (const p of pieces) if (p.kind !== 'head') for (let u = p.up; u; u = u.up) used.add(u)
  const pads = new Map<Piece, string>()
  const out: string[] = []
  const blank = (): void => { if (out.at(-1) !== '') out.push('') }
  for (const p of pieces) {
    if (p.kind === 'head' && !used.has(p)) continue
    let up = p.up
    while (up && !(here.has(up) && pads.has(up))) up = up.up
    const pad = up ? pads.get(up)! : ''
    if (p.kind === 'block') {
      blank()
      out.push(...p.text.map((l) => (l ? pad + l : '')), '')
      continue
    }
    const inner = pad + ' '.repeat(p.mark.length + 1)
    pads.set(p, inner)
    const text = p.kind === 'head' ? [`**${p.text[0]}**`] : p.text
    out.push(...text.map((l, i) => (i ? inner : `${pad}${p.mark} `) + l))
  }
  return out
}
