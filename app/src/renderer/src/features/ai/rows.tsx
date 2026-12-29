/** 설정의 ‘AI’ 쪽: 회사의 AI 서버 잇기, 보내지 않을 태그, 저장한 지시, 이 컴퓨터의 AI 도구에 안내 넣기 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { addressRule, type AiModel, type AiState, readAddress, readPrompts } from '../../../../shared/ai'
import { AGENT_EDIT, AGENT_NAME as TOOL, AGENT_SKILL, type AgentId, type AgentState, type GuideStatus } from '../../../../shared/agent-guide'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'
import { api } from '../../lib/api'
import { saveSetting } from '../../lib/platform'
import { useCompany, useSettings } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Button, confirm, Field, Input, Select, Switch } from '../../ui'
import { ServerCheck } from './ServerCheck'
import { Links, Tone } from './tone'
import s from './ai.module.css'

export interface AiRowView { label: string; desc?: string; words?: Msg; control?: ReactNode; block?: ReactNode; spot?: string; head?: string }

function Server(): ReactElement {
  const client = useQueryClient()
  const { data: state } = useQuery({ queryKey: ['ai'], queryFn: () => api.ai.state() })
  const [edit, setEdit] = useState(false)
  if (!state) return <div data-wait />
  const put = (next: AiState): void => { client.setQueryData(['ai'], next); void client.invalidateQueries({ queryKey: ['ai-ready'] }); setEdit(false) }
  if (state.blocked) return <p className={s.muted}>{state.blocked}</p>
  if (!state.on || edit) return <Connect key={state.url} state={state} onDone={put} onCancel={state.on ? () => setEdit(false) : undefined} />
  const forget = async (): Promise<void> => {
    if (await confirm({ title: tr('AI 서버를 끊을까요?'), message: tr('주소와 키를 이 컴퓨터에서 지웁니다. 기록은 그대로입니다.'), confirmLabel: tr('끊기'), danger: true })) put(await api.ai.forget())
  }
  return (
    <div className={s.server}>
      <div><strong>{state.model}</strong><div className={s.path}>{state.url}</div></div>
      <p className={s.muted}>{[state.room ? tr('한 번에 {n}토큰까지 읽습니다', { n: num(state.room) }) : tr('서버가 길이를 알려 주지 않아 8,192토큰으로 봅니다'), state.hasKey ? tr('API 키를 암호로 보관하고 있습니다') : tr('API 키 없이 잇습니다')].join(' · ')}</p>
      <ServerCheck>
        <Button size="sm" onClick={() => setEdit(true)}>{tr('바꾸기@@설정')}</Button>
        <Button size="sm" variant="ghost" onClick={() => void forget().catch(toastError)}>{tr('끊기')}</Button>
      </ServerCheck>
    </div>
  )
}

function Connect({ state, onDone, onCancel }: { state: AiState; onDone(s: AiState): void; onCancel?: () => void }): ReactElement {
  const company = useCompany()
  const [url, setUrl] = useState(state.url)
  const [key, setKey] = useState<string | undefined>(undefined)
  const [models, setModels] = useState<AiModel[] | null>(null)
  const [model, setModel] = useState(state.model)
  const [quick, setQuick] = useState(state.quick)
  const [outside, setOutside] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const same = readAddress(url)?.base === readAddress(state.url)?.base
  const work = async (f: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError(null)
    try { await f() } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const check = (e: FormEvent): void => {
    e.preventDefault()
    void work(async () => {
      const at = readAddress(url)
      if (!at) throw new Error(tr('주소를 읽을 수 없습니다. http://서버:8000 처럼 적으세요.'))
      let far = false
      if (company && addressRule(at, company) === 'ask') {
        far = await confirm({
          title: tr('회사 밖일 수 있는 주소입니다'), confirmLabel: tr('이 주소로 잇기'), danger: true,
          message: tr('{host}은(는) 사설 주소가 아닙니다. 이 주소로 이으면 고른 기록의 글이 그 서버로 갑니다. 회사가 허락한 서버인지 확인하세요.', { host: at.host })
        })
        if (!far) return
      }
      setOutside(far)
      const list = await api.ai.models(url, key, far)
      if (!list.length) throw new Error(tr('서버에 켜져 있는 모델이 없습니다.'))
      setModels(list)
      setModel(list.some((m) => m.id === model) ? model : list[0]!.id)
    })
  }
  const save = (): void => void work(async () => {
    onDone(await api.ai.save({ url, model, room: models?.find((m) => m.id === model)?.room ?? null, key, quick, outside }))
    toast(tr('AI 서버를 이었습니다.'))
  })
  return (
    <form className={s.server} onSubmit={check}>
      <Field label={tr('주소')} hint={tr('vLLM을 켤 때 정한 주소입니다. 예: http://10.0.0.5:8000')}>
        <Input value={url} placeholder="http://10.0.0.5:8000" spellCheck={false} onChange={(e) => { setUrl(e.target.value); setModels(null) }} />
      </Field>
      <Field label={tr('API 키')} hint={tr('서버가 키를 받을 때만 넣습니다. 이 컴퓨터에만 암호로 보관하고, 백업과 맞추기에 넣지 않습니다.')}>
        <Input type="password" autoComplete="off" value={key ?? ''} placeholder={state.hasKey && same && key === undefined ? tr('보관한 키를 씁니다') : ''} onChange={(e) => { setKey(e.target.value); setModels(null) }} />
      </Field>
      {models && (
        <>
          <Field label={tr('모델')}><Select label={tr('모델')} value={model} onChange={setModel} options={models.map((m) => ({ value: m.id, label: m.id }))} /></Field>
          <div className={s.line}><Switch label={tr('생각하지 않고 바로 답하기')} checked={quick} onChange={setQuick} /><span>{tr('생각하지 않고 바로 답하기')}</span><span className={s.muted}>{tr('생각하는 모델(Qwen3 등)에서 훨씬 빨라집니다')}</span></div>
        </>
      )}
      {error && <p className={s.bad} role="alert">{error}</p>}
      <div className={s.line}>
        {models ? <Button variant="primary" disabled={busy} onClick={save}>{tr('이 모델로 잇기')}</Button> : <Button type="submit" variant="primary" disabled={busy || !url.trim()}>{busy ? tr('확인하는 중…') : tr('연결 확인')}</Button>}
        {onCancel && <Button variant="ghost" onClick={onCancel}>{tr('취소')}</Button>}
      </div>
    </form>
  )
}

function SkipTags(): ReactElement {
  const saved = useSettings()['v5_ai_skip_tags'] ?? ''
  const [v, setV] = useState(saved)
  useEffect(() => setV(saved), [saved])
  const save = (): void => { if (v.trim() !== saved) void saveSetting('v5_ai_skip_tags', v.trim()).catch(toastError) }
  return <Input aria-label={tr('보내지 않을 태그')} value={v} placeholder={tr('예: 비공개, 인사')} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') save() }} />
}
function Prompts(): ReactElement {
  const list = readPrompts(useSettings()['v5_ai_prompts'])
  if (!list.length) return <p className={s.muted}>{tr('아직 없습니다. ‘AI로 정리’에서 직접 시킬 말을 적고 ‘지시 저장’을 누르세요.')}</p>
  return <div className={s.server}>{list.map((p) => <div key={p.name} className={s.line}><strong>{p.name}</strong><span className={s.muted}>{p.say}</span><Button size="sm" variant="ghost" onClick={() => void saveSetting('v5_ai_prompts', JSON.stringify(list.filter((x) => x !== p))).catch(toastError)}>{tr('지우기')}</Button></div>)}</div>
}

// ── 이 컴퓨터의 AI 도구 ──
const STATUS: Record<GuideStatus, Msg> = {
  none: trLater('넣지 않았습니다'), ready: trLater('넣었습니다'), old: trLater('앱의 자리나 안내가 바뀌었습니다. 다시 넣으세요'), renamed: trLater('예전 이름(snotion-record)으로 넣은 안내가 있습니다. 다시 넣으면 새 이름으로 바꿉니다'), other: trLater('같은 이름의 다른 안내가 있습니다. 넣으면 그 파일은 .bak으로 남깁니다')
}
function Guide({ id }: { id: AgentId }): ReactElement {
  const client = useQueryClient()
  const { data } = useQuery({ queryKey: ['agentGuide'], queryFn: () => api.agentGuide.state() })
  const [busy, setBusy] = useState(false)
  const at = data?.find((x) => x.id === id)
  if (!at) return <div data-wait />
  const act = (f: () => Promise<AgentState[]>, said: string): void => {
    setBusy(true)
    void f().then((next) => { client.setQueryData(['agentGuide'], next); toast(said) }).catch(toastError).finally(() => setBusy(false))
  }
  const name = TOOL[id]
  return (
    <div className={s.server}>
      <p>{at.found || at.status === 'ready' ? tr(STATUS[at.status]) : tr('이 컴퓨터에서 {name}를 찾지 못했습니다. 설치한 뒤에 넣으세요.', { name })}</p>
      <div>{at.files.map((f) => <div key={f} className={s.path}>{f}</div>)}</div>
      <div className={s.line}>
        {at.status !== 'ready' && <Button size="sm" disabled={busy || !at.found} onClick={() => act(() => api.agentGuide.install(id), tr('{name}에 안내를 넣었습니다. 새 대화에서 “DotMemo에 오늘 작업 정리해 줘”라고 해 보세요.', { name }))}>{at.status === 'old' || at.status === 'renamed' ? tr('다시 넣기') : tr('안내 넣기')}</Button>}
        {(at.status === 'ready' || at.status === 'old' || at.status === 'renamed') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => api.agentGuide.remove(id), tr('{name}에서 안내를 뺐습니다.', { name }))}>{tr('빼기')}</Button>}
      </div>
    </div>
  )
}

/** 안내를 넣은 뒤 AI에게 할 수 있는 말과 앱에 생기는 것 */
const SAYS: readonly (readonly [Msg, Msg])[] = [
  [trLater('“DotMemo에 오늘 작업 정리해 줘”'), trLater('새 기록. 정한 것과 할 일도 모읍니다')],
  [trLater('“구성도를 그려서 보고서로 정리해 줘”'), trLater('본문에 그림으로 보이는 구성도와 흐름도, 표')],
  [trLater('“내일 2시 회의 넣어 줘”, “4일부터 사흘 부산 출장”'), trLater('달력의 일정. 시간, 하루 종일, 여러 날')],
  [trLater('“금요일까지 견적서 보내기, 할 일로 넣어 줘”'), trLater('할 일. 맡은 사람, 시간, 반복까지')],
  [trLater('“오늘 일지에 점검 결과 적어 줘”'), trLater('그날 일지의 끝에 덧붙입니다')],
  [trLater('“다음 주 월요일 연차 넣어 줘”'), trLater('연차와 반차. 쉬는 날은 뺍니다')],
  [trLater('“회의 10분 전에 알려 줘”'), trLater('이 컴퓨터에 뜨는 알림')],
  [trLater('“이 캡처도 같이 붙여 줘”'), trLater('기록에 그림과 파일 붙이기')],
  [trLater('“어제 회의 기록에 결정한 것 덧붙여 줘”, “제목이 점검 보고인 글을 표로 고쳐 줘”'), trLater('있는 기록과 일정을 제목이나 날짜로 찾아 고치기. 처음에 앱이 한 번 묻습니다')]
]
function Edits(): ReactElement {
  const on = useSettings()[AGENT_EDIT] === 'true'
  return <Switch label={tr('AI 도구가 있는 기록을 찾고 고치기')} checked={on} onChange={(v) => void saveSetting(AGENT_EDIT, String(v)).catch(toastError)} />
}
function Says(): ReactElement {
  return (
    <div className={s.server}>
      <dl className={s.says}>{SAYS.map(([say, does]) => <div key={tr(say)}><dt>{tr(say)}</dt><dd>{tr(does)}</dd></div>)}</dl>
      <p className={s.muted}>{tr('지우지는 못합니다. 넣거나 고친 것은 앱의 알림에서 바로 되돌릴 수 있습니다.')}</p>
    </div>
  )
}

export function aiRows(): AiRowView[] {
  return [
    {
      head: tr('회사의 AI 서버'), spot: 'server', label: tr('AI 서버'), words: trLater('vllm llm 요약 연결 주소 모델 api 키 openai 점검 속도'), block: <Server />,
      desc: tr('회사에 있는 vLLM 서버를 이으면 요약, 할 일 뽑기, 글 다듬기, 기록에 묻기를 쓸 수 있습니다. 시킬 때만, 고른 글만 그 서버로 보냅니다. 다른 곳으로는 연결하지 않습니다.')
    },
    { label: tr('보내지 않을 태그'), desc: tr('이 태그가 붙은 기록은 AI로 보내지 않고, 기록에 묻기에서도 뺍니다. 쉼표로 나누어 적습니다.'), words: trLater('비공개 제외 개인정보'), control: <SkipTags /> },
    {
      label: tr('AI가 쓰는 말투'), words: trLater('말투 문체 어투 높임말 존댓말 반말 합니다 해요 개조식 윤문 다듬기 교정'), block: <Tone />,
      desc: tr('요약, 보고서, 글 다듬기, 답과 Claude Code·Codex가 넣는 글에 모두 씁니다. 이미 쓴 글은 ‘AI로 정리’의 ‘글 다듬기’를 누르면 이 말투로 고칩니다.')
    },
    { label: tr('저장한 지시'), words: trLater('프롬프트 명령'), block: <Prompts /> },
    {
      head: tr('이 컴퓨터의 AI 도구'), spot: 'agents', label: TOOL.claude, words: trLater('클로드 코드 안내 스킬 기록 일정 자동'), block: <Guide id="claude" />,
      desc: tr('AI에게 말로 시켜 기록, 일정, 할 일, 일지, 연차를 넣게 하는 안내 파일을 넣습니다. 누를 때 쓰고, 넣어 두었으면 새 버전을 처음 켤 때 새것으로 바꿔 알립니다. 우리가 만든 것만 지웁니다.')
    },
    { label: TOOL.codex, desc: tr('늘 읽는 지시 파일에는 안내를 가리키는 줄만 더하고, 적혀 있던 것은 그대로 둡니다.'), words: trLater('코덱스 안내 agents 기록 일정 자동'), block: <Guide id="codex" /> },
    { label: tr('이렇게 말하면 됩니다'), desc: tr('안내를 넣은 AI의 새 대화에서 씁니다. Claude Code에서는 /{skill}로도 부릅니다.', { skill: AGENT_SKILL }), words: trLater('할 수 있는 것 예시 스킬 dotmemo 일정 할 일 일지 연차 알림'), block: <Says /> },
    {
      label: tr('AI 도구가 있는 기록을 찾고 고치기'), words: trLater('클로드 코덱스 수정 편집 검색 허락 읽기'), control: <Edits />,
      desc: tr('제목이나 날짜로 말하면 AI가 그 기록을 읽고 고칩니다. 읽은 글은 그 AI의 서버로 갈 수 있습니다. 읽거나 고칠 때마다 알리고, 고친 것은 알림에서 되돌립니다. 보내지 않을 태그가 붙은 기록은 넘기지 않고, 지우기는 하지 못합니다.')
    },
    {
      label: tr('연관된 기록 잇기'), words: trLater('링크 관련 비슷한 이어진 연결 태그 자동'), control: <Links />,
      desc: tr('AI가 새 기록을 넣으면 제목, 태그, 프로젝트가 비슷한 기록을 이 컴퓨터에서 찾아 끝에 링크로 잇습니다. 세 건까지, 분명할 때만 잇습니다.')
    },
    {
      label: tr('다른 AI에 알려 주기'), desc: tr('같은 안내를 복사해 다른 AI의 지시에 붙여 넣습니다.'), words: trLater('안내 복사 cursor gemini copilot'),
      control: <Button onClick={() => void api.agentGuide.text().then((text) => api.clipboard.write({ text })).then(() => toast(tr('안내를 복사했습니다.'))).catch(toastError)}>{tr('안내 복사')}</Button>
    }
  ]
}
