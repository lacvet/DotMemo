/**
 * 글이 앱 밖으로 나갈 때 개인정보로 보이는 번호를 찾고 가린다. 막지 않고 알리기만 하며, 원본 기록은 고치지 않는다.
 * 찾은 값은 돌려주기만 하고 어디에도 적지 않는다. 화면에는 가린 모양(masked)만 보인다.
 *
 * 직접 만든 까닭: 한국 번호를 다루는 JS 라이브러리는 모두 2026년에 나온 0.x이고 날짜나 검사 숫자를 보지 않는다. Presidio(MIT)의 규칙을 견주어 보고 더 좁혔다.
 */
import { tr } from './i18n'
import { PRIVACY_KINDS, type PrivacyKind } from './privacy-kinds'
import { localDate } from './text'

export interface Found {
  kind: PrivacyKind
  from: number
  to: number
  /** 가린 글. 길이는 원래 글과 같다 */
  masked: string
  /** 링크 주소나 파일 경로 안에 있다. 가리면 링크가 끊겨 그대로 둔다 */
  fixed: boolean
}

/** 별표는 Markdown에서 굵은 글씨가 되고 파일 이름에 쓸 수 없어 X로 가린다 */
const HIDE = 'X'
/** keep에 든 자리(글자와 숫자만 센 차례)만 남긴다. 이음표와 빈칸은 그대로 둔다 */
function hide(text: string, keep: (i: number, all: number) => boolean): string {
  const all = text.replace(/[^\dA-Za-z]/g, '').length
  let i = 0
  return text.replace(/[\dA-Za-z]/g, (c) => (keep(i++, all) ? c : HIDE))
}
const digits = (s: string): string => s.replace(/\D/g, '')

/** Markdown 표에서 그 자리의 열 이름. 표가 아니면 빈 글이다. 번호가 만 줄인 표에서도 느려지지 않게 방금 본 표를 기억한다 */
type HeadOf = (at: number) => string
function heads(text: string): HeadOf {
  const cells = (row: string): string[] => row.trim().replace(/^\|/, '').split(/(?<!\\)\|/)
  let [start, end, names] = [0, 0, [] as string[]]
  const lineAt = (at: number): [number, number] => {
    const to = text.indexOf('\n', at)
    return [text.lastIndexOf('\n', at - 1) + 1, to < 0 ? text.length : to]
  }
  return (at) => {
    const [from, to] = lineAt(at)
    if (!text.slice(from, to).includes('|')) return ''
    if (at < start || at >= end) {
      ;[start, end] = [from, to]
      while (start > 0) {
        const [a, b] = lineAt(start - 1)
        if (!text.slice(a, b).includes('|')) break
        start = a
      }
      while (end < text.length) {
        const [a, b] = lineAt(end + 1)
        if (!text.slice(a, b).includes('|')) break
        end = b
      }
      const [, first] = lineAt(start)
      // 둘째 줄이 '|---|---|'이어야 표다. '[[기록|이름]]'이 든 보통 글은 아니다
      const rule = first < end ? text.slice(...lineAt(first + 1)) : ''
      names = rule.includes('-') && /^[\s>|:-]+$/.test(rule) ? cells(text.slice(start, first)) : []
    }
    return names[cells(text.slice(from, at)).length - 1] ?? ''
  }
}
/** 앞뒤나 표의 열 이름에 그 번호를 가리키는 말이 있는가. 한국어는 조사가 붙으므로 낱말로 나누지 않고 글자로 찾는다 */
function near(text: string, from: number, to: number, word: RegExp, head: HeadOf, before = 40, after = 20): boolean {
  return word.test(text.slice(Math.max(0, from - before), from)) || word.test(text.slice(to, to + after)) || word.test(head(from))
}

const WEIGHTS = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5]
/** 검사 숫자가 맞는가. 2020년 10월부터 새로 받은 번호는 뒤가 임의라 맞지 않을 수 있어, 틀렸다고 버리지는 않는다 */
function checked(id: string, foreign: boolean): boolean {
  const sum = WEIGHTS.reduce((a, w, i) => a + w * Number(id[i]), 0)
  return ((foreign ? 13 : 11) - (sum % 11)) % 10 === Number(id[12])
}
/** 앞 여섯 자리와 일곱째 숫자로 정해지는 생일. 달력에 없는 날이면 null */
function birthday(id: string): string | null {
  const year = ('1256'.includes(id[6]!) ? '19' : '20') + id.slice(0, 2)
  const day = `${year}-${id.slice(2, 4)}-${id.slice(4, 6)}`
  const t = Date.parse(day)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === day ? day : null
}
export function luhn(n: string): boolean {
  let sum = 0
  for (let i = 0; i < n.length; i++) {
    const d = Number(n[n.length - 1 - i]) * (i % 2 ? 2 : 1)
    sum += d > 9 ? d - 9 : d
  }
  return sum % 10 === 0
}

interface Rule {
  re: RegExp
  /** 맞는 종류. 아니면 null */
  kind(m: string, text: string, from: number, head: HeadOf, today: string): PrivacyKind | null
  keep(i: number, all: number): boolean
}
/** 앞뒤가 더 긴 번호의 일부이면 보지 않는다 */
const L = '(?<![\\dA-Za-z])(?<!\\d[-–.])'
const R = '(?![\\dA-Za-z])(?![-–.]\\d)'
const rule = (re: string, kind: Rule['kind'], keep: Rule['keep']): Rule => ({ re: new RegExp(`${L}(?:${re})${R}`, 'g'), kind, keep })
/** 앞의 것이 먼저다. 이미 찾은 자리와 겹치면 뒤의 것은 버린다 */
const RULES: readonly Rule[] = [
  rule('\\d{6}(?: ?[-–] ?)?[1-8]\\d{6}', (m, text, from, head, today) => {
    const id = digits(m)
    const born = birthday(id)
    if (!born || born > today) return null
    const kind = Number(id[6]) > 4 ? 'foreigner' : 'resident'
    const named = near(text, from, from + m.length, /주민 ?(?:등록)? ?번호|외국인 ?등록|거소 ?신고|생년월일|\bRRN\b/i, head)
    // 법인등록번호도 여섯 자리와 일곱 자리다
    if (!named && near(text, from, from + m.length, /법인/, head)) return null
    const sure = named || checked(id, kind === 'foreigner')
    // 이음표가 없으면 바코드나 시각일 수 있고, 백 살이 넘으면 '260315-1000123' 같은 문서 번호일 수 있다
    return sure || (m.length > 13 && Number(today.slice(0, 4)) - Number(born.slice(0, 4)) < 100) ? kind : null
  }, (i) => i < 6),
  rule('\\d{4}([- ])\\d{4}\\1\\d{4}\\1\\d{4}|3[47]\\d{2}([- ])\\d{6}\\2\\d{5}|\\d{15,16}', (m, text, from, head) => {
    const n = digits(m)
    const brand = n.length === 15 ? /^3[47]/.test(n) : /^(?:35|4|5[1-5]|2[2-7]|6|9)/.test(n)
    if (!brand) return null
    const named = near(text, from, from + m.length, /카드|\bcard\b/i, head)
    // 9로 시작하는 국내 전용 카드는 검사 방법이 다르다. 이음표가 없으면 다른 번호일 수 있다
    return n.startsWith('9') ? (named ? 'card' : null) : luhn(n) && (named || m.length > n.length) ? 'card' : null
  }, (i, all) => i < 6 || i >= all - 4),
  rule('(?:1[1-9]|2[0-6]|28)-\\d{2}-\\d{6}-\\d{2}', (m, text, from, head) => (near(text, from, from + m.length, /면허/, head) ? 'license' : null), (i) => i < 2),
  rule('[MSROD](?:\\d{8}|\\d{3}[A-Z]\\d{4})', (m, text, from, head) => (near(text, from, from + m.length, /여권|passport/i, head) ? 'passport' : null), (i) => i < 1),
  rule('(?:\\+82[- ]?10|010)[-. ]?\\d{4}[-. ]?\\d{4}|01[16-9][-. ]?\\d{3,4}[-. ]?\\d{4}', () => 'mobile', (i, all) => i < (all === 12 ? 4 : 3) || i >= all - 4),
  rule('\\d{2,6}(?:-\\d{1,7}){1,3}|\\d{10,14}', (m, text, from, head) => {
    const n = digits(m)
    if (n.length < 10 || n.length > 14) return null
    // 전화번호(지역, 070, 0505), 사업자등록번호, 날짜로 시작하는 번호
    if (/^0\d{1,3}-\d{3,4}-\d{4}$/.test(m) || /^\d{3}-\d{2}-\d{5}$/.test(m) || /^(?:19|20)\d{2}-(?:0\d|1[0-2])-/.test(m)) return null
    const words = m.includes('-') ? /계좌|입금|송금|예금주|은행|뱅크|농협|신협|새마을금고|우체국/ : /계좌|예금주/
    return near(text, from, from + m.length, words, head, 30, 16) ? 'account' : null
  }, (i, all) => i >= all - 3)
]
/** 가리면 링크가 끊기는 자리: 링크와 그림의 주소, 웹 주소, 파일 경로 */
const ADDRESS = /\]\((?:<[^<>\n]*>|[^()\s]*(?:\([^()\s]*\)[^()\s]*)*)|(?:https?|file):\/\/[^\s<>)\]]+/g
/** 번호가 들어 있을 수 없는 글은 규칙마다 훑지 않는다 */
const MAYBE = /\d[-– .]?\d[-– .]?\d[-– .]?\d[-– .]?\d[-– .]?\d|[MSROD]\d{3}[\dA-Z]\d{4}/

export function findPrivate(text: string, today = localDate()): Found[] {
  if (!MAYBE.test(text)) return []
  let out: Found[] = []
  const head = heads(text)
  for (const r of RULES) {
    // 찾은 것도 out도 앞에서부터 차례대로라 함께 훑는다. 번호가 만 개인 표에서도 느려지지 않는다
    const more: Found[] = []
    let i = 0
    for (const m of text.matchAll(r.re)) {
      const [from, to] = [m.index, m.index + m[0].length]
      while (i < out.length && out[i]!.to <= from) i++
      if (i < out.length && out[i]!.from < to) continue
      const kind = r.kind(m[0], text, from, head, today)
      if (kind) more.push({ kind, from, to, masked: hide(m[0], r.keep), fixed: false })
    }
    if (more.length) out = [...out, ...more].sort((a, b) => a.from - b.from)
  }
  if (!out.length) return out
  let i = 0
  for (const m of text.matchAll(ADDRESS)) {
    while (i < out.length && out[i]!.from < m.index) i++
    for (; i < out.length && out[i]!.to <= m.index + m[0].length; i++) out[i]!.fixed = true
  }
  return out
}
/** 고른 종류를 가린 글. 나머지 글자는 그대로다 */
export function maskPrivate(text: string, kinds: ReadonlySet<PrivacyKind>, today = localDate()): string {
  let out = ''
  let at = 0
  for (const f of findPrivate(text, today)) {
    if (f.fixed || !kinds.has(f.kind)) continue
    out += text.slice(at, f.from) + f.masked
    at = f.to
  }
  return at ? out + text.slice(at) : text
}

/** 화면에 보일 한 곳. 값은 가린 모양뿐이다 */
export interface PrivacySpot {
  kind: PrivacyKind
  before: string
  masked: string
  after: string
  /** 적힌 글의 제목. 제목에 든 번호도 가린다 */
  title: string
  /** 링크 주소라 가리지 못한다 */
  fixed: boolean
}
export type PrivacyCounts = Partial<Record<PrivacyKind, number>>
export interface PrivacyReport {
  /** 본 글과, 그 가운데 찾은 글의 수 */
  total: number
  docs: number
  counts: PrivacyCounts
  /** 링크 주소에 있어 가리지 못하는 수 */
  fixed: PrivacyCounts
  /** 종류마다 처음 몇 곳 */
  spots: PrivacySpot[]
}
/** 내보낼 글 하나. 제목과 본문은 따로 나가고 따로 가리므로 나누어 찾는다 */
export interface PrivacyText { title: string; parts: readonly string[] }
const AROUND = 18
/** 종류마다 보일 곳의 수. 글 하나가 다 차지하지 않게 한다 */
const SPOTS = { all: 20, each: 3 }
const EVERY: ReadonlySet<PrivacyKind> = new Set(PRIVACY_KINDS.map((k) => k.id))

/** 글을 하나씩 더해 가며 찾는다. 글이 많으면 부르는 쪽이 사이사이 쉰다 */
export function inspector(today = localDate()): { add(text: PrivacyText): void; report: PrivacyReport } {
  const out: PrivacyReport = { total: 0, docs: 0, counts: {}, fixed: {}, spots: [] }
  const shown = new Map<PrivacyKind, number>()
  const add = ({ title, parts }: PrivacyText): void => {
    out.total++
    const mine = new Map<PrivacyKind, number>()
    for (const text of parts) {
      const found = findPrivate(text, today)
      if (!found.length) continue
      // 앞뒤 글에도 다른 번호가 있을 수 있어, 모두 가린 글에서 자른다
      let safe = ''
      let at = 0
      for (const f of found) { safe += text.slice(at, f.from) + f.masked; at = f.to }
      safe += text.slice(at)
      for (const f of found) {
        const into = f.fixed ? out.fixed : out.counts
        into[f.kind] = (into[f.kind] ?? 0) + 1
        const [all, here] = [shown.get(f.kind) ?? 0, mine.get(f.kind) ?? 0]
        mine.set(f.kind, here + 1)
        if (all >= SPOTS.all || here >= SPOTS.each) continue
        shown.set(f.kind, all + 1)
        const line = safe.lastIndexOf('\n', f.from - 1) + 1
        const end = safe.indexOf('\n', f.to)
        out.spots.push({
          kind: f.kind, fixed: f.fixed, title: maskPrivate(title, EVERY, today), masked: f.masked,
          before: safe.slice(Math.max(line, f.from - AROUND), f.from).replace(/^[\s#>*-]+/, ''),
          after: safe.slice(f.to, Math.min(end < 0 ? safe.length : end, f.to + AROUND)).trimEnd()
        })
      }
    }
    if (mine.size) out.docs++
  }
  return { add, report: out }
}
export function inspect(texts: Iterable<PrivacyText>, today = localDate()): PrivacyReport {
  const x = inspector(today)
  for (const t of texts) x.add(t)
  return x.report
}
/** 알릴 것이 있는가. 알릴 종류(alert)가 하나라도 있어야 한다. 가리지 못하는 것도 알린다 */
export const worthAsking = (r: PrivacyReport, alert: ReadonlySet<string>): boolean => [...Object.keys(r.counts), ...Object.keys(r.fixed)].some((k) => alert.has(k))

/** CSV와 표의 칸 하나. 무슨 번호인지는 열 이름에만 적혀 있어 함께 본다 */
export const cellText = (head: string | undefined, cell: string): string => (head ? `${head}: ${cell}` : cell)
/** 가린 글은 길이가 같으므로 열 이름만큼 떼면 칸이 남는다 */
export const maskCell = (head: string | undefined, cell: string, kinds: ReadonlySet<PrivacyKind>, today = localDate()): string =>
  maskPrivate(cellText(head, cell), kinds, today).slice(head ? head.length + 2 : 0)

/** 표의 줄마다 찾을 글을 만든다. 열 이름의 번호는 따로 한 번만 세도록, 칸 앞에 붙이는 이름은 가린 것을 쓴다 */
export function rowParts(head: readonly string[], today = localDate()): (row: readonly string[]) => string[] {
  const names = head.map((h) => maskPrivate(h, EVERY, today))
  return (row) => row.map((c, i) => cellText(names[i], c))
}

/** 본문에 끼워 넣은 다른 기록의 블록. 내보내고 인쇄할 때는 그 기록의 글이 이 자리에 들어간다 */
export const blockRefs = (text: string): string[] => [...new Set(Array.from(text.matchAll(/\(\(([a-f0-9]{6})\)\)/g), (m) => m[1]!))]
/** 블록이 들어갈 자리에 나가는 글 */
export const blockText = (content: string, title: string): string => `${content.replace(/\s+/g, ' ').trim()} ↗ ${title || tr('제목 없음')}`
