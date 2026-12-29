/** 자막 판의 찾아 바꾸기. 찾은 곳은 아래 목록의 글에 표시한다 */
import { ChevronDown, ChevronUp } from 'lucide-react'
import { type KeyboardEvent, type ReactElement, type ReactNode, useEffect, useRef } from 'react'
import { Button, IconButton, Input } from '../../../../ui'
import type { Hit } from '../project/edits'
import { closeFind, hopFind, lookFor, swapEvery, swapNow, useCues } from '../state/cues'
import s from './find.module.css'
import { tr } from '../../../../../../shared/i18n'

export function Find({ all }: { all: readonly Hit[] }): ReactElement {
  const { words, to, at, called } = useCues()
  const field = useRef<HTMLInputElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 부를 때마다(called) 초점을 준다
  useEffect(() => {
    field.current?.focus()
    field.current?.select()
  }, [called])
  const none = !!words.trim() && !all.length
  const keys = (enter: (back: boolean) => void) => (e: KeyboardEvent): void => {
    if (e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return
    e.preventDefault()
    if (e.key === 'Enter') enter(e.shiftKey)
    else closeFind()
  }
  return (
    <search className={s.find} aria-label={tr('자막에서 찾아 바꾸기')} data-find>
      <div className={s.line}>
        <Input
          ref={field} aria-label={tr('찾을 말')} placeholder={tr('찾을 말')} value={words} maxLength={200} aria-invalid={none || undefined}
          onChange={(e) => lookFor(e.target.value)} onKeyDown={keys((back) => hopFind(back ? -1 : 1))}
        />
        <output className={s.count} data-none={none || undefined}>{words.trim() ? (all.length ? `${Math.min(at, all.length - 1) + 1} / ${all.length}` : tr('없음')) : ''}</output>
      </div>
      <Input
        aria-label={tr('바꿀 말')} placeholder={tr('바꿀 말 (비우면 지웁니다)')} value={to} maxLength={200}
        onChange={(e) => useCues.setState({ to: e.target.value })} onKeyDown={keys(() => swapNow())}
      />
      <div className={s.does}>
        <Button size="sm" disabled={!all.length} onClick={swapNow}>{tr('바꾸기')}</Button>
        <Button size="sm" disabled={!all.length} onClick={swapEvery}>{tr('모두 바꾸기')}</Button>
        <span className={s.hop}>
          <IconButton size="sm" icon={ChevronUp} label={tr('앞의 것')} shortcut="Shift+Enter" disabled={!all.length} onClick={() => hopFind(-1)} />
          <IconButton size="sm" icon={ChevronDown} label={tr('다음 것')} shortcut="Enter" disabled={!all.length} onClick={() => hopFind(1)} />
        </span>
      </div>
    </search>
  )
}
/** 글 칸 뒤에 겹쳐 두는 표시. 글자는 보이지 않고 찾은 자리의 바탕만 보인다. now: 지금 보는 곳의 시작 */
export function Marks({ text, hits, now }: { text: string; hits: readonly Hit[]; now: number | null }): ReactElement {
  const out: ReactNode[] = []
  let from = 0
  for (const h of hits) {
    out.push(text.slice(from, h.at), <mark key={h.at} data-now={h.at === now || undefined}>{text.slice(h.at, h.at + h.long)}</mark>)
    from = h.at + h.long
  }
  return <p className={s.marks} aria-hidden>{out}{text.slice(from)}</p>
}
