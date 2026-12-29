/** 적은 글이나 그림에서 읽은 글에서 일정과 할 일을 뽑아 확인 카드를 보인다. 누를 때만 만들고, 그림은 서버에 보내지 않는다 */
import { useQuery } from '@tanstack/react-query'
import { CalendarSearch, X } from 'lucide-react'
import { type ClipboardEvent, type DragEvent, type ReactElement, useEffect, useRef, useState } from 'react'
import { settled } from '../../../../shared/ai-talk'
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { friendlyDate, localDate } from '../../lib/format'
import { toastError } from '../../lib/toast'
import { Button, Textarea } from '../../ui'
import { checkText } from '../privacy'
import { Frame } from '../settings/parts'
import { ActionCard } from './ActionCard'
import { Going, Where } from './AiDialog'
import { type PlanAsk, takeMore } from '.'
import { allDone, merged, type PlanCard, toCard } from './planned'
import { useAiWork } from './run'
import s from './ai.module.css'
import t from './talk.module.css'

/** whole: 연 쪽이 준 글을 그대로 담아 보냈다 */
interface Found { cards: PlanCard[]; cut: boolean; dated: boolean; whole: boolean }

const imageIn = (data: DataTransfer | null): File | undefined => [...(data?.files ?? [])].find((f) => f.type.startsWith('image/'))

export default function PlanDialog({ ask, waiting, onClose }: { ask: PlanAsk; waiting: number; onClose: (done: boolean) => void }): ReactElement {
  const { data: state } = useQuery({ queryKey: ['ai'], queryFn: () => api.ai.state() })
  const work = useAiWork()
  const [text, setText] = useState(ask.text ?? '')
  const [picture, setPicture] = useState(!!ask.read || !!ask.image)
  const [reading, setReading] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [found, setFound] = useState<Found | null>(null)
  // 확인 창을 기다리는 동안에도 두 번 보내지 않는다
  const busy = useRef(false)
  const made = useRef(ask.made ?? [])
  const today = localDate()
  const making = !!found?.cards.some((c) => c.state === 'making')
  // 적어 둔 글은 지우지 않고 아래에 잇는다
  const append = (more: string): void => setText((now) => (now.trim() ? `${now.trimEnd()}\n${more}` : more))

  const read = async (image: Blob): Promise<void> => {
    setPicture(true)
    setProblem(null)
    setReading(true)
    const got = await work.readPicture(new Uint8Array(await image.arrayBuffer()))
    setReading(false)
    if (!got) return
    if (got.state !== 'ok') {
      setProblem(got.state === 'empty' ? tr('그림에서 글자를 찾지 못했습니다.') : tr('그림을 읽지 못했습니다. 더 작게 자른 그림으로 다시 해 보세요.'))
      return
    }
    append(got.text)
    setFound((f) => {
      const held = f?.cards.filter((c) => c.state === 'made' || c.state === 'making') ?? []
      return f && held.length ? { ...f, cards: held, whole: false } : null
    })
    if (got.cut) setProblem(tr('오래 걸려 일부만 읽었습니다. 글자가 있는 곳만 골라 다시 찍으세요.'))
  }
  const find = async (): Promise<void> => {
    const value = text.trim()
    if (!value || busy.current || work.going || making) return
    busy.current = true
    try {
      const mask = await checkText(picture ? tr('읽은 글') : tr('일정 글'), [value], '보내기')
      if (!mask) return
      const got = await work.plan(mask(value))
      if (!got) return
      const fresh = settled(got.actions, ask).map((a) => toCard(a, crypto.randomUUID()))
      const dated = !!ask.date && got.actions.some((a) => !a.date)
      const whole = value.includes(ask.text?.trim() ?? '')
      // 이미 만든 것은 새 카드로 다시 내지 않는다
      setFound((old) => ({ cards: merged(old?.cards ?? [], fresh, made.current), cut: got.cut, dated, whole }))
    } finally {
      busy.current = false
    }
  }
  const start = useRef(() => {})
  start.current = () => {
    if (ask.image) void read(ask.image).catch(toastError)
    // 사용자가 직접 적은 글은 바로 찾는다. 그림에서 읽은 글은 먼저 살펴본다
    else if (!ask.read) void find().catch(toastError)
  }
  // 개발 모드는 효과를 두 번 돌린다. 한 박자 늦춰 한 번만 보낸다
  useEffect(() => {
    const later = setTimeout(() => start.current(), 0)
    return () => clearTimeout(later)
  }, [])
  // 창이 열려 있는 동안 캡처에서 온 것
  const receive = useRef(() => {})
  receive.current = () => {
    for (const more of takeMore()) {
      if (more.read) setPicture(true)
      if (more.text) append(more.text)
      if (more.image) void read(more.image).catch(toastError)
    }
  }
  useEffect(() => { if (waiting) receive.current() }, [waiting])

  const take = (image: File | undefined, e: ClipboardEvent | DragEvent): void => {
    if (!image) return
    e.preventDefault()
    e.stopPropagation()
    if (!reading && !work.going) void read(image).catch(toastError)
  }
  const change = (card: PlanCard, patch: Partial<PlanCard>): void => {
    // 만든 것은 창을 닫은 뒤의 ‘실행 취소’까지 따라 적는다
    const at = made.current.findIndex((m) => m.key === card.key)
    if (patch.state === 'made' && at < 0) made.current.push({ ...card, ...patch })
    if (patch.state === 'open' && at >= 0) made.current.splice(at, 1)
    setFound((f) => f && { ...f, cards: f.cards.map((c) => (c.key === card.key ? { ...c, ...patch } : c)) })
  }
  // 다 처리했을 때만 연 쪽의 적은 글을 버린다. 빠진 것이 있을 수 있으면 남긴다
  const done = !!found && found.whole && !found.cut && !work.going && !reading && allDone(found.cards)
  const cards = found?.cards.filter((c) => c.state !== 'dropped') ?? []
  const footer = state && (
    <>
      <Where state={state} />
      {work.going
        ? <Button icon={X} onClick={() => { work.stop(); setReading(false) }}>{tr('멈추기@@그만')}</Button>
        : <Button variant="primary" icon={CalendarSearch} disabled={!text.trim() || making} onClick={() => void find().catch(toastError)}>{tr('일정 찾기')}</Button>}
    </>
  )
  return (
    <Frame title={tr('AI로 일정 만들기')} onClose={() => onClose(done)} width={560} footer={footer}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 그림을 붙여 넣고 끌어 놓는 자리. 키보드로는 안쪽 칸에 붙여 넣는다 */}
      <div
        className={t.talk} onPaste={(e) => take(imageIn(e.clipboardData), e)}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.stopPropagation() } }}
        onDrop={(e) => take(imageIn(e.dataTransfer), e)}
      >
        <Textarea
          autoFocus className={t.source} aria-label={picture ? tr('읽은 글') : tr('일정 글')} value={text} rows={5}
          placeholder={tr('예: 다음 주 화요일 3시 회의, 목요일부터 사흘 출장')} readOnly={reading}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void find().catch(toastError) } }}
        />
        <p className={t.hint}>{tr('그림을 붙여 넣거나 끌어 놓으면 글자를 읽습니다. 그림은 서버에 보내지 않습니다.')}</p>
        {problem && <p className={s.warn} role="status">{problem}</p>}
        {reading && <p className={t.hint} role="status">{tr('글자를 읽는 중')}</p>}
        {!reading && work.going && <Going work={work} />}
        {work.error && <p className={s.bad} role="alert">{work.error}</p>}
        {found && !work.going && !found.cards.length && <p role="status">{tr('일정이나 할 일을 찾지 못했습니다. 위의 글을 고쳐 다시 찾아 보세요.')}</p>}
        {found?.cut && <p className={s.warn} role="status">{tr('글이 길거나 답이 끊겨 빠진 것이 있을 수 있습니다.')}</p>}
        {found?.dated && ask.date && <p className={t.hint}>{tr('날짜가 없는 것은 {date}에 두었습니다.', { date: friendlyDate(ask.date) })}</p>}
        {cards.map((c) => {
          const last = c.until ?? c.date
          return (
            <div key={c.key} className={t.planned}>
              {c.from && <p className={t.from}>{c.from}</p>}
              {c.state === 'open' && (
                <div className={t.told}>
                  {c.yearGuessed && c.date && <span>{tr('글에 연도가 없어 {year}년으로 정했습니다.', { year: c.date.slice(0, 4) })}</span>}
                  {last && last < today && <span>{tr('지난 날짜입니다.')}</span>}
                  <Button size="sm" variant="ghost" onClick={() => change(c, { kind: c.kind === 'event' ? 'task' : 'event' })}>
                    {c.kind === 'event' ? tr('할 일로 바꾸기') : tr('일정으로 바꾸기')}
                  </Button>
                </div>
              )}
              {/* 종류를 바꾸면 보일 칸을 다시 정한다 */}
              <ActionCard key={c.kind} card={c} onChange={(patch) => change(c, patch)} />
            </div>
          )
        })}
      </div>
    </Frame>
  )
}
