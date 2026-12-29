/** AI 서버로 글을 정리한다. 사용자가 누를 때만 보내고, 결과는 화면에 돌려줄 뿐 기록을 고치지 않는다 */
import { aiOff } from './skip'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { jsonrepair } from 'jsonrepair'
import {
  addressRule, type AiAddress, type AiCheck, type AiModel, type AiPart, type AiPicked, type AiResult, type AiRun, type AiSetup, type AiState, type AiTask,
  type AiText, type DraftSpan, readAddress, readSkipTags,
  skipsTag, taskLines
} from '../../../shared/ai'
import type { AiFound, AiPlanResult, AiTalkResult, AiTalkRun, AiTurn } from '../../../shared/ai-talk'
import type { CompanyRules } from '../../../shared/company'
import type { ShotText } from '../../../shared/tools/capture'
import { tr } from '../../../shared/i18n'
import { isDay } from '../../../shared/span'
import { AI_TONE, offTone, readTone } from '../../../shared/ai-tone'
import { localDate } from '../../../shared/text'
import type { Core } from '../../core'
import { scanLinks, scanWiki } from '../export/links'
import type { PictureRead } from '../file-search/ocr'
import { checkServer } from './check'
import type { Sealer } from '../sealer'
import { chat, embed, listModels, type Target } from './client'
import { draftBatches, draftFacts, readDraft, writeDraft } from './draft'
import { joinMinutes, type Minutes, mergeMinutes, minutesBundles, readMinutes, writeMinutes } from './minutes'
import { bundles, joining, mend, type Piece, prompt, type Prompt, tokens, words } from './prompts'
import { excerpts } from './find'
import { plan } from './plan'
import { saidOf } from './said'
import { lookUp, talk, type TalkHost } from './talk'

export interface AiHost {
  /** 주소, 모델, 감싼 키를 두는 파일. 데이터 폴더 밖이라 백업과 맞추기에 들지 않는다 */
  file: string
  rules(): CompanyRules
  sealer: Sealer
  told(t: AiText): void
  today?(): string
  /** 그림의 글자를 이 컴퓨터에서 읽는다 */
  readPicture?(picture: Uint8Array, stopped: () => boolean): Promise<PictureRead | null>
}
interface Kept { url: string; model: string; room: number | null; quick: boolean; outside: boolean; key: string | null }

/** 서버가 길이를 알려 주지 않을 때 */
const ROOM = 8192
/** 답이 원문만큼 긴 일은 읽는 자리를 줄인다 */
/** 고른 말투를 지켰는지 세어 보이는 일 */
const TONED = new Set<AiRun['job']>(['summary', 'digest', 'polish'])
const LONG = new Set<AiRun['job']>(['polish', 'translate', 'table', 'custom', 'draft'])

export class Ai {
  private kept: Promise<Kept | null> | undefined
  private live = new Map<string, AbortController>()
  constructor(private core: Core, private host: AiHost) {}

  private read(): Promise<Kept | null> {
    return (this.kept ??= readFile(this.host.file, 'utf8').then((t) => {
      const k = JSON.parse(t) as Partial<Kept>
      return typeof k.url === 'string' && typeof k.model === 'string'
        ? { url: k.url, model: k.model, room: Number(k.room) || null, quick: k.quick !== false, outside: k.outside === true, key: typeof k.key === 'string' ? k.key : null } : null
    }).catch(() => null))
  }
  private why(): string | null {
    return aiOff(this.host.rules())
  }
  /** 저장한 주소라도 그동안 회사 정책이 바뀌었을 수 있어 쓸 때마다 본다 */
  private allowed(url: string, outside: boolean): AiAddress {
    const no = this.why()
    if (no) throw new Error(no)
    const at = readAddress(url)
    if (!at) throw new Error(tr('주소를 읽을 수 없습니다. http://서버:8000 처럼 적으세요.'))
    const rule = addressRule(at, this.host.rules())
    if (rule === 'no') throw new Error(tr('사내 모드나 회사 정책이 이 주소를 막습니다. 설정 → 사내 모드의 ‘사내 주소’를 확인하세요.'))
    if (rule === 'ask' && !outside) throw new Error(tr('회사 밖일 수 있는 주소입니다. 확인한 뒤에 이으세요.'))
    return at
  }
  async state(): Promise<AiState> {
    const k = await this.read()
    const blocked = this.why()
    return { on: !!k && !blocked, url: k?.url ?? '', model: k?.model ?? '', room: k?.room ?? null, quick: k?.quick ?? true, outside: k?.outside ?? false, hasKey: !!k?.key, blocked }
  }
  private async secret(k: Kept | null): Promise<string | null> {
    if (!k?.key) return null
    try {
      return await this.host.sealer.open(Buffer.from(k.key, 'base64'))
    } catch {
      throw new Error(tr('보관한 API 키를 풀지 못했습니다. 설정 → AI에서 키를 다시 넣으세요.'))
    }
  }

  /** 두었던 키는 두었던 서버에만 보낸다. 주소를 바꾸면 새로 받는다 */
  private async keyFor(at: AiAddress): Promise<string | null> {
    const k = await this.read()
    return k && readAddress(k.url)?.base === at.base ? this.secret(k) : null
  }
  async models(url: string, key?: string, outside = false): Promise<AiModel[]> {
    const at = this.allowed(url, outside)
    return listModels({ at, key: key === undefined ? await this.keyFor(at) : key.trim() || null }, AbortSignal.timeout(20_000))
  }
  async save(o: AiSetup): Promise<AiState> {
    const at = this.allowed(o.url, !!o.outside)
    const old = await this.read()
    let key = old && readAddress(old.url)?.base === at.base ? old.key : null
    if (o.key !== undefined) {
      const plain = o.key.trim()
      if (plain && !(await this.host.sealer.available())) throw new Error(tr('이 컴퓨터에서는 키를 암호로 보관할 수 없어 저장하지 않았습니다.'))
      key = plain ? (await this.host.sealer.seal(plain)).toString('base64') : null
    }
    const next: Kept = { url: at.base, model: o.model, room: o.room, quick: o.quick, outside: !!o.outside, key }
    await mkdir(dirname(this.host.file), { recursive: true })
    await writeFile(`${this.host.file}.tmp`, JSON.stringify(next), { mode: 0o600 })
    await rename(`${this.host.file}.tmp`, this.host.file)
    this.kept = Promise.resolve(next)
    return this.state()
  }
  async forget(): Promise<AiState> {
    this.stopAll()
    await rm(this.host.file, { force: true })
    this.kept = Promise.resolve(null)
    return this.state()
  }

  private skip(): string[] {
    return readSkipTags(this.core.settings.get('v5_ai_skip_tags', ''))
  }
  pick(ids: string[]): AiPicked {
    const skip = this.skip()
    const found = ids.flatMap((id) => {
      const e = this.core.entries.get(id)
      return e && !e.deletedAt && !skipsTag(e.tags.map((t) => t.name), skip) ? [e] : []
    })
    const said = found.flatMap((e) => saidOf(this.core, e) ?? [])
    const parts = found.map((e) => ({ entryId: e.id, title: e.title, text: e.content, date: e.entryDate }))
    return { parts, skipped: ids.length - found.length, ...(said.length && { said }) }
  }

  draft(span: DraftSpan, date: string): AiPart[] {
    return draftFacts(this.core, span === 'week' ? 'week' : 'day', date, this.host.today?.() ?? localDate())
  }

  private async target(): Promise<{ t: Target; k: Kept }> {
    const k = await this.read()
    if (!k) throw new Error(tr('AI 서버를 아직 잇지 않았습니다. 설정 → AI에서 주소를 넣으세요.'))
    return { t: { at: this.allowed(k.url, k.outside), key: await this.secret(k) }, k }
  }
  private async live1<T>(id: string, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    this.live.get(id)?.abort()
    const c = new AbortController()
    this.live.set(id, c)
    try {
      return await work(c.signal)
    } finally {
      if (this.live.get(id) === c) this.live.delete(id)
    }
  }
  stop(id: string): void { this.live.get(id)?.abort() }
  stopAll(): void { for (const c of this.live.values()) c.abort() }

  find(id: string, question: string): Promise<AiPicked> {
    return this.live1(id, async (signal) => {
      const { t, k } = await this.target()
      const r = await chat(t, { ...words(question), model: k.model, quick: k.quick }, signal, () => {})
      const list = (json<{ words?: unknown }>(r.text)?.words as unknown[] | undefined)?.filter((w): w is string => typeof w === 'string') ?? []
      return excerpts(this.core, question, list, this.skip(), Math.floor((k.room ?? ROOM) * 0.6))
    })
  }

  private async talking(signal: AbortSignal): Promise<TalkHost> {
    const { t, k } = await this.target()
    return {
      core: this.core, skip: this.skip(), room: k.room ?? ROOM, today: this.host.today?.() ?? localDate(), json, unfence,
      send: (p, onText = () => {}) => chat(t, { ...p, model: k.model, quick: k.quick }, signal, onText)
    }
  }
  check(id: string): Promise<AiCheck> {
    return this.live1(id, async (signal) => {
      const { t } = await this.target()
      return checkServer((await this.talking(signal)).send, {
        models: async () => (await listModels(t, signal)).map((m) => m.id), embed: (model, texts) => embed(t, model, texts, signal)
      })
    })
  }
  lookUp(id: string, question: string, before: AiTurn[]): Promise<AiFound> {
    return this.live1(id, async (signal) => lookUp(await this.talking(signal), question, before))
  }
  plan(id: string, text: string): Promise<AiPlanResult> {
    return this.live1(id, async (signal) => plan(await this.talking(signal), text))
  }
  /** 잇지 않았으면 읽지 않는다. 멈추기와 잠금은 다른 일처럼 stop이 한다 */
  readPicture(id: string, picture: Uint8Array): Promise<ShotText | null> {
    return this.live1(id, async (signal) => {
      await this.target()
      if (!(picture instanceof Uint8Array) || !this.host.readPicture) throw new Error(tr('허용되지 않은 호출입니다.'))
      const got = await this.host.readPicture(picture, () => signal.aborted)
      if (!got || signal.aborted) return null
      const text = got.lines.map((l) => l.text).join('\n')
      return { state: text ? 'ok' : got.state === 'empty' || got.state === 'big' ? got.state : 'failed', text, cut: got.cut }
    })
  }
  talk(r: AiTalkRun): Promise<AiTalkResult> {
    return this.live1(r.id, async (signal) =>
      talk(await this.talking(signal), r, (text, thinking) => this.host.told({ id: r.id, text, thinking, turn: 1, turns: 1 })))
  }

  run(r: AiRun): Promise<AiResult> {
    return this.live1(r.id, async (signal) => {
      const { t, k } = await this.target()
      const room = k.room ?? ROOM
      const tone = readTone(this.core.settings.get(AI_TONE, ''))
      const o = { say: r.say?.trim() ?? '', today: this.host.today?.() ?? localDate(), tone }
      const most = Math.max(400, Math.floor((room - 600) * (LONG.has(r.job) ? 0.4 : 0.65)))
      const pieces = (): (AiPart & Piece)[][] => r.job === 'minutes' ? minutesBundles(r.parts, most) : r.job === 'draft' ? draftBatches(r.parts, most)
        : bundles(r.parts.filter((p) => p.text.trim()), most)
      const all: (AiPart & Piece)[][] = r.job === 'ask' ? [r.parts] : pieces()
      if (!all.length) throw new Error(tr('보낼 글이 없습니다.'))
      const sets = r.job === 'names' ? all.slice(0, 1) : all
      // 요약처럼 하나로 모아야 하는 일은 조각마다 한 뒤에 한 번 더 합친다
      const merge = sets.length > 1 && (r.job === 'summary' || r.job === 'digest' || r.job === 'ask' || r.job === 'minutes')
      const turns = sets.length + (merge ? 1 : 0)
      let turn = 0
      const ask = async (p: Prompt): Promise<{ text: string; cut: boolean }> => {
        turn++
        const now = turn
        this.host.told({ id: r.id, text: '', thinking: false, turn: now, turns })
        return chat(t, { ...p, model: k.model, quick: k.quick }, signal, (text, thinking) => this.host.told({ id: r.id, text, thinking, turn: now, turns }))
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
    })
  }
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
