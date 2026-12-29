/**
 * 빈칸에 들어갈 글을 기록이나 보고서에서 고른다. 화면, 파일, 시각에 닿지 않는다.
 * 차례: 앱이 아는 이름 → 속성 → `이름: 값` 줄 → 머리글 아래의 글. 없으면 비워 두고 화면에서 고른다.
 */
import { lang } from '../i18n'
import { DUE, eachLine, scanTasks } from '../task-scan'
import { personLabel, taskParts, toClock } from '../task-time'
import { localDate, plainInline, resolveTemplate } from '../text'
import { type Base, BASE_NAMES, baseOf, blankKey, headKey } from './names'
import type { FormBlank, FormPick, FormRow, FormValue } from './types'

export interface FormSource {
  kind: 'entry' | 'report'
  title: string
  content: string
  /** 기록의 날짜. 보고서이면 기간의 첫날 */
  date: string
  /** 보고서 기간의 끝날 */
  to?: string
  startTime?: string | null
  endTime?: string | null
  project?: string
  tags?: readonly string[]
  status?: string
  props?: readonly { name: string; value: string }[]
  author: string
  now: Date
  /** 정한 기준으로 센 이번 주차. 없으면 ISO다 */
  week?: number
}
export type From = 'base' | 'prop' | 'line' | 'head' | 'typed' | 'none'
export interface Filled {
  from: From
  /** 값을 가져온 줄, 머리글, 속성의 이름. 앱이 아는 이름이면 그 언어의 이름 */
  name?: string
  base?: Base
  value?: FormValue
  rows?: FormRow[]
}
export interface SourceItem { from: 'base' | 'prop' | 'line' | 'head'; name: string; value: FormValue; base?: Base }

interface Section { name: string; text: string }
interface Doc { lines: Map<string, Section>; heads: Map<string, Section> }

const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/
/** 글머리만 있고 글이 없는 줄 */
const EMPTY_ITEM = /^\s*(?:[-*+]|\d+[.)])(?:[ \t]+\[[ xX]\])?[ \t]*$/
const NAMED = /^[ \t]*(?:[-*+][ \t]+)?([^:：]{1,60})[:：](.*)$/
const ITEM = /^\s*(?:[-*+]|\d+[.)])[ \t]+(?!\[[ xX]\](?:\s|$))(\S.*)$/
const plain = (s: string): string => plainInline(s).trim()
/** 글머리, 체크 상자, 머리글 표시를 빼고도 글이 남는가 */
const meaningful = (text: string): boolean => text.split('\n').some((l) => !EMPTY_ITEM.test(l) && !HEADING.test(l) && l.trim() !== '')

function readDoc(content: string): Doc {
  const all = content.replace(/\r\n?/g, '\n').split('\n')
  const heads: { line: number; level: number; name: string }[] = []
  const before: string[] = []
  const hollow = new Set<number>()
  eachLine(all.join('\n'), (raw, line) => {
    const h = HEADING.exec(raw)
    if (h) heads.push({ line, level: h[1]!.length, name: plain(h[2]!) })
    else if (!heads.length) before.push(raw)
    if (EMPTY_ITEM.test(raw)) hollow.add(line)
  })
  const doc: Doc = { lines: new Map(), heads: new Map() }
  for (const raw of before) {
    const m = NAMED.exec(raw.replace(/\*\*|__/g, ''))
    const name = m?.[1]?.trim()
    const value = m?.[2]?.trim()
    // 14:00 같은 시각은 이름이 아니다
    if (name && value && !/^\d+$/.test(name) && !doc.lines.has(blankKey(name))) doc.lines.set(blankKey(name), { name, text: value })
  }
  for (const [i, h] of heads.entries()) {
    const end = heads.slice(i + 1).find((x) => x.level <= h.level)?.line ?? all.length
    const text = all.slice(h.line + 1, end).filter((_, n) => !hollow.has(h.line + 1 + n)).join('\n').replace(/^\n+|\s+$/g, '')
    const key = headKey(h.name)
    if (!key || !meaningful(text)) continue
    const same = doc.heads.get(key)
    doc.heads.set(key, { name: same?.name ?? h.name, text: same ? `${same.text}\n\n${text}` : text })
  }
  return doc
}

/** 보고서의 제목 줄은 보고서 전체다. 머리글로 세지 않는다 */
const bodyOf = (s: FormSource): string => (s.kind === 'report' ? s.content.replace(/^# .*\n+/, '') : s.content)

/** 목록의 줄. 할 일이면 맡긴 사람, 시간, 기한, 완료를 나눈다 */
function rowsOf(text: string): FormRow[] {
  const tasks = new Map(scanTasks(text).map((t) => [t.line, t]))
  const rows: FormRow[] = []
  eachLine(text, (raw, line) => {
    const t = tasks.get(line)
    if (t) {
      const p = taskParts(t.text)
      const time = p.start === null ? '' : `${toClock(p.start)}${p.end === null ? '' : `~${toClock(p.end)}`}`
      rows.push({ text: plain(p.name), person: p.person ? personLabel(p.person) : '', time, due: t.due ?? '', done: t.done ? '✓' : '' })
      return
    }
    const item = ITEM.exec(raw)?.[1]
    if (item) rows.push({ text: plain(DUE.exec(item)?.[1] ?? item) })
  })
  return rows
}

/** 이름을 한국어로 적었으면 한국어로, 아니면 화면의 언어로 채운다(템플릿과 같다) */
function baseValue(base: Base, name: string, s: FormSource): FormValue | null {
  const korean = /[가-힣]/.test(name) || lang() === 'ko'
  const [y, m, d] = s.date.split('-').map(Number) as [number, number, number]
  const template = (ko: string, other: string, now: Date): string => resolveTemplate(`{{${korean ? ko : other}}}`, { now, ...(s.week && { week: s.week }) })
  const report = s.kind === 'report'
  const day = new Date(y, m - 1, d, 12)
  const get: Record<Base, () => string> = {
    title: () => s.title,
    date: () => s.date,
    longDate: () => template('날짜_한글', 'long_date', day),
    weekday: () => template('요일', 'weekday', day),
    year: () => String(y),
    month: () => String(m),
    day: () => String(d),
    time: () => (s.startTime ? `${s.startTime}${s.endTime ? `~${s.endTime}` : ''}` : ''),
    start: () => s.startTime ?? '',
    end: () => s.endTime ?? '',
    period: () => (report && s.to ? `${s.date} ~ ${s.to}` : s.date),
    project: () => s.project ?? '',
    tags: () => s.tags?.join(', ') ?? '',
    status: () => s.status ?? '',
    author: () => s.author,
    today: () => localDate(s.now),
    week: () => template('주차', 'week', s.now),
    monthWeek: () => template('월주차', 'month_week', s.now),
    thisWeek: () => template('이번주', 'this_week', s.now),
    body: () => bodyOf(s)
  }
  const text = get[base]().trim()
  if (base === 'body') return meaningful(text) ? { markdown: text } : null
  return text ? { text } : null
}

/** 한 줄 값에 꾸밈이 있을 때만 Markdown으로 읽는다. `2026. 12. 24`가 번호 목록이 되지 않게 */
const lineValue = (text: string): FormValue => (/\*\*|__|~~|`|\[\[|\]\(/.test(text) ? { markdown: text } : { text })
const baseName = (base: Base): string => BASE_NAMES[base][lang()]

function baseItem(base: Base, name: string, s: FormSource): SourceItem | null {
  const value = baseValue(base, name, s)
  return value && { from: 'base', base, name: baseName(base), value }
}
const propItem = (p: { name: string; value: string }): SourceItem => ({ from: 'prop', name: p.name, value: { text: p.value } })
const lineItem = (l: Section): SourceItem => ({ from: 'line', name: l.name, value: lineValue(l.text) })
const headItem = (h: Section): SourceItem => ({ from: 'head', name: h.name, value: { markdown: h.text } })

/** 값이 있는 것 모두. 차례는 앱이 아는 이름, 줄, 머리글, 속성 */
export function formSources(s: FormSource): SourceItem[] {
  const doc = readDoc(bodyOf(s))
  const bases = (Object.keys(BASE_NAMES) as Base[]).flatMap((b) => baseItem(b, baseName(b), s) ?? [])
  return [...bases, ...[...doc.lines.values()].map(lineItem), ...[...doc.heads.values()].map(headItem), ...(s.props ?? []).filter((p) => p.value.trim()).map(propItem)]
}

export function formValues(s: FormSource, blanks: readonly FormBlank[], picks: Record<string, FormPick> = {}): Record<string, Filled> {
  const doc = readDoc(bodyOf(s))
  const props = new Map((s.props ?? []).filter((p) => p.value.trim()).map((p) => [blankKey(p.name), p]))
  const head = (name: string): Section | undefined => doc.heads.get(headKey(name))
  const byName = (name: string): SourceItem | null => {
    const base = baseOf(name)
    const own = base && baseItem(base, name, s)
    if (own) return own
    const p = props.get(blankKey(name))
    if (p) return propItem(p)
    const line = doc.lines.get(blankKey(name))
    if (line) return lineItem(line)
    const h = head(name)
    return h ? headItem(h) : null
  }
  const one = (b: FormBlank): Filled => {
    const pick = picks[b.name]
    if (b.list !== undefined) {
      const section = (pick && 'head' in pick && head(pick.head)) || head(b.list)
      const rows = section ? rowsOf(section.text) : []
      return { from: rows.length ? 'head' : 'none', name: section?.name ?? b.list, rows }
    }
    if (pick) {
      if ('text' in pick) return { from: 'typed', value: { text: pick.text } }
      const section = 'head' in pick ? head(pick.head) : undefined
      const found = section ? headItem(section) : 'name' in pick ? byName(pick.name) : null
      // 정해 둔 것이 이번 기록에 없으면 처음처럼 고른다
      if (found) return found
    }
    return byName(b.name) ?? { from: 'none' }
  }
  return Object.fromEntries(blanks.map((b) => [b.name, one(b)]))
}
