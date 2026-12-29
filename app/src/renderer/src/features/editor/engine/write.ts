/** 편집 노드 → Markdown. 처음과 같은 노드는 원문을, 달라진 노드만 새로 쓴 글을 내보낸다. */
import type { Mark, Node as PMNode } from '@tiptap/pm/model'
import { writeDest } from './attachments'
import { parseBlocks, splitRow, type Item } from './blocks'
import { Builder, CALLOUTS, type Body, type Source, type Sources } from './build'
import { canon, canonInline } from './canon'
import { redate } from './done'
import { parseInline, type InlineContext } from './inline'
import { dominantEol, isBlank, joinLines, splitLines } from './lines'

const SEPARATOR = '<!-- -->'
const isEmpty = (n: PMNode): boolean => n.type.name === 'paragraph' && n.content.size === 0
const isList = (n: PMNode): boolean => n.type.name === 'bulletList' || n.type.name === 'orderedList'
const kids = (n: PMNode): PMNode[] => Array.from({ length: n.childCount }, (_, i) => n.child(i))

interface Out {
  text: string
  /** 마지막 줄의 개행 */
  eol: string
  tail: string
  /** 블록별 시작 위치 */
  starts: number[]
}
interface Style {
  eol: string
  start: boolean
  inItem?: boolean
  /** 새로 넣는 첫 구분 줄 (콜아웃·토글) */
  first?: string
}

export class Writer {
  private cache = new WeakMap<PMNode, string>()
  constructor(
    private readonly ctx: InlineContext,
    private readonly sources: Sources,
    private readonly eol: string
  ) {}

  document(doc: PMNode, body: Body): string {
    const o = this.blocks(kids(doc), body, { eol: this.eol, start: true })
    return o.text + o.eol + o.tail
  }
  loose(nodes: readonly PMNode[]): string {
    return this.blocks(nodes, null, { eol: '\n', start: true }).text
  }
  /** 최상위 블록마다 저장한 글의 몇째 글자에서 시작하는지 */
  layout(doc: PMNode, body: Body): { text: string; starts: readonly number[] } {
    return this.blocks(kids(doc), body, { eol: this.eol, start: true })
  }
  lineOf(doc: PMNode, body: Body, index: number): number {
    const o = this.layout(doc, body)
    return splitLines(o.text.slice(0, o.starts[index] ?? 0)).length
  }

  private src(n: PMNode): Source | undefined {
    const id = n.attrs['sid'] as number
    const s = id ? this.sources.get(id) : undefined
    return s && s.node?.type === n.type ? s : undefined
  }
  /** 원문을 그대로 쓸 수 있으면 원문 정보를 돌려준다. 실행 취소로 되돌아온 노드도 포함한다 */
  private intact(n: PMNode): Source | undefined {
    const s = this.src(n)
    if (!s) return undefined
    if (s.node === n) return s
    if (!s.node!.eq(n)) return undefined
    // 다음 저장에서 다시 비교하지 않도록 기억한다
    s.node = n
    return s
  }

  private blocks(all: readonly PMNode[], body: Body | null, o: Style): Out {
    const list = [...all]
    // 편집기가 끝에 붙인 빈 문단은 내용이 아니다
    while (list.length && isEmpty(list.at(-1)!) && !this.intact(list.at(-1)!)) list.pop()
    const starts = new Array<number>(all.length).fill(0)
    const ids = body?.ids ?? []
    if (!list.length) return { text: '', eol: '', tail: ids.length ? '' : (body?.tail ?? ''), starts }

    // 원래 순서에서의 자리. 종류가 바뀌어 sid를 잃은 블록은 앞뒤 블록 사이의 빠진 자리로 본다
    const origin = ids.filter((id) => !isEmpty(this.sources.get(id)!.node!))
    const place = new Map(origin.map((id, i) => [id, i]))
    const solid = list.map((n, i) => ({ n, i })).filter((x) => !isEmpty(x.n))
    const slots = solid.map(({ n }) => {
      const id = n.attrs['sid'] as number
      const p = place.get(id)
      place.delete(id)
      return p ?? -1
    })
    for (let i = 0; i < slots.length; i++) {
      if (slots[i]! >= 0) continue
      const prev = i ? slots[i - 1]! : -1
      let q = i
      while (q < slots.length && slots[q]! < 0) q++
      const limit = q < slots.length ? slots[q]! : origin.length
      if ((i === 0 || prev >= 0) && prev + 1 < limit) slots[i] = prev + 1
    }

    let out = ''
    let tail = body?.tail ?? ''
    let k = 0
    let prevText = ''
    let prevSlot = -1
    let prevNode: PMNode | null = null
    let eol = ''
    const empties = (to: number): string => {
      let t = ''
      for (; k < to; k++) {
        starts[k] = out.length + t.length
        const s = this.intact(list[k]!)
        t += s ? s.raw + (s.eol || o.eol) : o.eol
      }
      return t
    }
    solid.forEach(({ n, i }, j) => {
      const slot = slots[j]!
      const own = this.src(n)
      const last = i === list.length - 1
      const text = this.render(n, { ...o, last })
      const orig = slot >= 0 ? this.sources.get(origin[slot]!) : undefined
      const adjacent = slot >= 0 && slot === prevSlot + 1
      const blanks = empties(i)
      let lead: string
      if (!prevNode) {
        lead = adjacent && !blanks ? (orig?.lead ?? '') : (o.first ?? '')
        if (o.start) lead = ''
        out += blanks + lead
      } else {
        if (adjacent) lead = orig!.lead
        else if (own) lead = own.lead
        else if (prevSlot === origin.length - 1 && prevSlot >= 0 && tail) {
          lead = tail
          tail = ''
        } else lead = o.inItem && isList(n) ? '' : o.eol
        if (blanks && !lead) lead = o.eol
        const untouched = adjacent && this.intact(n) && this.intact(prevNode)
        const gap = blanks + lead
        if (!untouched) {
          if (!gap && !splits(prevText, '', text)) lead = o.eol
          else if (gap && risky(prevNode, n, text) && !splits(prevText, gap, text)) lead += SEPARATOR + o.eol + o.eol
          if (!blanks && lead === o.eol && risky(prevNode, n, text) && !splits(prevText, lead, text)) lead += SEPARATOR + o.eol + o.eol
        }
        const end = eol || o.eol
        // CR 뒤에 LF로 된 빈 줄이 오면 CRLF 하나로 읽힌다
        out += end + (end === '\r' ? (blanks + lead).replace(/^\n/, '\r') : blanks + lead)
      }
      starts[i] = out.length
      out += text
      k = i + 1
      prevText = text
      prevSlot = slot
      prevNode = n
      eol = own ? own.eol : slot >= 0 && orig ? orig.eol : ids.length ? (this.sources.get(ids.at(-1)!)!.eol && o.eol) : ''
    })
    if (k < list.length) {
      if (prevNode) out += eol || o.eol
      out += empties(list.length)
      eol = ''
    }
    return { text: out, eol, tail, starts }
  }

  private render(n: PMNode, o: Style & { last?: boolean }): string {
    const s = this.intact(n)
    // 닫히지 않은 코드 블록 뒤에 글을 넣으면 코드에 빨려 들어가므로 이때만 닫는다
    const unclosed = s?.block?.k === 'code' && !s.block.closed && !o.last
    if (s && !unclosed) return s.raw
    const hit = unclosed ? undefined : this.cache.get(n)
    if (hit !== undefined) return hit
    const src = this.src(n)
    const eol = src ? (/[\r\n]/.test(src.raw) ? dominantEol(src.raw) : src.eol || o.eol) : o.eol
    const text = this.write(n, src, { ...o, eol })
    if (!unclosed) this.cache.set(n, text)
    return text
  }

  private write(n: PMNode, src: Source | undefined, o: Style & { last?: boolean }): string {
    const b = src?.block
    switch (n.type.name) {
      case 'paragraph': return this.paragraph(n, o, src)
      case 'heading': {
        const level = n.attrs['level'] as number
        if (b?.k === 'heading' && b.setext && b.level === level && n.content.size) return this.inline(n, o, (t) => t + b.post)
        const pre = b?.k === 'heading' && !b.setext && b.level === level ? b.pre : `${'#'.repeat(level)} `
        const post = b?.k === 'heading' && !b.setext ? b.post : ''
        return this.inline(n, { ...o, oneline: true }, (t) => (pre.endsWith(' ') || !t || pre.endsWith('\t') ? pre : `${pre} `) + t + post)
      }
      case 'horizontalRule': return '---'
      case 'codeBlock': return this.code(n, src, o.eol)
      case 'mathBlock': {
        const tex = n.attrs['tex'] as string
        return n.attrs['oneline'] && !tex.includes('\n') ? `$$${tex}$$` : `$$${o.eol}${tex ? tex.split('\n').join(o.eol) + o.eol : ''}$$`
      }
      case 'rawBlock': return n.textContent.split('\n').join(o.eol)
      case 'footnoteDef': {
        const head = b?.k === 'footnote' && b.label === n.attrs['label'] ? b.head : `[^${n.attrs['label']}]: `
        return this.inline(n, o, (t) => head + indentRest(t, 4))
      }
      case 'blockquote':
      case 'callout': return this.quote(n, src, o.eol)
      case 'details': return this.details(n, src, o.eol)
      case 'bulletList':
      case 'orderedList': return this.list(n, src, o.eol)
      case 'table': return this.table(n, src, o.eol)
      default: return n.textContent
    }
  }

  // ── 글 ──
  private paragraph(n: PMNode, o: Style, src?: Source): string {
    // 할 일을 끝내거나 되돌렸을 뿐이면 원문에 끝낸 날만 넣고 뺀다
    const kept = o.inItem && src?.node ? redate(src.raw, src.node, n) : null
    return this.inline(n, o, (t) => t, kept)
  }
  /** 이스케이프 없이 쓴 글이 같은 노드로 다시 읽히면 그대로 쓰고, 아니면 필요한 줄만 이스케이프한다 */
  private inline(n: PMNode, o: Style & { oneline?: boolean }, wrap: (t: string) => string, first: string | null = null): string {
    const want = canon(n)
    const same = (t: string): boolean => {
      const out = wrap(t)
      if (o.inItem && /^\[[ xX]\](?:[ \t]|$)/.test(out)) return false
      const lines = splitLines(out)
      const parsed = parseBlocks(lines)
      if (n.type.name === 'paragraph' && !t) return true
      if (parsed.length !== 1 || parsed[0]!.e !== lines.length) return false
      const { nodes } = new Builder(this.ctx, null).body(lines, { start: true })
      return nodes.length === 1 && canon(nodes[0]!) === want
    }
    return wrap(first !== null && same(first) ? first : this.pick(kids(n), o.oneline ? '<br>' : o.eol, same))
  }
  private pick(nodes: readonly PMNode[], br: string, same: (t: string) => boolean): string {
    const plain = writeInline(nodes, br, () => 0)
    if (same(plain)) return plain
    const strict = writeInline(nodes, br, () => 1)
    // 줄이 여러 개면 문제가 있는 줄만 이스케이프한다
    const lines = 1 + nodes.filter((x) => x.type.name === 'hardBreak').length
    if (lines > 1 && lines < 200) {
      const level = new Array<number>(lines).fill(1)
      for (let i = 0; i < lines; i++) {
        level[i] = 0
        if (!same(writeInline(nodes, br, (l) => level[l]!))) level[i] = 1
      }
      const mixed = writeInline(nodes, br, (l) => level[l]!)
      if (same(mixed)) return mixed
    }
    if (same(strict)) return strict
    const under = writeInline(nodes, br, () => 1, '_')
    if (same(under)) return under
    const guarded = writeInline(nodes, br, () => 1, undefined, true)
    return same(guarded) || !nodes.some((x) => x.marks.length) ? guarded : same(plainText(nodes, br)) ? plainText(nodes, br) : guarded
  }

  private code(n: PMNode, src: Source | undefined, eol: string): string {
    const b = src?.block?.k === 'code' ? src.block : null
    const info = n.attrs['info'] as string
    const text = n.textContent
    const lines = text.split('\n')
    if (b && b.fence === null && !info && text.trim() && !isBlank(lines[0]!) && !isBlank(lines.at(-1)!)) return lines.map((l) => (l ? '    ' + l : l)).join(eol)
    let fence = b?.fence ?? '```'
    if (info.includes('`') && fence[0] === '`') fence = '~~~'
    const ch = fence[0]!
    const longest = Math.max(0, ...lines.map((l) => (/^ {0,3}(`+|~+)[ \t]*$/.exec(l)?.[1]?.startsWith(ch) ? l.trim().length : 0)))
    if (longest >= fence.length) fence = ch.repeat(longest + 1)
    const indent = b?.indent ?? ''
    return [indent + fence + info, ...(text ? lines.map((l) => (l ? indent + l : l)) : []), indent + fence].join(eol)
  }

  // ── 그릇 ──
  private quote(n: PMNode, src: Source | undefined, eol: string): string {
    const b = src?.block?.k === 'quote' ? src.block : null
    const callout = n.type.name === 'callout'
    const { kind, syntax, title, fold } = n.attrs as { kind: string; syntax: string; title: string; fold: string }
    const emoji = callout && syntax === 'emoji' && !title && !fold && CALLOUTS[kind]
    const inner = this.blocks(kids(n), src?.body ?? null, { eol, start: !callout, first: emoji ? eol : '' }).text
    let head = ''
    if (callout) {
      const a = src?.node?.attrs
      const keep = src?.header !== undefined && a?.['kind'] === kind && a['title'] === title && a['fold'] === fold && a['syntax'] === syntax
      head = keep ? src!.header! : emoji ? `${emoji.emoji} **${kind}**` : `[!${kind}]${fold}${title ? ` ${title}` : ''}`
      if (inner) head += eol
    }
    const blank = b?.blank ?? (emoji ? '> ' : '>')
    const prefix = b?.prefix ?? '> '
    const lines = splitLines(head + inner)
    if (!lines.length) return '>'
    if (/[\r\n]$/.test(head + inner)) lines.push({ t: '', e: '' })
    return lines.map((l) => (isBlank(l.t) ? blank : prefix + l.t) + l.e).join('')
  }
  private details(n: PMNode, src: Source | undefined, eol: string): string {
    const b = src?.block?.k === 'details' ? src.block : null
    const sum = n.child(0)
    const old = src?.node?.child(0)
    const summary = b && old?.eq(sum) ? b.summaryLine : `<summary>${this.pick(kids(sum), '<br>', (t) => canonInline(parseInline(t, this.ctx)) === canonInline(kids(sum)))}</summary>`
    const tag = b && src?.node?.attrs['open'] === n.attrs['open'] ? b.tag : n.attrs['open'] ? '<details open>' : '<details>'
    const o = this.blocks(kids(n.child(1)), src?.body ?? null, { eol, start: false, first: eol })
    const end = o.text ? o.text + (o.eol || eol) + (src?.body?.ids.length ? o.tail : eol) : eol
    return tag + eol + summary + eol + end + (b?.close ?? '</details>')
  }

  private list(n: PMNode, src: Source | undefined, eol: string): string {
    const items = kids(n)
    const ordered = n.type.name === 'orderedList'
    const type = n.attrs['marker'] as string
    const metas = items.map((it) => {
      const m = this.src(it)?.item
      return m && (ordered ? m.marker.endsWith(type) && m.marker.length > 1 : m.marker === type) ? m : null
    })
    const numbers = numbering(ordered ? src : undefined, metas, n.attrs['start'] as number | undefined)
    const first = metas.find((m) => m !== null)
    const loose = (src?.body?.ids ?? []).slice(1)
    const spaced = loose.filter((id) => this.sources.get(id)!.lead).length * 2 > loose.length
    const order = new Map((src?.body?.ids ?? []).map((id, i) => [id, i]))
    let out = ''
    let prev = -1
    items.forEach((it, i) => {
      const s = this.src(it)
      const own = metas[i]
      const marker = ordered ? `${numbers[i]}${type}` : type
      const meta = own ?? metas.slice(0, i).findLast((m) => m) ?? first ?? null
      const at = order.get(it.attrs['sid'] as number) ?? -1
      if (i) {
        const lead = at >= 0 && at === prev + 1 ? s!.lead : at < 0 && spaced ? eol : at >= 0 && s!.lead ? s!.lead : ''
        out += lead
      }
      const kept = own && this.intact(it)
      if (kept && own.marker === marker) out += kept.raw
      else if (kept && own.marker.length === marker.length) out += own.indent + marker + kept.raw.slice(own.indent.length + marker.length)
      else out += this.item(it, s, own ?? null, { indent: meta?.indent ?? '', marker, pad: (meta?.pad ?? ' ').replace(/^$/, ' ') }, eol)
      if (i < items.length - 1) out += s?.eol || eol
      prev = at
    })
    return out
  }
  private item(it: PMNode, src: Source | undefined, own: Item | null, m: { indent: string; marker: string; pad: string }, eol: string): string {
    const checked = it.attrs['checked'] as string | null
    const pad = m.pad.length > 4 || m.pad.includes('\t') ? ' ' : m.pad
    // 빈 항목의 표식 뒤 공백은 원문대로 둔다
    const head = m.indent + m.marker + pad
    const children = kids(it)
    while (children.length > 2 && isEmpty(children[0]!) && isEmpty(children[1]!)) children.shift()
    const inner = this.blocks(children, src?.body ?? null, { eol, start: true, inItem: true }).text
    const box = checked === null ? '' : `[${checked}]${own?.box !== undefined && own.box !== null && own.boxPad ? own.boxPad : ' '}`
    return head + box + indentRest(inner, head.length)
  }

  private table(n: PMNode, src: Source | undefined, eol: string): string {
    const rows = kids(n)
    const cols = rows[0]!.childCount
    const aligns = kids(rows[0]!).map((c) => c.attrs['align'] as string | null)
    const was = src?.node
    const sameCols = was && was.child(0).childCount === cols && kids(was.child(0)).every((c, i) => c.attrs['align'] === aligns[i])
    const had0 = src?.block?.k === 'table' ? src.block.rows[0]!.cells.length : cols
    let width = sameCols ? had0 : cols
    const out = rows.map((r, i) => {
      const s = this.src(r)
      const kept = sameCols ? this.intact(r) : undefined
      if (kept) return { t: kept.raw, e: kept.eol || eol }
      const cells = kids(r).map((c) => {
        const cs = this.src(c)
        if (cs && this.intact(c)) return cs.raw
        const p = c.child(0)
        const text = this.pick(kids(p), '<br>', (t) => canonInline(parseInline(t, { ...this.ctx, cell: true })) === canonInline(kids(p))).replace(/\|/g, '\\|')
        const tightCell = cs && cs.raw === cs.raw.trim() && cs.raw !== ''
        return tightCell ? text : text ? ` ${text} ` : '  '
      })
      // 머리글보다 짧은 줄에 채워 넣은 빈 칸은 저장하지 않는다
      const had = s?.body?.ids.filter(Boolean).length ?? cols
      while (sameCols && cells.length > had && isBlank(cells.at(-1)!)) cells.pop()
      if (!i) width = cells.length
      const outer = s ? s.lead.includes('|') : !src || splitRow(splitLines(src.raw)[0]!.t).head.includes('|')
      const lead = s ? s.lead : outer ? '|' : ''
      const tail = s ? s.delim || (outer || isBlank(cells.at(-1)!) ? '|' : '') : outer ? '|' : ''
      return { t: (lead || '') + cells.join('|') + tail, e: s?.eol || eol }
    })
    const delim = sameCols && src?.delim && width === had0 ? src.delim : `|${aligns.slice(0, width).map((a) => (a === 'center' ? ':---:' : a === 'right' ? '---:' : a === 'left' ? ':---' : '---')).join('|')}|${eol}`
    out[0]!.e ||= eol
    const text = out[0]!.t + out[0]!.e + (/[\r\n]$/.test(delim) || rows.length === 1 ? delim : delim + eol) + joinLines(out.slice(1))
    return text.replace(/(?:\r\n|\n|\r)$/, '')
  }
}

/** 항목 번호. 원래 차례대로였으면 이어 매기고, 모두 같은 번호였거나 불규칙하면 원문 번호를 지킨다 */
function numbering(src: Source | undefined, metas: (Item | null)[], start = 1): number[] {
  const orig = src?.block?.k === 'list' ? src.block.items.map((i) => parseInt(i.marker, 10)) : []
  if (orig.length < 2 || orig.every((x, i) => x === orig[0]! + i)) return metas.map((_, i) => start + i)
  const same = orig.every((x) => x === orig[0])
  const out: number[] = []
  metas.forEach((m, i) => out.push(m ? parseInt(m.marker, 10) : same ? orig[0]! : (out[i - 1] ?? start - 1) + 1))
  return out
}
function indentRest(t: string, cols: number): string {
  return splitLines(t)
    .map((l, i) => (i === 0 || isBlank(l.t) ? l.t : ' '.repeat(cols) + l.t) + l.e)
    .join('')
}
/** a와 b를 이어 붙여도 b가 새 블록으로 시작하는가 */
function splits(a: string, gap: string, b: string): boolean {
  const la = splitLines(a)
  const lines = splitLines(`${a}\n${gap}${b}`)
  const at = la.length + splitLines(gap).length
  return parseBlocks(lines).some((x) => x.s === at)
}
/** 빈 줄이 있어도 하나로 합쳐질 수 있는 조합 */
function risky(a: PMNode, b: PMNode, text: string): boolean {
  return (isList(a) && isList(b)) || ((isList(a) || a.type.name === 'codeBlock' || a.type.name === 'footnoteDef') && /^(?: {2,}|\t)/.test(text))
}

// ── 인라인 ──
interface Piece {
  text?: string
  node?: PMNode
  marks: Mark[]
  line: number
}
const TIGHT = new Set(['bold', 'italic', 'strike', 'highlight', 'ins', 'sub', 'sup'])
const RANK = ['link', 'html', 'bold', 'italic', 'strike', 'highlight', 'ins', 'sub', 'sup']
const FIXED: Record<string, string> = { strike: '~~', highlight: '==', ins: '++', sub: '~', sup: '^' }

/** 나란한 인라인 코드는 백틱 한 쌍으로 묶는다 */
function joinCode(nodes: readonly PMNode[]): PMNode[] {
  const out: PMNode[] = []
  const bare = (n: PMNode): readonly Mark[] => n.marks.filter((m) => m.type.name !== 'src')
  for (const n of nodes) {
    const last = out.at(-1)
    const code = (x: PMNode | undefined): boolean => !!x?.isText && x.marks.some((m) => m.type.name === 'code')
    if (last && code(last) && code(n) && bare(last).every((m) => m.isInSet(n.marks)) && bare(n).length === bare(last).length) out[out.length - 1] = n.type.schema.text(last.text! + n.text!, bare(last))
    else out.push(n)
  }
  return out
}
/** guard: **(글)**1 처럼 문장부호 때문에 서식이 끊기는 자리의 바깥 글자를 문자 참조로 적는다 */
function writeInline(nodes: readonly PMNode[], br: string, level: (line: number) => number, italic?: string, guard = false): string {
  const pieces: Piece[] = []
  let line = 0
  for (const n of joinCode(nodes)) {
    const marks = n.marks.filter((m) => m.type.name !== 'src' && m.type.name !== 'code')
    if (!n.isText) {
      pieces.push({ node: n, marks, line })
      if (n.type.name === 'hardBreak') line++
      continue
    }
    if (n.marks.some((m) => m.type.name === 'src' || m.type.name === 'code')) pieces.push({ node: n, marks, line })
    // 서식 표시는 공백에 붙을 수 없으므로 양끝 공백을 떼어 놓는다
    else for (const t of n.text!.split(/^(\s+)|(\s+)$/)) if (t) pieces.push({ text: t, marks, line })
  }
  const space = (p: Piece): boolean => (p.text !== undefined && !p.text.trim()) || p.node?.type.name === 'hardBreak'
  pieces.forEach((p, i) => {
    if (!space(p)) return
    const a = pieces.slice(0, i).findLast((x) => !space(x))
    const b = pieces.slice(i + 1).find((x) => !space(x))
    p.marks = p.marks.filter((m) => !TIGHT.has(m.type.name) || (a && b && m.isInSet(a.marks) && m.isInSet(b.marks)))
  })

  let out = ''
  let open: Mark[] = []
  const until = (m: Mark, i: number): number => {
    let e = i
    while (e < pieces.length && m.isInSet(pieces[e]!.marks)) e++
    return e
  }
  const sign = (m: Mark, end: boolean): string => {
    const name = m.type.name
    if (name === 'html') return m.attrs[end ? 'close' : 'open'] as string
    if (name === 'bold') return m.attrs['d'] as string
    if (name === 'italic') return italic ?? (m.attrs['d'] as string)
    return FIXED[name] ?? ''
  }
  const close = (to: number): void => {
    while (open.length > to) {
      const m = open.pop()!
      out += m.type.name === 'link' ? linkEnd(m) : sign(m, true)
    }
  }
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!
    const bad = open.findIndex((m) => !m.isInSet(p.marks))
    if (bad >= 0) close(bad)
    let done = false
    const add = p.marks.filter((m) => !m.isInSet(open)).sort((a, b) => until(b, i) - until(a, i) || RANK.indexOf(a.type.name) - RANK.indexOf(b.type.name))
    for (const m of add) {
      if (m.type.name === 'link') {
        const bare = bareLink(m, pieces, i, until(m, i))
        if (bare !== null) {
          out += bare
          i = until(m, i) - 1
          done = true
          break
        }
        out += '['
      } else out += sign(m, false)
      open.push(m)
    }
    if (done) continue
    if (p.node) out += writeNode(p.node, br)
    else if (level(p.line)) {
      const inLink = open.some((m) => m.type.name === 'link')
      const [t, a, b] = guard ? edges(pieces, i) : [p.text!, '', '']
      out += a + (t && escapeText(t, out + a, b || peek(pieces, i + 1, open.length > 0), inLink)) + b
    }
    else out += p.text!
  }
  close(0)
  return out
}
/** 글자와 주소가 같은 맨 주소 링크 */
function bareLink(m: Mark, pieces: Piece[], from: number, to: number): string | null {
  const { form, href } = m.attrs as { form: string; href: string }
  if (form !== 'bare' && form !== 'angle') return null
  const own = pieces.slice(from, to)
  if (own.some((p) => p.text === undefined || p.marks.length > pieces[from]!.marks.length)) return null
  const t = own.map((p) => p.text).join('')
  if (t !== href && `http://${t}` !== href && `mailto:${t}` !== href) return null
  return form === 'angle' ? `<${t}>` : t
}
function linkEnd(m: Mark): string {
  const { tail, href } = m.attrs as { tail: string | null; href: string }
  return tail ?? `](${writeDest(href)})`
}
function peek(pieces: Piece[], i: number, marked: boolean): string {
  const p = pieces[i]
  if (!p) return marked ? '*' : '\n'
  // 사이에 서식 표시가 들어가면 공백으로 보지 않는다
  if (p.marks.length !== pieces[i - 1]!.marks.length || p.marks.some((m) => !m.isInSet(pieces[i - 1]!.marks))) return '*'
  return p.text?.[0] ?? (p.node?.type.name === 'hardBreak' ? '\n' : 'x')
}
const WORD = /[\p{L}\p{N}]/u
/** 서식 경계에 닿은 글자 가운데 문자 참조로 적을 앞뒤 글자를 떼어 낸다 */
function edges(pieces: Piece[], i: number): [string, string, string] {
  const p = pieces[i]!
  const tight = (x: Piece): string => x.marks.filter((m) => TIGHT.has(m.type.name)).map((m) => m.type.name).join()
  const cut = (x: Piece | undefined, inner: string | undefined, outer: string | undefined): boolean => !!x && tight(x) !== tight(p) && !WORD.test(inner ?? '(') && WORD.test(outer ?? '')
  const ref = (c: string): string => `&#${c.codePointAt(0)};`
  const chars = [...p.text!]
  const prev = pieces[i - 1]
  const next = pieces[i + 1]
  const a = cut(prev, prev?.text?.at(-1), chars[0]) ? ref(chars.shift()!) : ''
  const b = chars.length && cut(next, next?.text?.[0], chars.at(-1)) ? ref(chars.pop()!) : ''
  return [chars.join(''), a, b]
}
/** 어떤 표기로도 서식을 나타낼 수 없으면 글자를 지키고 서식을 버린다 */
const plainText = (nodes: readonly PMNode[], br: string): string => writeInline(nodes.map((n) => n.mark(n.marks.filter((m) => !TIGHT.has(m.type.name)))), br, () => 1)
export function writeNode(n: PMNode, br: string): string {
  const a = n.attrs
  switch (n.type.name) {
    case 'text': {
      const t = n.text!
      const src = n.marks.find((m) => m.type.name === 'src')
      if (src?.attrs['text'] === t) return src!.attrs['raw'] as string
      if (!n.marks.some((m) => m.type.name === 'code')) return escapeText(t, '', '', false)
      const ticks = '`'.repeat(1 + Math.max(0, ...[...t.matchAll(/`+/g)].map((m) => m[0].length)))
      const pad = /^`|`$/.test(t) || /^ .*[^ ].* $/.test(t) ? ' ' : ''
      return ticks + pad + t + pad + ticks
    }
    case 'hardBreak': {
      const raw = a['raw'] as string | null
      return raw && (br !== '<br>' || /^</.test(raw)) ? raw : br
    }
    case 'wikiLink': return `[[${a['title']}]]`
    case 'blockRef': return `((${a['id']}))`
    case 'footnoteRef': return `[^${a['label']}]`
    case 'rawInline': return a['raw'] as string
    case 'math': return (a['raw'] as string | null) ?? (a['display'] ? `$$${a['tex']}$$` : `$${a['tex']}$`)
    case 'fileLink': return (a['raw'] as string | null) ?? `[${a['label']}](${writeDest(a['dest'] as string)})`
    case 'image': {
      if (a['raw']) return a['raw'] as string
      const width = a['width'] ? `#snotion-width=${a['width']}` : ''
      return `![${a['alt']}${a['invert'] ? '|invert' : ''}${a['align'] ? `|${a['align']}` : ''}](${writeDest((a['dest'] as string) + width)}${a['title'] ? ` ${a['title']}` : ''})`
    }
    default: return n.textContent
  }
}

/** 다시 읽을 때 문법으로 오해될 글자를 이스케이프한다 */
function escapeText(t: string, before: string, after: string, inLink: boolean): string {
  let out = ''
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!
    const prev = i ? t[i - 1]! : (before.at(-1) ?? '\n')
    const next = i + 1 < t.length ? t[i + 1]! : after || '\n'
    const rest = t.slice(i)
    const bol = i === 0 && /(?:^|[\r\n])(?:[ \t]|&nbsp;)*$/.test(before)
    if (bol && !/[ \t;]$/.test(before) && /^[ \t]/.test(t)) {
      // 줄 앞 공백 네 칸은 코드 블록이 된다
      const ws = /^[ \t]+/.exec(t)![0]
      out += ws.length > 3 || ws.includes('\t') ? `&nbsp;${ws.slice(1)}` : ws
      return out + escapeText(t.slice(ws.length), ws, after, inLink)
    }
    if (bol) {
      const num = /^(\d{1,9})([.)])(?=\s|$)/.exec(rest)
      if (num) {
        out += `${num[1]}\\${num[2]}`
        i += num[0].length - 1
        continue
      }
      if (/^(?:#{1,6}(?:\s|$)|>|[-+*](?:\s|$|[- ])|=+\s*$|:|\^\^\^)/.test(rest) || c === '|') {
        out += `\\${c}`
        continue
      }
    }
    const special =
      c === '\\' ? /[!-/:-@[-`{-~\r\n]/.test(next)
      : c === '*' ? !(/\s/.test(prev) && /\s/.test(next))
      : c === '_' ? !(/\s/.test(prev) && /\s/.test(next)) && !(/[\p{L}\p{N}]/u.test(prev) && /[\p{L}\p{N}]/u.test(next))
      : c === '`' || c === '[' ? true
      : c === ']' ? inLink
      : c === '<' ? /[A-Za-z/!?]/.test(next)
      : c === '&' ? /^&(?:#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);/.test(rest)
      : c === '~' || c === '^' || c === '$' ? true
      : c === '=' || c === '+' ? next === c || prev === c || next === '*'
      : c === '(' ? next === '('
      : c === ':' ? /^:\/\//.test(rest) && /https?$/i.test(before + t.slice(0, i))
      : c === '.' ? /(?:^|[^A-Za-z0-9_])www$/i.test(before + t.slice(0, i))
      : false
    out += special ? `\\${c}` : c
  }
  return out
}
