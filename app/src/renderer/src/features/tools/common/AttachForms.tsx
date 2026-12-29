/** 붙일 할 일과 기록을 적는 칸 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import type { Place } from '../../../../../shared/tools/place'
import { toastError } from '../../../lib/toast'
import { Button, Input } from '../../../ui'
import s from './attach.module.css'
import { tr } from '../../../../../shared/i18n'

/** Esc는 이 칸만 닫는다 */
const onEscape = (cancel: () => void) => (e: React.KeyboardEvent): void => {
  if (e.key !== 'Escape' || e.nativeEvent.isComposing) return
  e.preventDefault()
  cancel()
}
export function TaskForm({ busy, onDone, onCancel }: { busy: boolean; onDone: (text: string) => void; onCancel: () => void }): ReactElement {
  const [text, setText] = useState('')
  return (
    <form className={s.foot} onKeyDown={onEscape(onCancel)} onSubmit={(e) => { e.preventDefault(); if (text.trim()) onDone(text) }}>
      <Input autoFocus aria-label={tr('할 일')} placeholder={tr('예: 견적서 오류 확인 금요일까지')} value={text} onChange={(e) => setText(e.target.value)} />
      <div className={s.row}>
        <Button type="submit" variant="primary" disabled={busy || !text.trim()}>{tr('할 일 만들기')}</Button>
        <Button onClick={onCancel}>{tr('취소')}</Button>
        <span className={s.dim}>{tr('오늘 일지에 적습니다. 날짜가 없으면 오늘까지입니다.')}</span>
      </div>
    </form>
  )
}
/** find: 도구마다 자기 이름으로 부른다 */
export function PlaceForm({ find, onDone, onCancel }: { find: (query: string) => Promise<Place[]>; onDone: (id: string) => void; onCancel: () => void }): ReactElement {
  const [query, setQuery] = useState('')
  const [list, setList] = useState<Place[]>([])
  const [at, setAt] = useState(0)
  const look = useRef(find)
  look.current = find
  useEffect(() => {
    let old = false
    const t = setTimeout(() => {
      look.current(query).then((r) => {
        if (old) return
        setList(r)
        setAt(0)
      }, toastError)
    }, query ? 120 : 0)
    return () => {
      old = true
      clearTimeout(t)
    }
  }, [query])
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.length) setAt((at + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length)
    } else if (e.key === 'Enter') {
      if (list[at]) onDone(list[at].id)
    } else {
      onEscape(onCancel)(e)
      return
    }
    e.preventDefault()
  }
  return (
    <div className={s.foot}>
      <div className={s.places} id="attach-places" role="listbox" aria-label={tr('기록')} tabIndex={-1}>
        {list.map((x, i) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: 키보드는 검색 칸에서 화살표와 Enter로 고른다
          <div key={x.id} id={`place-${i}`} role="option" tabIndex={-1} aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => onDone(x.id)}>{x.title || tr('제목 없음')}</div>
        ))}
        {!list.length && query && <p className={s.dim}>{tr('찾는 기록이 없습니다.')}</p>}
      </div>
      <div className={s.row}>
        <Input
          autoFocus className={s.grow} role="combobox" aria-label={tr('붙일 기록 찾기')} aria-expanded aria-controls="attach-places"
          aria-activedescendant={list.length ? `place-${at}` : undefined} placeholder={tr('기록 제목')} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey}
        />
        <Button onClick={onCancel}>{tr('취소')}</Button>
      </div>
    </div>
  )
}
