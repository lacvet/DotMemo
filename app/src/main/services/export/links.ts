/** 본문에서 링크·이미지·위키링크의 위치를 찾는다. 코드 안은 건너뛴다. 원문은 바꾸지 않는다. */
import { isFileLink } from '../../../shared/file-link'

export interface LinkSpan {
  /** 링크 전체 */
  start: number
  end: number
  image: boolean
  label: string
  /** 꺾쇠와 제목을 뺀 목적지 */
  dest: string
  /** 목적지 원문의 위치(꺾쇠 포함) */
  destStart: number
  destEnd: number
  /** 표준 문법으로는 링크가 아니다 (공백·백슬래시가 든 경로) */
  loose: boolean
}
const SIZE_FRAGMENT = /#snotion-width=(\d+)$/i
const SIZE_LEGACY = /\s+=(\d+)x(\d*)$/
const WIN = /^(?:[A-Za-z]:[\\/]|\\\\)/

/** 코드 블록과 인라인 코드가 아닌 구간을 줄 단위로 돌려준다 */
export function* codeFree(md: string): Generator<{ line: string; at: number; skip: (i: number) => boolean }> {
  let fence = ''
  let at = 0
  for (const raw of md.split(/(?<=\r\n|\n|\r(?!\n))/)) {
    const line = raw.replace(/[\r\n]+$/, '')
    const body = line.replace(/^(?:[ \t]|>|[-*+][ \t]|\d+[.)][ \t])*/, '')
    const f = /^(`{3,}|~{3,})(.*)$/.exec(body)
    if (fence) {
      if (f && f[1]![0] === fence[0] && f[1]!.length >= fence.length && !f[2]!.trim()) fence = ''
    } else if (f && !(f[1]![0] === '`' && f[2]!.includes('`'))) fence = f[1]!
    else {
      const spans = [...line.matchAll(/(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/g)].map((m) => [m.index, m.index + m[0].length] as const)
      yield { line, at, skip: (i) => spans.some(([a, b]) => i >= a && i < b) }
    }
    at += raw.length
  }
}

const baseName = (d: string): string => d.replace(SIZE_FRAGMENT, '').replace(SIZE_LEGACY, '').split(/[\\/]/).pop()!
function balanced(s: string): boolean {
  let d = 0
  for (const c of s) {
    if (c === '(') d++
    else if (c === ')' && --d < 0) return false
  }
  return d === 0
}

export function scanLinks(md: string, known: ReadonlySet<string> = new Set()): LinkSpan[] {
  const out: LinkSpan[] = []
  for (const { line, at, skip } of codeFree(md)) {
    for (let i = line.indexOf(']('); i >= 0; i = line.indexOf('](', i + 1)) {
      if (skip(i) || line[i - 1] === '\\') continue
      let depth = 1
      let open = i - 1
      for (; open >= 0; open--) {
        if (line[open - 1] === '\\') continue
        if (line[open] === ']') depth++
        else if (line[open] === '[' && --depth === 0) break
      }
      if (open < 0) continue
      const rest = line.slice(i + 2)
      const d = readDest(rest, known)
      if (!d) continue
      const image = line[open - 1] === '!' && line[open - 2] !== '\\'
      out.push({ start: at + (image ? open - 1 : open), end: at + i + 2 + d.close + 1, image, label: line.slice(open + 1, i), dest: d.dest, destStart: at + i + 2 + d.from, destEnd: at + i + 2 + d.to, loose: d.loose })
    }
  }
  return out
}

/** `(` 다음부터 읽어 목적지와 닫는 괄호 위치를 찾는다 */
function readDest(rest: string, known: ReadonlySet<string>): { dest: string; from: number; to: number; close: number; loose: boolean } | null {
  const lead = rest.length - rest.trimStart().length
  if (rest[lead] === '<') {
    const m = /^<([^<>]*)>(\s+(?:"[^"]*"|'[^']*'))?\s*\)/.exec(rest.slice(lead))
    return m ? { dest: m[1]!, from: lead, to: lead + m[1]!.length + 2, close: lead + m[0].length - 1, loose: false } : null
  }
  const cands: string[] = []
  for (let i = rest.indexOf(')'); i >= 0; i = rest.indexOf(')', i + 1)) cands.push(rest.slice(0, i))
  if (WIN.test(rest)) {
    // 파일명에 괄호와 공백이 들어 있을 수 있다. 첨부 목록에 있는 이름을 먼저 믿는다 (명세 2.5)
    const hit = cands.find((c) => known.has(baseName(c))) ?? cands.find((c) => balanced(c) && /\.[A-Za-z0-9]{1,10}$/.test(baseName(c))) ?? cands.find(balanced) ?? cands[0]
    return hit === undefined ? null : { dest: hit, from: 0, to: hit.length, close: hit.length, loose: true }
  }
  const raw = cands.find(balanced)
  if (raw === undefined) return null
  const m = /^(\s*)(\S+)(?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?\s*$/.exec(raw)
  if (m) return { dest: m[2]!, from: m[1]!.length, to: m[1]!.length + m[2]!.length, close: raw.length, loose: false }
  if (!raw.trim()) return null
  return { dest: raw.trim(), from: lead, to: lead + raw.trim().length, close: raw.length, loose: true }
}

export interface WikiSpan { start: number; end: number; inner: string }
export function scanWiki(md: string): WikiSpan[] {
  const out: WikiSpan[] = []
  for (const { line, at, skip } of codeFree(md))
    for (const m of line.matchAll(/\[\[((?:(?!\[\[|\]\]).)+)\]\]/g)) if (!skip(m.index)) out.push({ start: at + m.index, end: at + m.index + m[0].length, inner: m[1]! })
  return out
}

export interface ImageAttrs { alt: string; dest: string; width: number | null; height: number | null; align: 'center' | 'right' | null }
/** 크기·정렬 표기(#snotion-width=N, ' =WxH', |N, |WxH, |center, |right)를 읽는다. 어두운 화면 표시(|invert)는 설명에서 뺀다 */
export function readImage(alt: string, dest: string): ImageAttrs {
  const out: ImageAttrs = { alt, dest, width: null, height: null, align: null }
  const legacy = SIZE_LEGACY.exec(dest)
  const frag = SIZE_FRAGMENT.exec(dest)
  if (frag) Object.assign(out, { width: Number(frag[1]), dest: dest.slice(0, frag.index) })
  else if (legacy) Object.assign(out, { width: Number(legacy[1]), height: legacy[2] ? Number(legacy[2]) : null, dest: dest.slice(0, legacy.index) })
  for (;;) {
    const size = /\|(\d+)(?:x(\d+))?$/.exec(out.alt)
    const pos = /\|(left|center|right)$/i.exec(out.alt)
    if (size) {
      out.width ??= Number(size[1])
      out.height ??= size[2] ? Number(size[2]) : null
    } else if (pos) out.align = pos[1]!.toLowerCase() === 'left' ? null : (pos[1]!.toLowerCase() as 'center' | 'right')
    else if (!/\|invert$/i.test(out.alt)) break
    out.alt = out.alt.slice(0, out.alt.lastIndexOf('|'))
  }
  if (out.width !== null) out.width = Math.min(2000, Math.max(1, out.width))
  if (out.height !== null) out.height = Math.min(4000, Math.max(1, out.height))
  return out
}

/** 웹 주소나 문서 안 위치가 아니라 파일을 가리키는가 */
export const isFileRef = (dest: string): boolean => WIN.test(dest) || /^file:/i.test(dest) || !/^(?:[a-z][a-z0-9+.-]*:|#|\/\/|www\.)/i.test(dest)
/** 앱이 옮기거나 복사할 첨부를 가리키는가. 밖에 있는 원본의 위치(file: 주소)는 이름이 같은 첨부가 있어도 그대로 둔다 */
export const isAttachmentRef = (l: LinkSpan): boolean => isFileRef(l.dest) && (l.image || !/^file:/i.test(l.dest) || !isFileLink(l.dest))

/** 목적지를 바꾼 본문. fn이 null을 주면 그대로 둔다. */
export function replaceDests(md: string, known: ReadonlySet<string>, fn: (l: LinkSpan) => string | null): string {
  let out = ''
  let at = 0
  for (const l of scanLinks(md, known).sort((a, b) => a.destStart - b.destStart)) {
    const next = l.destStart < at ? null : fn(l)
    if (next === null) continue
    out += md.slice(at, l.destStart) + (/[\s()<>]/.test(next) ? `<${next.replace(/[<>]/g, encodeURIComponent)}>` : next)
    at = l.destEnd
  }
  return out + md.slice(at)
}
