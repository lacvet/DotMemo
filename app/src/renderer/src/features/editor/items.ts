/** 자동 완성 목록의 내용 */
import { lang, type Msg, original, same, sentences, tr, trLater } from '../../../../shared/i18n'
import { fullDate, fullDayWeek, monthDayWeek, weekdayOf } from '../../../../shared/i18n/dates'
import {
  AtSign, Bold, CalendarClock, CalendarDays, Calculator, ChevronRight, Clock, Code, FileText, Hash, Heading1, Heading2, Heading3, Image, Italic, Link, List, ListChecks, ListOrdered, ListTree, Minus, Paperclip, Quote, Sigma, SquareCode,
  StickyNote, Superscript, Table, Type, User, Workflow, type LucideIcon, Repeat, Diamond, FileSymlink
} from 'lucide-react'
import { TextSelection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { readFileLink } from '../../../../shared/file-link'
import { SHIFTS, type Shift } from '../../../../shared/repeat'
import { firstDue, repeatLabel } from '../../../../shared/task-repeat'
import { personKey, personLabel } from '../../../../shared/task-time'
import { addDays, localDate } from '../../../../shared/text'
import { nameKey } from '../../../../shared/project-line'
import type { Attachment, Entry, Project } from '../../../../shared/types'
import { api } from '../../lib/api'
import { friendlyDate, parseDate, weekday } from '../../lib/format'
import { matchScore } from '../../lib/match'
import { projectChoices } from '../../lib/project-marks'
import { queryClient } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { workDaysNow } from '../../lib/workdays'
import { type SlashTool, slashTools } from '../tools'
import { attachFailed, attachPaths, hold, placeAttachments } from './clipboard'
import { applyMark, insertFileLinks, insertMd, insertNodes, turnInto } from './commands'
import { CALLOUTS } from './engine'
import { clock } from './input'
import { applyLine, putProject, putRepeat, type LineRead } from './task-words'
import { plain, slug } from './rich'
import type { SuggestQuery, UiStore } from './ui'

export { matchScore }
export interface Item {
  id: string
  label: string
  note?: string
  /** 메뉴를 열지 않고 바로 치는 글. 줄 첫머리나 글 앞뒤에 친다 */
  keys?: string
  icon?: LucideIcon
  /** 아이콘 자리에 둘 색 점 */
  color?: string
  /** 고를 수 없는 까닭 */
  off?: string
  /** 친 글이 이것과 같으면 미리 고른다. 없으면 label */
  exact?: (query: string) => boolean
  emoji?: string | null
  group?: string
  run: (view: EditorView, q: SuggestQuery) => void
}
export interface ItemContext {
  entryId?: string
  ui: UiStore
}

// ── / 메뉴 ──
interface Slash extends Item {
  keywords: string
}
const insertText = (view: EditorView, t: string): void => view.dispatch(view.state.tr.insertText(t).scrollIntoView())
async function pickFiles(view: EditorView, entryId: string, images: boolean): Promise<void> {
  const release = hold(view, view.state.selection.from)
  try {
    const paths = await api.app.pickFile({ title: images ? tr('이미지 선택') : tr('첨부할 파일 선택'), multiple: true, ...(images ? { extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'] } : {}) })
    const { got, failed } = await attachPaths(entryId, paths)
    const pos = release()
    attachFailed(failed, (places) => view.isDestroyed || insertFileLinks(view, places))
    if (got.length && !view.isDestroyed) placeAttachments(view, got, pos)
    view.focus()
  } catch (e) {
    release()
    throw e
  }
}
/** 화면을 찍어 이 자리에 넣는다. 찍는 동안 앱 창이 숨고, 그만두면 아무것도 넣지 않는다 */
async function shoot(view: EditorView, entryId: string, tool: SlashTool): Promise<void> {
  const release = hold(view, view.state.selection.from)
  try {
    const got = await tool.insert(entryId)
    const pos = release()
    if (!got) return
    const link = 'link' in got ? readFileLink(got.link) : null
    if (view.isDestroyed) {
      // 찍거나 그림 편집에서 고치는 동안 다른 기록으로 옮겼다
      const put = await tool.mention('link' in got ? got.link : got.id, entryId).then(() => true, () => false)
      const left = link ? tr('파일은 그대로 있습니다.') : tr('파일은 그 기록의 첨부에 있습니다.')
      toast(put ? tr('보던 기록이 바뀌어, 원래 기록의 끝에 넣었습니다.') : sentences(tr('본문에 넣지 못했습니다.'), left))
    } else if (link) insertFileLinks(view, [link], pos, pos)
    else placeAttachments(view, [got as Attachment], pos)
    if (!view.isDestroyed) view.focus()
  } catch (e) {
    release()
    throw e
  }
}
/** 원본의 위치를 링크로 넣는다. 파일은 복사하지 않는다 */
async function pickLink(view: EditorView): Promise<void> {
  const release = hold(view, view.state.selection.from)
  const [path] = await api.app.pickFile({ title: tr('링크할 파일 선택') }).catch((e: unknown) => {
    release()
    throw e
  })
  const pos = release()
  const place = path && readFileLink(path)
  if (path && !place) throw new Error(tr('이 위치의 파일은 링크로 넣을 수 없습니다. 파일로 첨부하세요.'))
  if (place && !view.isDestroyed) insertFileLinks(view, [place], pos, pos)
  view.focus()
}
function insertFootnote(view: EditorView): void {
  const { state } = view
  let max = 0
  state.doc.descendants((n) => {
    if (n.type.name === 'footnoteDef' || n.type.name === 'footnoteRef') max = Math.max(max, Number(n.attrs['label']) || 0)
  })
  const label = String(max + 1)
  const { nodes } = state.schema
  const tr = state.tr.replaceSelectionWith(nodes['footnoteRef']!.create({ label }), false)
  const last = tr.doc.lastChild!
  const end = tr.doc.content.size - (last.type.name === 'paragraph' && !last.content.size && tr.doc.childCount > 1 ? last.nodeSize : 0)
  tr.insert(end, nodes['footnoteDef']!.create({ label }))
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, end + 1)).scrollIntoView())
}
function insertToc(view: EditorView): void {
  const lines: string[] = []
  view.state.doc.descendants((n) => {
    if (n.type.name === 'heading' && plain(n)) lines.push(`${'  '.repeat((n.attrs['level'] as number) - 1)}- [${plain(n)}](#${slug(plain(n))})`)
    return !n.isTextblock
  })
  // 가장 얕은 제목이 왼쪽 끝에 오게 한다
  const cut = Math.min(...lines.map((l) => /^ */.exec(l)![0].length))
  if (lines.length) insertMd(view, `## ${tr('목차@@본문')}\n\n${lines.map((l) => l.slice(cut)).join('\n')}`)
}
/** 치면 바로 바뀌는 글. input.ts의 inputRules와 같다 */
const KEYS: Record<string, string> = { h1: '#', h2: '##', h3: '###', task: '[]', bullet: '-', ordered: '1.', quote: '>', hr: '---', code: '```', 'math-block': '$$', wiki: '[[' }
const AROUND: Record<string, Msg> = { bold: trLater('**글**'), italic: trLater('*글*'), 'inline-code': trLater('`글`'), 'math-inline': trLater('$식$'), tag: trLater('#태그') }
export function slashItems(c: ItemContext): Slash[] {
  const [basic, insert, inText, dates] = [tr('기본@@블록'), tr('넣기'), tr('글'), tr('날짜')]
  const find = (words: Msg): string => `${tr(words)} ${original(words)}`
  const item = (group: string, id: string, label: Msg, icon: LucideIcon, note: string, keywords: string, run: (v: EditorView) => void): Slash => ({
    id, label: tr(label), icon, note, keys: AROUND[id] ? tr(AROUND[id]) : KEYS[id], keywords: lang() === 'ko' ? keywords : `${keywords} ${original(label)}`, group, run
  })
  const now = new Date()
  const today = localDate(now)
  const [y, m, d] = today.split('-') as [string, string, string]
  const written = `${lang() === 'ko' ? `${y}년 ${m}월 ${d}일 (${weekday(today)})` : fullDayWeek(today)} ${clock(now)}`
  const block = (name: string, attrs: Record<string, unknown> = {}, open = false) => (v: EditorView): void => {
    insertNodes(v, [v.state.schema.nodes[name]!.create(attrs)], (s) => s + 1)
    if (!open) return
    let at = -1
    v.state.doc.nodesBetween(Math.max(0, v.state.selection.from - 3), v.state.selection.from, (n, p) => {
      if (n.type.name === name) at = p
    })
    const el = at >= 0 ? v.nodeDOM(at) : null
    if (el instanceof HTMLElement) c.ui.setState({ popup: { type: 'math', pos: at, anchor: () => (el.isConnected ? el.getBoundingClientRect() : null) } })
  }
  return [
    item(basic, 'text', trLater('본문'), Type, tr('일반 문단'), 'text paragraph p', (v) => void turnInto(v, 'text')),
    item(basic, 'h1', trLater('제목 1'), Heading1, tr('큰 제목'), 'h1 heading', (v) => void turnInto(v, 'h1')),
    item(basic, 'h2', trLater('제목 2'), Heading2, tr('중간 제목'), 'h2 heading', (v) => void turnInto(v, 'h2')),
    item(basic, 'h3', trLater('제목 3'), Heading3, tr('작은 제목'), 'h3 heading', (v) => void turnInto(v, 'h3')),
    item(basic, 'task', trLater('체크리스트'), ListChecks, tr('할 일 목록'), find(trLater('check task todo 할일 체크박스')), (v) => void turnInto(v, 'task')),
    item(basic, 'bullet', trLater('글머리 목록'), List, tr('비순서 목록'), find(trLater('bullet ul list 비순서')), (v) => void turnInto(v, 'bullet')),
    item(basic, 'ordered', trLater('번호 목록'), ListOrdered, tr('순서 목록'), find(trLater('ordered ol number 순서')), (v) => void turnInto(v, 'ordered')),
    item(basic, 'toggle', trLater('토글'), ChevronRight, tr('접고 펼치는 내용'), find(trLater('toggle details 접기')), (v) => void turnInto(v, 'toggle')),
    item(basic, 'quote', trLater('인용'), Quote, tr('인용문'), 'quote blockquote', (v) => void turnInto(v, 'quote')),
    item(basic, 'decision', trLater('결정'), Diamond, tr('정한 것 한 가지'), find(trLater('decision 정한것 합의 결론')), (v) => {
      const { nodes } = v.state.schema
      insertNodes(v, [nodes['callout']!.create({ kind: 'SUCCESS', syntax: 'bracket', title: tr('결정') }, nodes['paragraph']!.create())], (s) => s + 2)
    }),
    item(basic, 'hr', trLater('구분선'), Minus, tr('가로줄'), find(trLater('hr line divider 수평선')), (v) => {
      const { nodes } = v.state.schema
      insertNodes(v, [nodes['horizontalRule']!.create(), nodes['paragraph']!.create()])
    }),
    item(insert, 'table', trLater('표'), Table, tr('3×3 표'), 'table grid', (v) => insertNodes(v, [tableNode(v)], (s) => s + 3)),
    item(insert, 'image', trLater('이미지'), Image, tr('파일에서 고르기'), find(trLater('image img picture 사진 그림')), (v) => c.entryId && void pickFiles(v, c.entryId, true).catch(toastError)),
    ...slashTools().map((t) => item(insert, t.id, same(t.name), t.icon, t.note, `capture screenshot record ${t.words}`, (v) => {
      if (c.entryId) void shoot(v, c.entryId, t).catch(toastError)
    })),
    item(insert, 'file', trLater('파일'), Paperclip, tr('파일 첨부'), find(trLater('file attach 첨부')), (v) => c.entryId && void pickFiles(v, c.entryId, false).catch(toastError)),
    item(insert, 'file-link', trLater('파일 링크'), FileSymlink, tr('원본 위치를 링크로'), find(trLater('link path 경로 공유 폴더 링크 원본')), (v) => void pickLink(v).catch(toastError)),
    item(insert, 'code', trLater('코드 블록'), SquareCode, tr('언어별 색 표시'), 'code fence', block('codeBlock')),
    item(insert, 'math-block', trLater('수식 (블록)'), Sigma, tr('LaTeX 수식'), 'math latex equation', block('mathBlock', {}, true)),
    item(insert, 'mermaid', same('Mermaid'), Workflow, tr('흐름도·다이어그램'), find(trLater('mermaid diagram flowchart 다이어그램 순서도')), (v) => {
      insertMd(v, '```mermaid\ngraph TD\n    A --> B\n```')
    }),
    item(insert, 'toc', trLater('목차@@본문'), ListTree, tr('제목으로 목차 만들기'), 'toc contents', insertToc),
    ...Object.entries(CALLOUTS).map(([kind, k]) => ({ ...item(tr('콜아웃'), `callout-${kind}`, k.label, StickyNote, tr('강조 상자'), `callout ${kind.toLowerCase()} ${find(trLater('콜아웃'))}`, (v) => {
      insertNodes(v, [v.state.schema.nodes['callout']!.create({ kind }, v.state.schema.nodes['paragraph']!.create())], (s) => s + 2)
    }), emoji: k.emoji })),
    item(inText, 'bold', trLater('굵게'), Bold, tr('굵은 글자'), 'bold strong', (v) => void applyMark(v, 'bold')),
    item(inText, 'italic', trLater('기울임'), Italic, tr('기울인 글자'), 'italic em', (v) => void applyMark(v, 'italic')),
    item(inText, 'inline-code', trLater('인라인 코드'), Code, tr('글 안의 코드'), 'code inline', (v) => void applyMark(v, 'code')),
    item(inText, 'math-inline', trLater('수식 (인라인)'), Calculator, tr('글 안의 수식'), 'math inline fx', (v) => {
      const at = v.state.selection.from
      v.dispatch(v.state.tr.replaceSelectionWith(v.state.schema.nodes['math']!.create(), false))
      const el = v.nodeDOM(at)
      if (el instanceof HTMLElement) c.ui.setState({ popup: { type: 'math', pos: at, anchor: () => (el.isConnected ? el.getBoundingClientRect() : null) } })
    }),
    item(inText, 'link', trLater('링크'), Link, tr('웹 주소'), 'link url', (v) => {
      const { from } = v.state.selection
      c.ui.setState({ popup: { type: 'link', from, to: from, href: '', anchor: () => v.coordsAtPos(Math.min(from, v.state.doc.content.size)) } })
    }),
    item(inText, 'wiki', trLater('기록 링크'), FileText, tr('다른 기록으로 잇기'), find(trLater('wiki page note 위키 페이지')), (v) => insertText(v, '[[')),
    item(inText, 'tag', trLater('태그@@하나'), Hash, tr('#태그'), 'tag', (v) => insertText(v, '#')),
    item(inText, 'footnote', trLater('각주'), Superscript, tr('문서 끝에 설명'), 'footnote', insertFootnote),
    item(dates, 'date', trLater('날짜'), CalendarDays, today, find(trLater('date today 오늘')), (v) => insertText(v, today)),
    item(dates, 'time', trLater('시간'), Clock, clock(now), 'time now', (v) => insertText(v, clock())),
    item(dates, 'datetime', trLater('날짜와 시간'), CalendarDays, `${today} ${clock(now)}`, 'datetime now', (v) => insertText(v, `${today} ${clock()}`)),
    item(dates, 'date-ko', trLater('한국어 날짜'), AtSign, written, 'korean date', (v) => insertText(v, written))
  ]
}
function tableNode(v: EditorView): ReturnType<EditorView['state']['schema']['text']> {
  const { nodes: n } = v.state.schema
  const row = (type: string): ReturnType<typeof tableNode> => n['tableRow']!.create(null, [0, 1, 2].map(() => n[type]!.create(null, n['paragraph']!.create())))
  return n['table']!.create(null, [row('tableHeader'), row('tableCell'), row('tableCell')])
}
export function filterSlash(all: Slash[], query: string): Slash[] {
  if (!query) return all
  return all
    .map((x, i) => ({ x, i, s: matchScore(query, x.label, `${x.id} ${x.keywords}`) }))
    .filter((r) => r.s !== null)
    .sort((a, b) => a.s! - b.s! || a.i - b.i)
    .map((r) => ({ ...r.x, group: undefined }))
}

// ── 날짜 ──
function thisWeek(target: number, plus = 0): string {
  const today = localDate()
  // 월요일을 한 주의 시작으로 본다
  const dow = (parseDate(today).getDay() + 6) % 7
  return addDays(today, target - dow + plus * 7)
}
/** 반복 규칙과 고르는 줄의 id에 적는 요일. 화면의 언어를 따르지 않는다 */
const DAYS = [...'월화수목금토일']
const dayOf = (date: string): string => DAYS[(parseDate(date).getDay() + 6) % 7]!
/** 할 일 줄에서 친 '>'. 앞에 적어 둔 '내일 14시'를 읽었으면 첫 줄에 둔다. 고를 때만 글을 바꾼다 */
export function dueItems(query: string, read: LineRead | null): Item[] {
  const list = dateItems(query, true)
  if (!read) return list
  const item = (label: string, date: string): Item => ({ id: 'read', label, note: `${date} (${weekday(date)})`, icon: CalendarClock, run: (v, q) => applyLine(v, date, q.from, q.to) })
  if (read.due) return !query || matchScore(query, read.label) !== null ? [item(read.label, read.due), ...list] : list
  // 시간만 적었으면 고르려는 날짜에 그 시간을 붙인다
  const first = list[0]
  const date = first && /^\d{4}-\d{2}-\d{2}/.exec(first.note ?? '')?.[0]
  return date ? [item(`${first.label} ${read.clock}`, date), ...list] : list
}
/** 고를 수 있는 반복. '25일'이나 '매주 월'을 쳤으면 그날로, 아니면 오늘의 날짜와 요일로 쉬는 날 규칙을 보인다 */
function repeatItems(query: string, today: string): Item[] {
  const cal = workDaysNow()
  const now = dayOf(today)
  const day = Number(/^(?:매[달월] ?)?(\d{1,2})일/.exec(query)?.[1] ?? 0)
  const monthly = `매달 ${day >= 1 && day <= 31 ? day : Number(today.slice(8))}일`
  const weekly = `매주 ${/^매주 ?([월화수목금토일])/.exec(query)?.[1] ?? now}`
  const moved = (rule: string): [string, Shift | null][] => (Object.keys(SHIFTS) as Shift[]).map((s) => [rule, s])
  const rules: [string, Shift | null][] = [
    ['매일', null], ['평일마다', 'skip'], ['평일마다', null], [monthly, null], ['매달 말일', null], ['매달 1일', 'after'], ['매달 말일', 'before'], ['2주마다', null],
    ...[now, ...DAYS.filter((d) => d !== now)].map((d): [string, null] => [`매주 ${d}`, null]),
    ['매년', null], ...moved(monthly), ...moved(weekly)
  ]
  // 오늘이 1일이면 '매달 첫 영업일'이 두 번 나온다
  const seen = new Set<string>()
  return rules.filter(([rule, shift]) => !seen.has(`${rule}${shift}`) && seen.add(`${rule}${shift}`)).map(([rule, shift]) => {
    const first = firstDue(rule, shift, cal, today)
    const label = repeatLabel({ rule, shift }).replace(/^(매주 .)/, '$1요일')
    return { id: `반복:${rule}${shift ?? ''}`, label, note: tr('{date}부터', { date: monthDayWeek(first) }), icon: Repeat, run: (v, q) => putRepeat(v, rule, shift, first, q.from, q.to) }
  })
}
export function dateItems(query: string, due: boolean): Item[] {
  const today = localDate()
  const put = (text: string) => (v: EditorView, q: SuggestQuery): void => v.dispatch(v.state.tr.insertText(due ? `>${text}` : text, q.from, q.to).scrollIntoView())
  // id는 한국어 이름이다. 처음에 보일 줄을 고르고, 다른 언어의 화면에서도 한국어로 찾는 데 쓴다
  const day = (id: string, label: string, date: string): Item => ({ id, label, note: `${date} (${weekday(date)})`, icon: CalendarDays, run: put(date) })
  const near = (name: Msg, date: string): Item => day(original(name), tr(name), date)
  const list = [near(trLater('오늘'), today), near(trLater('내일'), addDays(today, 1)), near(trLater('모레'), addDays(today, 2)), ...(due ? [] : [near(trLater('어제'), addDays(today, -1))])]
  for (const plus of [0, 1]) DAYS.forEach((d, i) => {
    const date = thisWeek(i, plus)
    const on = { day: weekdayOf(date, 'long') }
    list.push(day(`${plus ? '다음' : '이번'} 주 ${d}요일`, plus ? tr('다음 주 {day}', on) : tr('이번 주 {day}', on), date))
  })
  list.push(near(trLater('일주일 뒤'), addDays(today, 7)), near(trLater('한 달 뒤'), addDays(today, 30)))
  if (!due) {
    const [y, m, d] = today.split('-') as [string, string, string]
    list.push({ id: 'time', label: tr('현재 시간'), note: clock(), icon: Clock, run: (v, q) => v.dispatch(v.state.tr.insertText(clock(), q.from, q.to)) })
    const written = lang() === 'ko' ? `${y}년 ${m}월 ${d}일` : fullDate(today)
    list.push({ id: 'written', label: tr('한글 날짜'), note: written, icon: CalendarDays, run: put(written) })
  }
  if (due) list.push(...repeatItems(query, today))
  // 날짜를 끝까지 쳤으면 더 고를 것이 없다. Enter는 줄바꿈으로 남긴다
  if (/^\d{4}-\d{2}-\d{2}$/.test(query)) return []
  const typed = /^(?:(\d{4})[-./])?(\d{1,2})[-./월](\d{1,2})일?$/.exec(query.replace(/\s/g, ''))
  if (typed) {
    const y = typed[1] ?? today.slice(0, 4)
    const date = `${y}-${typed[2]!.padStart(2, '0')}-${typed[3]!.padStart(2, '0')}`
    if (localDate(parseDate(date)) === date) return [day(date, friendlyDate(date), date)]
  }
  if (!query) {
    const first = due ? new Set(['오늘', '내일', '이번 주 금요일', '다음 주 월요일', '일주일 뒤', '반복:매일', '반복:평일마다skip', `반복:매주 ${dayOf(today)}`, `반복:매달 ${Number(today.slice(8))}일`]) : null
    return list.filter((x) => (first ? first.has(x.id) : /^(?:오늘|내일|어제|이번 주 [월금]|다음 주 월|time|written)/.test(x.id))).slice(0, 9)
  }
  return list
    .map((x) => ({ x, s: matchScore(query, x.label, `${x.id.startsWith('반복:') ? `${tr('반복')} 반복` : ''} ${lang() === 'ko' ? '' : x.id.replace(':', ' ')}`) }))
    .filter((r) => r.s !== null)
    .sort((a, b) => a.s! - b.s!)
    .map((r) => r.x)
    .slice(0, 8)
}

/** '@'로 고르는 것: 할 일 줄에서는 맡긴 적이 있는 사람을 날짜보다 먼저 보인다 */
export function atItems(query: string, people: readonly string[]): Item[] {
  const spaced = query.includes(' ')
  const dates = spaced ? [] : dateItems(query, false)
  // 이름을 끝까지 쳤으면 더 고를 것이 없다. Enter는 줄바꿈으로 남긴다
  if (people.includes(query.normalize('NFC'))) return []
  const found = people
    // '김 대리', '김대리', '김_대리' 가운데 무엇을 쳐도 찾는다
    .map((name) => ({ name, s: matchScore(personKey(query), personKey(name)) }))
    // 띄어 쓴 뒤의 글은 할 일일 수도 있으므로 앞에서부터 맞을 때만 보인다
    .filter((r) => r.s !== null && (!spaced || r.s <= 1))
    .sort((a, b) => a.s! - b.s!)
    .slice(0, 5)
  if (!found.length) return dates
  return [
    ...found.map(({ name }): Item => ({ id: `@${name}`, label: personLabel(name), group: tr('맡긴 사람'), icon: User, run: (v, q) => v.dispatch(v.state.tr.insertText(`@${name} `, q.from, q.to).scrollIntoView()) })),
    ...dates.map((d) => ({ ...d, group: tr('날짜') }))
  ]
}

// ── 기록 · 블록 · 태그 ──
export async function wikiItems(query: string, self?: string): Promise<Item[]> {
  const q = query.trim()
  const hits = (await api.entries.suggest(q, 11)).filter((e) => e.id !== self && e.title.trim() && !/[[\]]/.test(e.title)).slice(0, 10)
  const link = (title: string) => (v: EditorView, s: SuggestQuery): void => {
    const { state } = v
    // 뒤따르는 닫는 괄호를 함께 삼킨다
    const $to = state.doc.resolve(s.to)
    const rest = /^\]{1,2}/.exec($to.parent.textBetween($to.parentOffset, Math.min($to.parent.content.size, $to.parentOffset + 2), undefined, '\ufffc'))?.[0].length ?? 0
    v.dispatch(state.tr.replaceWith(s.from, s.to + rest, state.schema.nodes['wikiLink']!.create({ title })).scrollIntoView())
  }
  const items: Item[] = hits.map((e) => ({ id: e.id, label: e.title, note: friendlyDate(e.entryDate), icon: FileText, emoji: e.icon, run: link(e.title) }))
  if (q && !/[[\]]/.test(q) && !hits.some((e) => e.title.toLowerCase() === q.toLowerCase())) items.push({ id: '+new', label: tr("'{q}' 새 기록으로 잇기", { q }), note: tr('누르면 만들어집니다'), icon: FileText, run: link(q) })
  return items
}
export async function blockItems(query: string): Promise<Item[]> {
  if (query.trim().length < 2) return []
  const hits = await api.links.searchBlocks(query)
  return hits.map((b) => ({
    id: `${b.entryId}:${b.blockId}`,
    label: b.content.replace(/\s+/g, ' ').slice(0, 80),
    note: b.entryTitle || tr('제목 없음'),
    icon: Quote,
    run: (v, s) => v.dispatch(v.state.tr.replaceWith(s.from, s.to, v.state.schema.nodes['blockRef']!.create({ id: b.blockId })).scrollIntoView())
  }))
}
export async function tagItems(query: string, entryId?: string): Promise<Item[]> {
  const tags = await api.tags.list()
  const q = query.toLowerCase()
  const put = (name: string) => (v: EditorView, s: SuggestQuery): void => {
    v.dispatch(v.state.tr.insertText(`#${name} `, s.from, s.to).scrollIntoView())
    if (!entryId) return
    // 본문에 고른 태그는 기록의 태그에도 더한다
    const entry = queryClient.getQueryData<Entry | null>(['entry', entryId])
    if (entry && !entry.tags.some((t) => t.name === name.toLowerCase())) api.entries.update(entryId, { tags: [...entry.tags.map((t) => t.name), name.toLowerCase()] }).catch(toastError)
  }
  const projects: Item[] = projectChoices(queryClient.getQueryData<Project[]>(['projects']) ?? [], query, 5).map((c) => ({
    id: c.project.id, label: c.project.name, color: c.project.color, group: tr('프로젝트'), note: c.up ?? undefined, off: c.why,
    exact: (typed) => nameKey(c.project.name) === nameKey(typed) || c.mark === `#${typed}`,
    run: (v, s) => { if (c.mark) putProject(v, c.mark, s.from, s.to) }
  }))
  return projects.concat(tags
    .map((t) => ({ t, s: t.name === q ? -1 : matchScore(q, t.name) }))
    .filter((r) => r.s !== null)
    .sort((a, b) => a.s! - b.s! || (b.t.entryCount ?? 0) - (a.t.entryCount ?? 0))
    .slice(0, projects.length ? 5 : 8)
    .map(({ t }) => ({ id: t.id, label: t.name, group: projects.length ? tr('태그') : undefined, note: t.entryCount ? tr('기록 {n}개', { n: t.entryCount }) : undefined, icon: Hash, run: put(t.name) })))
}
