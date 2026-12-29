/** 시킨 일 하나: 글을 나누어 보내고, 답을 일마다 읽고 검사한다. 어디로 보내는지는 모른다 */
import { jsonrepair } from 'jsonrepair'
import { type AiPart, type AiResult, type AiRun, type AiTask, type AiText, taskLines } from '../../../shared/ai'
import { reportFacts } from '../../../shared/ai-brief'
import { type AiTone, offTone } from '../../../shared/ai-tone'
import { tr } from '../../../shared/i18n'
import { isDay } from '../../../shared/span'
import { scanLinks, scanWiki } from '../export/links'
import { brief, briefBatches } from './brief'
import { draftBatches, readDraft, writeDraft } from './draft'
import { joinMinutes, type Minutes, mergeMinutes, minutesBundles, readMinutes, writeMinutes } from './minutes'
import { bundles, joining, mend, type Piece, prompt, type Prompt, tokens } from './prompts'

/** 고른 말투를 지켰는지 세어 보이는 일 */
const TONED = new Set<AiRun['job']>(['summary', 'polish'])
/** 답이 원문만큼 긴 일은 읽는 자리를 줄인다 */
const LONG = new Set<AiRun['job']>(['polish', 'translate', 'table', 'custom', 'draft'])

export interface JobHost {
  /** 한 번에 읽는 길이(토큰) */
  room: number
  tone: AiTone
  today: string
  told(t: Omit<AiText, 'id'>): void
  send(p: Prompt, onText: (text: string, thinking: boolean) => void): Promise<{ text: string; cut: boolean }>
}
export async function runJob(r: Omit<AiRun, 'id'>, h: JobHost): Promise<AiResult> {
  const { room, tone } = h
  const o = { say: r.say?.trim() ?? '', today: h.today, tone }
  const most = Math.max(400, Math.floor((room - 600) * (LONG.has(r.job) ? 0.4 : 0.65)))
  if (r.job === 'digest') return runBrief(r.parts[0]!, most, h)
  const pieces = (): (AiPart & Piece)[][] => r.job === 'minutes' ? minutesBundles(r.parts, most) : r.job === 'draft' ? draftBatches(r.parts, most)
    : bundles(r.parts.filter((p) => p.text.trim()), most)
  const all: (AiPart & Piece)[][] = r.job === 'ask' ? [r.parts] : pieces()
  if (!all.length) throw new Error(tr('보낼 글이 없습니다.'))
  const sets = r.job === 'names' ? all.slice(0, 1) : all
  // 요약처럼 하나로 모아야 하는 일은 조각마다 한 뒤에 한 번 더 합친다
  const merge = sets.length > 1 && (r.job === 'summary' || r.job === 'ask' || r.job === 'minutes')
  const turns = sets.length + (merge ? 1 : 0)
  let turn = 0
  const ask = async (p: Prompt): Promise<{ text: string; cut: boolean }> => {
    turn++
    const now = turn
    h.told({ text: '', thinking: false, turn: now, turns })
    return h.send(p, (text, thinking) => h.told({ text, thinking, turn: now, turns }))
  }
  const got: string[] = []
  let cut = false
  for (const s of sets) {
    const a = await ask(prompt(r.job, s, o))
    got.push(s[0]!.of === 'code' ? a.text : unfence(a.text))
    cut ||= a.cut
  }
  const base = { cut, turns, lost: [] }
  const off = (text: string): { off?: number } => { const n = TONED.has(r.job) ? offTone(text, tone).length : 0; return n ? { off: n } : {} }
  if (r.job === 'tasks') {
    const tasks = readTasks(got)
    return { ...base, tasks, text: taskLines(tasks) }
  }
  if (r.job === 'minutes') {
    // 한 조각이라도 읽지 못하면 회의의 한 부분이 말없이 빠진다
    const read = got.map((a) => readMinutes(json(a)))
    if (read.some((x) => !x)) throw new Error(tr('답을 읽지 못했습니다. 다시 하거나 다른 모델을 골라 보세요.'))
    const listed = mergeMinutes(read as Minutes[])
    // 합친 답이 끊겼거나 합칠 것이 너무 길면 차례로 이은 것을 그대로 쓴다
    const a = merge && tokens(got.join('\n')) <= most ? await ask(joining(got, r.job, o.say, tone)) : null
    const { minutes, restored } = joinMinutes(listed, a && !a.cut ? readMinutes(json(a.text)) : null)
    return { ...base, ...writeMinutes(minutes, r.parts), ...(restored && { restored }) }
  }
  if (r.job === 'draft') {
    const read = got.map((a, i) => readDraft(sets[i]!, json<{ items?: unknown }>(a)))
    if (read.some((x) => !x)) throw new Error(tr('답을 읽지 못했습니다. 다시 하거나 다른 모델을 골라 보세요.'))
    return { ...base, ...writeDraft(r.parts, read.flatMap((x) => x!)) }
  }
  if (r.job === 'names') {
    const n = json<{ titles?: unknown[]; tags?: unknown[] }>(got[0]!)
    const line = (v: unknown[] | undefined, most2: number): string[] => [...new Set((v ?? []).filter((x): x is string => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x && x.length <= most2))]
    const titles = line(n?.titles, 200).slice(0, 5)
    const tags = line(n?.tags, 50).map((x) => x.replace(/^#/, '').replace(/[\s,]+/g, '_')).filter(Boolean).slice(0, 8)
    if (!titles.length && !tags.length) throw new Error(tr('답을 읽지 못했습니다. 다시 하거나 다른 모델을 골라 보세요.'))
    return { ...base, titles, tags, text: titles[0] ?? '' }
  }
  if (merge) {
    const a = await ask(joining(got, r.job, o.say, tone))
    return { ...base, text: unfence(a.text), cut: cut || a.cut, ...off(a.text) }
  }
  const text = mend(got.map((t, i) => ({ ...sets[i]![0]!, text: t })))
  if (!text.trim()) throw new Error(tr('서버가 빈 답을 보냈습니다. 다시 하거나 다른 모델을 골라 보세요.'))
  return { ...base, text, lost: r.job === 'polish' || r.job === 'translate' ? lost(r.parts.map((p) => p.text).join('\n\n'), text) : [], ...off(text) }
}

/** 보고서 맨 앞의 요약. 보고서의 글은 고치지 않고 요약 줄과 근거의 번호만 받는다 */
async function runBrief(report: AiPart, most: number, h: JobHost): Promise<AiResult> {
  const facts = reportFacts(report.text)
  const sets = briefBatches(facts, most)
  if (!sets.length) throw new Error(tr('요약할 내용이 없습니다.'))
  const turns = sets.length + (sets.length > 1 ? 1 : 0)
  let turn = 0
  const got = await brief(facts, sets, async (text, again) => {
    const now = ++turn
    h.told({ text: '', thinking: false, turn: now, turns })
    const p = prompt('digest', [{ title: report.title, text }], { say: again ? 'again' : '', today: h.today, tone: h.tone })
    // 답은 번호가 든 JSON이라 흘려 보이지 않는다
    const a = await h.send(p, (_, thinking) => h.told({ text: '', thinking, turn: now, turns }))
    return { v: json(a.text), cut: a.cut }
  })
  if (!got) throw new Error(tr('답을 읽지 못했습니다. 다시 하거나 다른 모델을 골라 보세요.'))
  const text = got.lines.map((l) => `- ${l.text}`).join('\n')
  const off = offTone(text, h.tone).length
  return { text, brief: got.lines, dropped: got.dropped, cut: got.cut, turns, lost: [], ...(off && { off }) }
}

/** 모양이 조금 틀린 JSON도 고쳐 읽는다. 앞뒤에 붙인 말은 버린다 */
export function json<T extends object>(text: string): T | null {
  const from = text.search(/[{[]/)
  if (from < 0) return null
  const rest = text.slice(from)
  const closed = (t: string): string => t.slice(0, Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')) + 1)
  const read = (t: string, mended: boolean): T | null => {
    try {
      const v: unknown = JSON.parse(mended ? jsonrepair(t) : t)
      return v && typeof v === 'object' ? (v as T) : null
    } catch {
      return null
    }
  }
  // 먼저 그대로 읽는다. 글 안에 든 ```는 답의 일부다
  const whole = read(rest, false) ?? read(closed(rest), false)
  if (whole) return whole
  // 고쳐 읽을 때만 뒤에 붙인 코드 울타리를 뗀다. 글 안의 줄바꿈은 \n으로 적히므로 줄 앞의 ```만 울타리다
  const body = rest.replace(/^[ \t]*```[\s\S]*$/m, '')
  return read(body, true) ?? read(closed(body), true)
}
/** 답을 통째로 코드 블록에 넣어 보내는 모델이 있다 */
export function unfence(text: string): string {
  const m = /^```(?:markdown|md|json)?[ \t]*\n([\s\S]*?)\n```\s*$/.exec(text.trim())
  return m && !/^```/m.test(m[1]!) ? m[1]! : text.trim()
}
function readTasks(answers: readonly string[]): AiTask[] {
  const out = new Map<string, AiTask>()
  let read = false
  for (const a of answers) {
    const v = json<{ tasks?: unknown } | unknown[]>(a)
    const list = Array.isArray(v) ? v : v?.tasks
    if (!Array.isArray(list)) continue
    read = true
    for (const x of list as (Partial<Record<keyof AiTask, unknown>> | null)[]) {
      const name = typeof x?.name === 'string' ? x.name.replace(/\s+/g, ' ').replace(/^[-*\s]*(?:\[[ xX]?\]\s*)?/, '').trim() : ''
      if (name && !out.has(name)) out.set(name, { name, due: isDay(x!.due) ? x!.due : null })
    }
  }
  if (!read) throw new Error(tr('답을 읽지 못했습니다. 다시 하거나 다른 모델을 골라 보세요.'))
  return [...out.values()]
}
/** 고친 글에서 빠진 링크, 그림, 기록 링크 */
export function lost(from: string, to: string): string[] {
  const of = (md: string): string[] => [...scanLinks(md).map((l) => l.dest), ...scanWiki(md).map((w) => `[[${w.inner}]]`)]
  const left = new Set(of(to))
  return [...new Set(of(from))].filter((x) => !left.has(x))
}
