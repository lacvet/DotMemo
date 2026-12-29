/** 회의록: 나눠 보내기, 답 읽기, 근거 시각을 검사해 Markdown으로 만들기. 시킬 말은 prompts.ts */
import type { AiPart } from '../../../shared/ai'
import { tr } from '../../../shared/i18n'
import { MEETING_BODY } from '../../../shared/meeting'
import { isDay } from '../../../shared/span'
import { personKey, personLabel, personName } from '../../../shared/task-time'
import { bundles, type Piece, tokens } from './prompts'

/** 내가 적은 글이 짧으면 조각마다 함께 보낸다. 길면 받아쓴 글 앞에 두고 함께 나눈다 */
export function minutesBundles(parts: readonly AiPart[], most: number): (AiPart & Piece)[][] {
  const mine = parts.filter((p) => !p.said && p.text.trim())
  const said = parts.filter((p) => p.said && p.text.trim())
  if (!said.length) return []
  const own = mine.reduce((n, p) => n + tokens(p.text) + 40, 0)
  return own <= most / 3 ? bundles(said, most - own).map((b) => [...mine, ...b]) : bundles([...mine, ...said], most)
}

export interface Item { text: string; at: string }
export interface Todo extends Item { owner: string | null; due: string | null }
export interface Minutes { discussion: Item[]; decisions: Item[]; tasks: Todo[] }

const MARK = /(?:\d+\/)?(?:\d+:)?\d{1,3}:\d{2}/
const TRAILING_MARK = new RegExp(`\\s*[([]\\s*(${MARK.source})\\s*[)\\]]\\s*$`)
/** 한 줄로 다듬는다. 모델이 붙인 제목 표시, 글머리, 체크 상자를 뗀다. '#3'처럼 붙여 쓴 것은 글이다 */
const oneLine = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().replace(/^(?:(?:#{1,6}|>|[-*+])\s+)*(?:\[[ xX]?\]\s+)?/, '') : ''
/** 끝에 옮겨 적은 근거 시각은 앱이 다시 다므로 뗀다. 그 항목의 근거와 다른 시각은 말한 내용이라 둔다 */
function noEcho(text: string, at: string): string {
  const own = MARK.exec(at)?.[0]
  let out = text
  for (let m = TRAILING_MARK.exec(out); m && own && secondsOf(m[1]!) === secondsOf(own); m = TRAILING_MARK.exec(out)) out = out.slice(0, m.index).trim()
  return out
}
/** 할 일 줄의 끝은 앱이 적는다. 이름에 든 '@'와 '>날짜'가 담당이나 기한으로 읽히지 않게 한다 */
const taskName = (v: unknown): string => oneLine(v).replace(/(^|\s)@(?=\p{L})/gu, '$1').replace(/\s*>\d{4}-\d{2}-\d{2}/g, '').trim()

/** 모양이 아니면 null */
export function readMinutes(v: object | null): Minutes | null {
  const o = v as Partial<Record<keyof Minutes, unknown>> | null
  if (!o || !(Array.isArray(o.discussion) || Array.isArray(o.decisions) || Array.isArray(o.tasks))) return null
  type Row = Record<string, unknown>
  const rows = (list: unknown): Row[] => (Array.isArray(list) ? list.filter((x): x is Row => !!x && typeof x === 'object') : [])
  const at = (x: Row): string => String(x['at'] ?? '')
  const items = (list: unknown): Item[] => rows(list).flatMap((x) => {
    const text = noEcho(oneLine(x['text']), at(x))
    return text ? [{ text, at: at(x) }] : []
  })
  return {
    discussion: items(o.discussion),
    decisions: items(o.decisions),
    tasks: rows(o.tasks).flatMap((x) => {
      const text = noEcho(taskName(x['name']), at(x))
      const owner = typeof x['owner'] === 'string' ? x['owner'].trim() : null
      return text ? [{ text, at: at(x), owner, due: isDay(x['due']) ? x['due'] : null }] : []
    })
  }
}

const same = (text: string): string => text.toLowerCase().replace(/[\s.。]+/g, '')
const once = <T extends Item>(list: T[], key: (x: T) => string = (x) => same(x.text)): T[] => {
  const seen = new Set<string>()
  return list.filter((x) => { const k = key(x); return !seen.has(k) && !!seen.add(k) })
}
/** 이름이 같아도 담당이나 기한이 다르면 다른 할 일이다 */
const sameTask = (t: Todo): string => `${same(t.text)}\n${personKey(t.owner ?? '')}\n${t.due ?? ''}`
/** 조각마다 받은 것을 차례로 모은다. 같은 말은 한 번만 */
export const mergeMinutes = (list: readonly Minutes[]): Minutes => ({
  discussion: once(list.flatMap((m) => m.discussion)),
  decisions: once(list.flatMap((m) => m.decisions)),
  tasks: once(list.flatMap((m) => m.tasks), sameTask)
})
/**
 * 합친 답에서는 논의만 쓴다. 결정과 할 일은 조각에서 뽑은 것을 그대로 두어, 합치다가 빠지거나 담당과 기한이 바뀌지 않게 한다.
 * restored: 합친 답에 결정이나 할 일이 더 적었다
 */
export function joinMinutes(pieces: Minutes, merged: Minutes | null): { minutes: Minutes; restored: boolean } {
  if (!merged) return { minutes: pieces, restored: false }
  const one = mergeMinutes([merged])
  return {
    minutes: { ...pieces, discussion: one.discussion.length ? one.discussion : pieces.discussion },
    restored: one.decisions.length < pieces.decisions.length || one.tasks.length < pieces.tasks.length
  }
}

/** 이름 뒤에 붙을 수 있는 말. 호칭과 조사다 */
const AFTER = '(?:님|씨)?(?:께서|에게서|한테서|에게|한테|께|이랑|랑|하고|으로|로|부터|까지|이|가|은|는|을|를|의|도|만|과|와)*(?![\\p{L}\\p{N}])'
/** 일본어와 중국어는 띄어 쓰지 않아 뒤의 호칭과 조사까지만 본다 */
const AFTER_CJK = '(?:さん|さま|様|君|くん|氏|が|は|に|を|の|と|も|(?![\\p{L}\\p{N}]))'
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const HONORIFIC = /\s*(?:님|씨)$/
/** 원문에 그 이름이 낱말로 있으면 'word', 다른 말의 한 부분으로만 있으면 'part'. '이 대리점'의 '이 대리'는 'part'다 */
function written(source: string, name: string): 'word' | 'part' | null {
  const letters = [...name.normalize('NFC').toLowerCase().replace(/^@/, '').replace(HONORIFIC, '').replace(/[\s_]+/g, '')]
  if (!letters.length) return null
  const body = letters.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s_]*')
  if (!new RegExp(body, 'u').test(source)) return null
  const whole = CJK.test(name) ? `${body}${AFTER_CJK}` : `(?<![\\p{L}\\p{N}])${body}${AFTER}`
  return new RegExp(whole, 'u').test(source) ? 'word' : 'part'
}
/** '03:15'와 '3:15'는 같은 때다 */
function secondsOf(mark: string): string {
  const [rec, clock] = mark.includes('/') ? mark.split('/') as [string, string] : ['', mark]
  return `${rec}/${clock.split(':').reduce((n, x) => n * 60 + Number(x), 0)}`
}
/** 답과 같은 제목을 가진 회의록. unsure는 근거 시각이 받아쓴 글에 없는 줄의 수 */
export function writeMinutes(m: Minutes, parts: readonly AiPart[]): { text: string; unsure: number } {
  const marks = new Map<string, string>()
  for (const p of parts.filter((x) => x.said))
    for (const [, mark] of p.text.matchAll(new RegExp(`^\\[(${MARK.source})\\]`, 'gm'))) marks.set(secondsOf(mark!), mark!)
  // 담당은 원문에 적혔거나 말한 이름만 적는다
  const source = parts.map((p) => p.text).join('\n').normalize('NFC').toLowerCase()
  let unsure = 0
  const proof = (at: string): string => {
    const found = MARK.exec(at)?.[0]
    const mark = found && marks.get(secondsOf(found))
    if (mark) return `(${mark})`
    unsure++
    return `(${tr('근거 확인 필요')})`
  }
  const owner = (name: string | null): string => {
    const found = name ? written(source, name) : null
    const person = found && personName(name!.replace(HONORIFIC, ''))
    if (!person) return ''
    return found === 'word' ? ` @${person}` : ` (${tr('담당 확인 필요: {name}', { name: personLabel(person) })})`
  }
  const lines = [
    m.discussion.map((x) => `- ${x.text} ${proof(x.at)}`),
    m.decisions.map((x) => `- ${x.text} ${proof(x.at)}`),
    m.tasks.map((x) => `- [ ] ${x.text} ${proof(x.at)}${owner(x.owner)}${x.due ? ` >${x.due}` : ''}`)
  ]
  // 새 회의의 제목과 같아야 '정한 것'과 '할 일' 화면에 모인다
  const heads = tr(MEETING_BODY).split('\n').filter((l) => l.startsWith('## '))
  return { text: heads.map((h, i) => `${h}\n\n${lines[i]!.length ? lines[i]!.join('\n') : `- ${tr('없음')}`}`).join('\n\n'), unsure }
}
