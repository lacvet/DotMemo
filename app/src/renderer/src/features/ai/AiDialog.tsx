/** ‘AI로 정리’ 창: 무엇을 어디로 보내는지 보이고 → 시킬 일을 고르고 → 답을 보고 → 넣는다. 누르기 전에는 보내지도, 기록을 고치지도 않는다 */
import { AI_LINKS } from '../../../../shared/agent-guide'
import { CheckCheck, Copy, FileText, Languages, ListTodo, type LucideIcon, Mic, Send, SquarePen, Table, Tag, X } from 'lucide-react'
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { type AiJob, type AiPart, type AiResult, type AiState, type DraftSpan, readAddress, readPrompts } from '../../../../shared/ai'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { api } from '../../lib/api'
import { saveSetting } from '../../lib/platform'
import { useSettings } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toast, toastError } from '../../lib/toast'
import { Button, Input, prompt, Segmented, Select } from '../../ui'
import { flushEditors, type Held, holdEditor } from '../editor'
import { checkText } from '../privacy'
import { Frame } from '../settings/parts'
import { type AiAsk, lookFrom } from '.'
import { AskPane } from './AskPane'
import { briefSource, type Proof, type ShownBrief, shownBrief } from './brief'
import { useBrief } from './kept'
import { outgoing } from './outgoing'
import { Paste } from './Paste'
import { Result } from './Result'
import { useAiWork, type AiWork } from './run'
import s from './ai.module.css'
import b from './brief.module.css'

const JOBS: { job: AiJob; label: Msg; note: Msg; icon: LucideIcon }[] = [
  { job: 'summary', label: trLater('요약'), note: trLater('한 문장과 중요한 것 몇 줄'), icon: FileText },
  { job: 'tasks', label: trLater('할 일 뽑기'), note: trLater('기한까지 찾아 체크리스트로'), icon: ListTodo },
  { job: 'polish', label: trLater('글 다듬기'), note: trLater('맞춤법과 어색한 문장을 고칩니다. 바뀐 곳을 보고 넣습니다'), icon: CheckCheck },
  { job: 'table', label: trLater('표로 정리'), note: trLater('흩어진 내용을 표 하나로'), icon: Table },
  { job: 'names', label: trLater('제목과 태그 짓기'), note: trLater('내용에 맞는 이름을 몇 개 제안합니다'), icon: Tag }
]
/** 모델에게는 영어 이름으로 시킨다 */
const LANGS: { value: string; label: Msg }[] = [
  { value: 'English', label: trLater('영어') }, { value: 'Korean', label: trLater('한국어') }, { value: 'Japanese', label: trLater('일본어') },
  { value: 'Simplified Chinese', label: trLater('중국어(간체)') }, { value: 'Vietnamese', label: trLater('베트남어') }
]
/** masked: 개인정보로 보이는 번호를 가리고 보냈다 */
export interface Done { job: AiJob; say?: string; parts: AiPart[]; result: AiResult; masked: boolean; brief?: ShownBrief }
/** 한 번 시킨 것 */
interface Asked { job: AiJob; say?: string; parts: AiPart[]; masked: boolean; proof?: Proof }

export default function AiDialog({ ask, onClose }: { ask: AiAsk; onClose: () => void }): ReactElement {
  const { data: state } = useQuery({ queryKey: ['ai'], queryFn: () => api.ai.state() })
  const work = useAiWork()
  const title = 'ask' in ask ? tr('기록에 묻기') : tr('AI로 정리')
  if (state && (state.blocked || (!state.on && 'ask' in ask))) return <Frame title={title} onClose={onClose} width={560}><NotYet state={state} /></Frame>
  if (!state) return <Frame title={title} onClose={onClose} width={640}>{null}</Frame>
  if ('ask' in ask) return <AskPane state={state} work={work} title={title} onClose={onClose} />
  return <Jobs ask={ask} state={state} work={work} title={title} onClose={onClose} />
}

function NotYet({ state }: { state: AiState }): ReactElement {
  return (
    <div className={s.notYet}>
      <p>{state.blocked ?? tr('회사에 있는 AI 서버(vLLM)를 이으면 기록을 요약하고, 할 일을 뽑고, 글을 다듬고, 기록에 물어볼 수 있습니다. 아직 이은 서버가 없습니다.')}</p>
      {!state.blocked && <Button variant="primary" autoFocus onClick={() => useUi.getState().showDialog('settings', 'ai')}>{tr('AI 서버 잇기')}</Button>}
    </div>
  )
}
export const Where = ({ state, children }: { state: AiState; children?: ReactNode }): ReactElement => (
  <span className={s.where}>{children}{children && ' · '}{tr('보내는 곳: {host}, {model}', { host: readAddress(state.url)?.host ?? state.url, model: state.model.split('/').at(-1)! })}</span>
)

/** 흘러오는 답. 서식은 다 받은 뒤에 입힌다 */
export function Going({ work, parts }: { work: AiWork; parts?: ReactNode }): ReactElement | null {
  const g = work.going
  if (!g) return null
  const now = g.finding ? tr('기록에서 찾는 중…') : g.thinking ? tr('생각하는 중…') : g.text ? tr('쓰는 중…') : tr('답을 기다리는 중…')
  return (
    <div className={s.going}>
      <div className={s.goingHead} role="status"><i className={s.pulse} />{now}{g.turns > 1 && <span className={s.muted}>{tr('{all}번 가운데 {n}번째', { all: g.turns, n: g.turn })}</span>}</div>
      {parts}
      {g.text && <div className={s.stream} aria-hidden>{g.text}</div>}
    </div>
  )
}

function Jobs({ ask, state, work, title, onClose }: { ask: Exclude<AiAsk, { ask: true }>; state: AiState; work: AiWork; title: string; onClose: () => void }): ReactElement {
  const settings = useSettings()
  const entryId = 'entryId' in ask ? ask.entryId : null
  const [held, setHeld] = useState<Held | null>(null)
  const [source, setSource] = useState<AiPart | null>(null)
  /** 녹음을 받아쓴 글. 있으면 회의록을 쓸 수 있다 */
  const [said, setSaid] = useState<AiPart[]>([])
  const [skipped, setSkipped] = useState(false)
  const [part, setPart] = useState<'picked' | 'whole'>('picked')
  const [to, setTo] = useState('English')
  const [say, setSay] = useState('')
  const [done, setDone] = useState<Done | null>(null)
  /** 초안을 보냈으면 무엇을 보냈는지 */
  const [gathered, setGathered] = useState('')
  /** 서버로 보낼지, 복사해서 Claude나 Codex에 직접 시킬지 */
  const [by, setBy] = useState<'server' | 'copy'>(state.on && !('report' in ask && ask.copy) ? 'server' : 'copy')
  /** 복사해 준 뒤 답을 기다리는 일 */
  const [waiting, setWaiting] = useState<(Asked & { sheet: string }) | null>(null)
  const [wrong, setWrong] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const prompts = readPrompts(settings['v5_ai_prompts'])
  /** 메뉴에서 바로 복사하러 왔을 때 한 번만 시킨다 */
  const first = useRef<(() => void) | null>(null)
  useEffect(() => {
    const load = async (): Promise<void> => {
      if ('report' in ask) {
        const text = await ask.report.make({ forAi: true })
        setSource({ title: ask.report.title, text })
        const { kept } = useBrief.getState()
        useBrief.setState({ kept: null })
        if (kept && !ask.copy && kept.done.parts[0]!.title === ask.report.title) {
          if (kept.text === text) return setDone(kept.done)
          toast(tr('그동안 보고서가 바뀌었습니다. 다시 요약하세요.'))
        }
        if (ask.copy) first.current?.()
        return
      }
      const h = await holdEditor(ask.entryId)
      await flushEditors()
      const { parts, skipped: n, said: heard = [] } = await api.ai.pick([ask.entryId])
      setSaid(heard)
      setSkipped(n > 0)
      setHeld(h)
      setPart(h?.picked ? 'picked' : 'whole')
      setSource(parts[0] ?? null)
    }
    void load().catch(toastError)
  }, [ask])
  const text = held?.picked && part === 'picked' ? held.picked : source?.text ?? ''
  const send = async (job: AiJob, heading: string, sent: AiPart[], told?: string, proof?: Proof): Promise<void> => {
    const out = await outgoing(sent, (texts) => checkText(heading, texts, by === 'copy' ? '복사' : '보내기'))
    if (!out) return
    setDone(null)
    const asked: Asked = { job, say: told, proof, ...out }
    if (by === 'copy') {
      const sheet = await api.ai.sheet({ job, parts: out.parts, say: told })
      setWrong(null)
      await api.clipboard.write({ text: sheet })
      return setWaiting({ ...asked, sheet })
    }
    const result = await work.run({ job, parts: out.parts, say: told })
    if (result) await finish(asked, result)
  }
  const copySheet = async (sheet: string): Promise<void> => {
    await api.clipboard.write({ text: sheet })
    toast(tr('지시와 글을 복사했습니다.'))
  }
  const finish = async ({ proof, ...asked }: Asked, result: AiResult): Promise<void> => {
    const brief = result.brief && proof && 'report' in ask ? await shownBrief(ask.report, result.brief, proof) : undefined
    setDone({ ...asked, result, ...(brief && { brief }) })
    setWaiting(null)
  }
  const read = async (answer: string): Promise<void> => {
    if (!waiting) return
    setReading(true)
    setWrong(null)
    try {
      const { sheet: _, ...asked } = waiting
      await finish(asked, await api.ai.readSheet({ job: asked.job, parts: asked.parts, say: asked.say }, answer))
    } catch (e) {
      setWrong(e instanceof Error ? e.message : String(e))
    } finally {
      setReading(false)
    }
  }
  const go = async (job: AiJob, told?: string): Promise<void> => {
    setGathered('')
    if (job === 'digest' && 'report' in ask) {
      const { part, proof } = await briefSource(ask.report)
      setSource(part)
      return send(job, part.title, [part], undefined, proof)
    }
    // 회의록은 받아쓴 글도 함께 보낸다. 번호 가리기는 거기에도 건다
    if (source) await send(job, source.title, [{ ...source, text }, ...(job === 'minutes' ? said : [])], told)
  }
  /** 그날이나 그 주의 것은 앱이 기록에서 모은다. 이 기록의 본문을 그대로 보내지 않는다 */
  const draft = async (span: DraftSpan): Promise<void> => {
    if (!source?.date) return
    const parts = await api.ai.draft(span, source.date.slice(0, 10))
    if (!parts.length) return toast(tr('그 기간에 모을 것이 없습니다.'))
    setGathered(tr('기록에서 모은 {n}줄', { n: num(parts.reduce((n, p) => n + p.text.split('\n').length, 0)) }))
    await send('draft', source.title, parts, span)
  }
  first.current = () => void go('digest').catch(toastError)
  const keep = async (): Promise<void> => {
    const name = await prompt({ title: tr('이 지시를 저장'), message: tr('이름을 붙이면 다음부터 눌러서 시킬 수 있습니다.'), confirmLabel: tr('저장'), initial: say.slice(0, 20) })
    if (name?.trim()) await saveSetting('v5_ai_prompts', JSON.stringify([...prompts.filter((p) => p.name !== name.trim()), { name: name.trim(), say: say.trim() }]))
  }
  const count = tr('{n}자', { n: num(text.length) })
  const what = held?.picked && part === 'picked' ? tr('고른 글 {n}', { n: count }) : tr('‘{title}’ 전체 {n}', { title: source?.title || tr('제목 없음'), n: count })
  if (work.going)
    return <Frame title={title} onClose={onClose} width={720} footer={<><Where state={state}>{gathered || what}</Where><Button autoFocus icon={X} onClick={work.stop}>{tr('멈추기@@그만')}</Button></>}><Going work={work} /></Frame>
  if (waiting)
    return <Paste title={title} length={waiting.sheet.length} error={wrong} busy={reading} onCopy={() => void copySheet(waiting.sheet).catch(toastError)} onRead={(x) => void read(x)} onBack={() => setWaiting(null)} onClose={onClose} />
  const look = (entryId2: string): void => {
    if (!('report' in ask) || !done) return
    useBrief.setState({ kept: { text: source!.text, done } })
    lookFrom(entryId2, ask.report)
  }
  if (done)
    return <Result key={done.result.text} done={done} title={title} entryId={entryId} held={held} picked={part === 'picked' && !!held?.picked} onAgain={() => void (done.job === 'draft' ? draft(done.say as DraftSpan) : go(done.job, done.say)).catch(toastError)} onBack={() => setDone(null)} onClose={onClose} onOpen={look} />
  return (
    <Frame title={title} onClose={onClose} width={640} footer={by === 'copy' ? <span className={s.where}>{what}</span> : <Where state={state}>{what}</Where>}>
      <div className={s.jobs}>
        {work.error && <p className={s.bad} role="alert">{work.error}</p>}
        {skipped ? <p>{tr('보내지 않기로 한 태그가 있는 기록이라 AI로 보내지 않습니다. 설정 → AI에서 태그를 바꿀 수 있습니다.')}</p> : source && (
          <>
            {!text.trim() && !said.length && <p>{tr('보낼 글이 없습니다.')}</p>}
            <By state={state} by={by} onChange={setBy} />
            {held?.picked && <Segmented label={tr('보낼 글')} value={part} onChange={setPart} options={[{ value: 'picked', label: tr('고른 글') }, { value: 'whole', label: tr('기록 전체') }]} />}
            <div className={s.grid}>
              {said.length > 0 && (
                <button type="button" className={s.job} autoFocus onClick={() => void go('minutes').catch(toastError)}>
                  <Mic size={18} />
                  <span>{tr('회의록 쓰기')}<small>{tr('받아쓴 글 {n}자와 내가 적은 글로 논의, 결정 사항, 할 일을 씁니다', { n: num(said.reduce((n, p) => n + p.text.length, 0)) })}</small></span>
                </button>
              )}
              {!!text.trim() && ('report' in ask ? [{ job: 'digest' as const, label: trLater('맨 앞에 요약 넣기'), note: trLater('세 줄까지 쓰고 줄마다 근거 기록을 답니다. 아래의 보고서는 그대로 둡니다'), icon: SquarePen }, ...JOBS.filter((j) => j.job !== 'names' && j.job !== 'polish')] : JOBS.filter((j) => j.job !== 'names' || part === 'whole' || !held?.picked)).map(({ job, label, note, icon: Icon }, i) => (
                <button key={job} type="button" className={s.job} autoFocus={!i && !said.length} onClick={() => void go(job).catch(toastError)}><Icon size={18} /><span>{tr(label)}<small>{tr(note)}</small></span></button>
              ))}
              {!!text.trim() && <div className={s.job} data-still>
                <Languages size={18} /><span>{tr('번역')}<Select label={tr('옮길 언어')} value={to} onChange={setTo} options={LANGS.map((l) => ({ value: l.value, label: tr(l.label) }))} /></span>
                <Button size="sm" onClick={() => void go('translate', to).catch(toastError)}>{tr('번역하기')}</Button>
              </div>}
            </div>
            {!!text.trim() && <form className={s.say} onSubmit={(e) => { e.preventDefault(); if (say.trim()) void go('custom', say).catch(toastError) }}>
              <Input aria-label={tr('직접 시키기')} placeholder={tr('직접 시키기 (예: 고객에게 보낼 말투로 바꿔 줘)')} value={say} maxLength={2000} onChange={(e) => setSay(e.target.value)} />
              <Button type="submit" icon={by === 'copy' ? Copy : Send} disabled={!say.trim()}>{by === 'copy' ? tr('복사') : tr('보내기')}</Button>
              {say.trim() && <Button variant="ghost" onClick={() => void keep().catch(toastError)}>{tr('지시 저장')}</Button>}
            </form>}
            {!!text.trim() && prompts.length > 0 && <div className={s.prompts}>{prompts.map((p) => <Button key={p.name} size="sm" title={p.say} onClick={() => void go('custom', p.say).catch(toastError)}>{p.name}</Button>)}</div>}
            {!('report' in ask) && source.date && <Gather day={source.date.slice(0, 10)} onPick={(span) => void draft(span).catch(toastError)} />}
          </>
        )}
      </div>
    </Frame>
  )
}

/** 서버를 잇지 않았으면 고를 것 없이 복사하는 길만 있다 */
function By({ state, by, onChange }: { state: AiState; by: 'server' | 'copy'; onChange(v: 'server' | 'copy'): void }): ReactElement {
  return (
    <div className={b.by}>
      {state.on && <Segmented label={tr('시킬 곳')} value={by} onChange={onChange} options={[{ value: 'server', label: tr('AI 서버') }, { value: 'copy', label: 'Claude · Codex' }]} />}
      {by === 'copy' && (
        <p className={s.muted}>
          {tr('누르면 지시와 글을 함께 복사합니다. Claude나 Codex에 붙여 넣고, 받은 답을 여기로 가져옵니다.')}
          {!state.on && <> <button type="button" className={b.join} onClick={() => useUi.getState().showDialog('settings', 'ai')}>{tr('AI 서버 잇기')}</button></>}
        </p>
      )}
    </div>
  )
}

/** 이 기록의 날짜로 하루와 한 주의 초안을 만든다 */
function Gather({ day, onPick }: { day: string; onPick(span: DraftSpan): void }): ReactElement {
  return (
    <div className={s.gather}>
      <h3>{tr('모아 쓰기')}</h3>
      <div className={s.prompts}>
        <Button size="sm" icon={SquarePen} onClick={() => onPick('day')}>{tr('하루 초안')}</Button>
        <Button size="sm" icon={SquarePen} onClick={() => onPick('week')}>{tr('한 주 초안')}</Button>
      </div>
      <p className={s.muted}>{tr('{day} 기준입니다. 끝낸 일, 정한 것, 남은 일, 일정은 앱이 모아 보내고, AI는 문장만 다듬습니다. 본문 전체는 보내지 않습니다.', { day })}</p>
    </div>
  )
}

export async function copyMd(md: string): Promise<void> {
  await api.clipboard.writeMarkdown(md)
  toast(tr('복사했습니다.'))
}
/** from은 바탕이 된 기록. 새 기록의 끝에 링크로 잇고, 이미 쓰는 태그 가운데 분명한 것을 붙인다 */
export async function newEntry(title: string, content: string, from?: { title: string; projectId: string | null } | null): Promise<void> {
  const link = from?.title.trim() && !/[[\]|#^]/.test(from.title) && (await api.settings.all())[AI_LINKS] !== 'false' ? `\n\n${tr('이어진 기록: {links}', { links: `[[${from.title.trim()}]]` })}\n` : ''
  const e = await api.entries.create({ title, content: link ? content.trimEnd() + link : content, projectId: from?.projectId })
  const tags = await api.tags.guess(e.id, true)
  if (tags.length) await api.entries.update(e.id, { tags })
  useUi.getState().openEntry(e.id)
}
