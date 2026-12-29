/** ‘기록에 묻기’: 앱의 찾기로 맞는 기록을 고르고, 그 언저리의 글과 물음만 보낸다. 이어서 묻는 대화는 창을 닫으면 사라지고, 근거 기록을 열어 볼 때만 남는다 */
import { Copy, FilePlus2, MessageSquarePlus, Send, X } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { AiPart, AiState } from '../../../../shared/ai'
import { type AiCard, MOST_TURNS, talkMarkdown } from '../../../../shared/ai-talk'
import { tr } from '../../../../shared/i18n'
import { toastError } from '../../lib/toast'
import { Button, Input } from '../../ui'
import { flushEditors } from '../editor'
import { checkText } from '../privacy'
import { Frame } from '../settings/parts'
import { lookAt } from '.'
import { copyMd, Going, newEntry, Where } from './AiDialog'
import { forgetTalk, useTalk } from './kept'
import type { AiWork } from './run'
import { Sources, TalkTurn, type Turn } from './TalkTurn'
import s from './ai.module.css'
import t from './talk.module.css'

/** 창이 바뀐 뒤에 끝난 일이 다른 차례의 카드를 고치지 않게, 앱이 켜져 있는 동안 겹치지 않는다 */
let count = 0
const setTurns = (next: (all: Turn[]) => Turn[]): void => useTalk.setState((x) => ({ turns: next(x.turns) }))

export function AskPane({ state, work, title, onClose }: { state: AiState; work: AiWork; title: string; onClose: () => void }): ReactElement {
  const turns = useTalk((x) => x.turns)
  const [q, setQ] = useState(() => useTalk.getState().q)
  const [pending, setPending] = useState<string | null>(null)
  const [parts, setParts] = useState<AiPart[] | null>(null)
  const [none, setNone] = useState<number | null>(null)
  const input = useRef<HTMLInputElement>(null)
  // 확인 창을 기다리는 동안에도 두 번 보내지 않는다
  const busy = useRef(false)
  const latest = useRef<HTMLElement>(null)
  // 새 물음과 새 답은 처음부터 읽히게 올린다
  useEffect(() => { if (pending !== null || turns.length) latest.current?.scrollIntoView({ block: 'start' }) }, [pending, turns.length])

  const ask = async (question: string): Promise<boolean> => {
    const earlier = turns.slice(-MOST_TURNS)
    const told = earlier.flatMap((x) => [x.question, x.result.text, ...x.cards.map((c) => c.title)])
    const asked = await checkText('', [question, ...told], '보내기')
    if (!asked) return false
    const before = earlier.map((x) => ({
      question: asked(x.question), answer: asked(x.result.text), cards: x.cards.map((c) => ({ ...c, title: asked(c.title) }))
    }))
    await flushEditors()
    const got = await work.lookUp(asked(question), before)
    if (!got) return false
    // 만들어 달라는 말은 맞는 기록이 없어도 보낸다
    if (!got.parts.length && !got.make) { setNone(got.skipped); return false }
    const clean = got.parts.length ? await checkText(tr('찾은 기록'), got.parts.flatMap((p) => [p.title, p.text]), '보내기') : (x: string) => x
    if (!clean) return false
    setParts(got.parts)
    const send = got.parts.map((p) => ({ ...p, title: clean(p.title), text: clean(p.text) }))
    const result = await work.talk({ question: asked(question), parts: send, before, make: got.make })
    if (!result) return false
    const key = ++count
    const cards = result.actions.map((a): AiCard => ({ ...a, state: 'open' }))
    setTurns((all) => [...all, { key, question, parts: got.parts, result, cards }])
    return true
  }
  const go = async (): Promise<void> => {
    const question = q.trim()
    if (!question || work.going || busy.current) return
    busy.current = true
    setQ('')
    setPending(question)
    setNone(null)
    let answered = false
    try {
      answered = await ask(question)
    } finally {
      busy.current = false
      setPending(null)
      setParts(null)
      // 답을 받지 못했으면 물음을 돌려놓는다
      if (!answered) setQ((now) => now || question)
      input.current?.focus()
    }
  }
  const restart = (): void => {
    forgetTalk()
    setNone(null)
    setQ('')
    work.clear()
    input.current?.focus()
  }
  const open = (entryId: string): void => {
    useTalk.setState({ q: pending ?? q })
    lookAt(entryId)
  }
  const change = (key: number, at: number, patch: Partial<AiCard>): void =>
    setTurns((all) => all.map((x) => (x.key === key ? { ...x, cards: x.cards.map((c, i) => (i === at ? { ...c, ...patch } : c)) } : x)))
  const last = turns.at(-1)
  const talk = (): string => talkMarkdown(turns.map((x) => ({ question: x.question, text: x.result.text, parts: x.parts })))
  return (
    <Frame
      title={title} onClose={onClose} width={720}
      footer={
        work.going ? <><Where state={state} /><Button icon={X} onClick={work.stop}>{tr('멈추기@@그만')}</Button></>
          : last ? (
            <>
              <Where state={state} />
              <Button variant="ghost" icon={MessageSquarePlus} onClick={restart}>{tr('새로 묻기')}</Button>
              <Button icon={Copy} onClick={() => void copyMd(last.result.text).catch(toastError)}>{tr('복사')}</Button>
              <Button icon={FilePlus2} onClick={() => void newEntry(turns[0]!.question, talk()).then(onClose).catch(toastError)}>{tr('새 기록으로')}</Button>
            </>
          ) : <Where state={state} />
      }
    >
      <div className={t.talk}>
        {turns.map((x, i) => (
          <TalkTurn
            key={x.key} ref={pending === null && i === turns.length - 1 ? latest : undefined} turn={x} onOpen={open}
            onCard={(at, patch) => change(x.key, at, patch)}
          />
        ))}
        {last && pending === null && <p className={s.muted}>{tr('AI가 쓴 글은 틀릴 수 있습니다. 번호의 기록을 열어 확인하세요.')}</p>}
        {pending !== null && <section ref={latest} className={t.turn}><p className={t.asked}>{pending}</p></section>}
        <Going work={work} parts={parts && parts.length > 0 && <Sources parts={parts} onOpen={open} />} />
        <div className={t.ask} data-stuck={last || pending !== null ? '' : undefined}>
          {work.error && <p className={s.bad} role="alert">{work.error}</p>}
          {none !== null && <p role="status">{none ? tr('맞는 기록이 있지만 보내지 않기로 한 태그가 있어 뺐습니다.') : tr('맞는 기록을 찾지 못했습니다. 기록에 적힌 낱말로 물어보세요.')}</p>}
          <form className={s.say} onSubmit={(e) => { e.preventDefault(); void go().catch(toastError) }}>
            <Input
              ref={input} autoFocus aria-label={tr('물음')} placeholder={last ? tr('이어서 묻기') : tr('예: 압력 게이지는 언제 바꿨지?')}
              value={q} maxLength={1000} onChange={(e) => setQ(e.target.value)}
            />
            <Button type="submit" variant="primary" icon={Send} disabled={!q.trim() || !!work.going}>{tr('묻기')}</Button>
          </form>
        </div>
        {!work.going && !last && pending === null && !work.error && none === null && (
          <p className={s.muted}>
            {tr('물음에 맞는 기록을 이 컴퓨터에서 찾아, 많아야 8개의 맞는 부분만 물음과 함께 보냅니다.')}{' '}
            {tr('이어서 물으면 앞의 물음과 답(많아야 3개)도 함께 보냅니다. 할 일이나 일정을 만들어 달라고 하면 확인 카드를 보입니다.')}
          </p>
        )}
      </div>
    </Frame>
  )
}
