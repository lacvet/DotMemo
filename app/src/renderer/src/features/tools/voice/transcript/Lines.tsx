/** 줄 목록. 5천 줄이어도 보이는 것만 그린다. 고른 글이 든 줄과 초점이 있는 줄, 묶음 이름은 떼지 않는다 */
import { defaultRangeExtractor, type Range, useVirtualizer } from '@tanstack/react-virtual'
import { Info, Play } from 'lucide-react'
import { type KeyboardEvent, type MouseEvent, type ReactElement, type Ref, useImperativeHandle, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { voiceClock, voiceLong } from '../../../../../../shared/tools/voice'
import { type Hit, pieces, type Row } from './model'
import s from './transcript.module.css'

export type Item =
  | { k: 'row'; row: number; hit?: Hit | undefined }
  | { k: 'sect'; same: boolean; count: number }
  | { k: 'tail'; text: string; live: boolean }
  | { k: 'hint'; text: string }

export interface LinesHandle {
  /** 그 줄을 목록 높이의 32% 자리로 굴린다 */
  reveal(row: number, smooth: boolean): void
  /** 그 줄이 보이는지. 위에 있으면 -1, 아래면 1 */
  side(row: number): -1 | 0 | 1
  focus(row: number): void
}
export interface LinesProps {
  ref: Ref<LinesHandle>
  rows: readonly Row[]
  items: readonly Item[]
  /** 듣는 줄. 없으면 -1 */
  on: number
  /** 듣는 줄을 들은 만큼(0~1) */
  share: number
  /** 찾아서 고른 줄. 없으면 -1 */
  pick: number
  /** 소리가 없다. 눌러도 듣지 않는다 */
  mute: boolean
  /** 이 번호부터의 줄은 방금 받아썼다 */
  fresh: number
  play(row: number): void
  /** 고른 줄의 앞뒤를 전체 글에서 본다 */
  around(row: number): void
  /** 첫 줄에서 위로 */
  up(): void
  /** 사람이 굴렸다 */
  moved(): void
}
const keyOfItem = (it: Item): string => (it.k === 'row' ? `r${it.row}${it.hit ? 'h' : ''}` : it.k === 'sect' ? `sect${String(it.same)}` : it.k)
/** 고른 글이 걸친 칸의 번호 */
function selected(box: HTMLElement | null): [number, number] | null {
  const pick = document.getSelection()
  if (!box || !pick || pick.isCollapsed) return null
  const at = (node: Node | null): number | null => {
    const el = node instanceof Element ? node : node?.parentElement
    const li = el?.closest('[data-index]')
    return li && box.contains(li) ? Number(li.getAttribute('data-index')) : null
  }
  const [a, b] = [at(pick.anchorNode), at(pick.focusNode)]
  return a === null || b === null ? null : [Math.min(a, b), Math.max(a, b)]
}

export function Lines(p: LinesProps): ReactElement {
  const box = useRef<HTMLOListElement>(null)
  /** Tab이 머무는 줄 */
  const [stop, setStop] = useState<number | null>(null)
  const focusable = p.items.flatMap((it) => (it.k === 'row' && p.rows[it.row]!.kind !== 'quiet' ? [it.row] : []))
  const tab = p.pick >= 0 ? p.pick : stop !== null && focusable.includes(stop) ? stop : focusable[0]
  const indexOfRow = (row: number): number => p.items.findIndex((it) => it.k === 'row' && it.row === row)
  const extract = (range: Range): number[] => {
    const keep = new Set(defaultRangeExtractor(range))
    p.items.forEach((it, i) => {
      if (it.k === 'sect' || (it.k === 'row' && (it.row === tab || it.row === p.pick))) keep.add(i)
    })
    const sel = selected(box.current)
    if (sel) for (let i = sel[0]; i <= Math.min(sel[1], sel[0] + 400); i++) keep.add(i)
    return [...keep].filter((i) => i < p.items.length).sort((a, b) => a - b)
  }
  const list = useVirtualizer({
    count: p.items.length,
    getScrollElement: () => box.current,
    estimateSize: () => 30,
    overscan: 12,
    rangeExtractor: extract,
    getItemKey: (i) => keyOfItem(p.items[i]!)
  })
  const offset = (row: number): number | null => {
    const i = indexOfRow(row)
    return i < 0 ? null : (list.getOffsetForIndex(i, 'start')?.[0] ?? null)
  }
  const focus = (row: number): void => {
    setStop(row)
    const i = indexOfRow(row)
    if (i < 0) return
    list.scrollToIndex(i, { align: 'auto' })
    // 그려져 있으면 곧바로 옮긴다. 미루면 그 사이에 누른 글쇠가 옮긴 초점을 뒤늦게 가져온다
    const button = (): HTMLElement | null | undefined => box.current?.querySelector<HTMLElement>(`[data-row="${row}"] button`)
    const drawn = button()
    if (drawn) drawn.focus({ preventScroll: true })
    else requestAnimationFrame(() => button()?.focus({ preventScroll: true }))
  }
  useImperativeHandle(p.ref, () => ({
    reveal: (row, smooth) => {
      const el = box.current
      const at = offset(row)
      if (el && at !== null) el.scrollTo({ top: Math.max(0, at - el.clientHeight * 0.32), behavior: smooth ? 'smooth' : 'auto' })
    },
    side: (row) => {
      const el = box.current
      const at = offset(row)
      if (!el || at === null) return 0
      return at + 20 < el.scrollTop ? -1 : at > el.scrollTop + el.clientHeight - 20 ? 1 : 0
    },
    focus
  }))
  const keys = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) p.moved()
    const li = (e.target as Element).closest('[data-row]')
    if (!li || !(e.target as Element).hasAttribute('data-at')) return
    const i = focusable.indexOf(Number(li.getAttribute('data-row')))
    const to =
      e.key === 'ArrowDown'
        ? focusable[i + 1]
        : e.key === 'ArrowUp'
          ? focusable[i - 1]
          : e.key === 'Home'
            ? focusable[0]
            : e.key === 'End'
              ? focusable.at(-1)
              : undefined
    if (to === undefined && !(e.key === 'ArrowUp' && i === 0)) return
    e.preventDefault()
    if (to === undefined) p.up()
    else focus(to)
  }
  const click = (e: MouseEvent, row: number): void => {
    // 글을 고르다가 뗀 것은 듣지 않는다. 글쇠로 누른 것(detail 0)은 그대로 듣는다
    if (p.mute || (e.detail > 0 && document.getSelection()?.toString())) return
    setStop(row)
    p.play(row)
  }
  const near = (row: number, d: number): ReactElement | null => {
    const x = p.rows[row + d]
    return x?.kind === 'line' ? <p className={s.near}>{x.text}</p> : null
  }
  const line = (it: Extract<Item, { k: 'row' }>, i: number): ReactElement => {
    const row = p.rows[it.row]!
    if (row.kind === 'quiet')
      return (
        <li key={keyOfItem(it)} data-index={i} ref={list.measureElement} className={s.gap}>
          {tr('조용한 구간 {length}', { length: voiceLong(row.to - row.from) })}
        </li>
      )
    const missed = row.kind === 'unheard'
    const on = p.on === it.row
    const pick = !!it.hit && p.pick === it.row
    return (
      // biome-ignore lint/a11y/useKeyWithClickEvents: 글쇠는 안의 시각 단추가 받는다
      <li
        key={keyOfItem(it)}
        data-index={i}
        data-row={it.row}
        ref={list.measureElement}
        className={s.line}
        data-kind={missed ? 'missed' : undefined}
        data-new={it.row >= p.fresh || undefined}
        data-on={on || undefined}
        data-pick={pick || undefined}
        aria-current={on || undefined}
        aria-setsize={focusable.length}
        aria-posinset={focusable.indexOf(it.row) + 1}
        style={on ? ({ '--p': p.share } as React.CSSProperties) : undefined}
        onClick={(e) => click(e, it.row)}
      >
        {/* 앞뒤 줄은 CSS가 글의 칸에 둔다. 빈 칸으로 자리를 채우면 앞 줄이 없는 첫 줄에서 글이 좁은 칸으로 밀린다 */}
        {pick && near(it.row, -1)}
        <button
          type="button"
          className={s.at}
          data-at
          tabIndex={tab === it.row ? 0 : -1}
          aria-disabled={p.mute || undefined}
          aria-label={p.mute ? voiceClock(row.from) : tr('{time}부터 듣기', { time: voiceClock(row.from) })}
        >
          <span>{voiceClock(row.from)}</span>
          <Play size={11} />
        </button>
        <p className={s.text} lang={missed ? undefined : 'ko'}>
          {missed ? (
            <>
              {tr('{from}~{to} 구간은 받아쓰지 못했습니다', { from: voiceClock(row.from), to: voiceClock(row.to) })}
              {!p.mute && <small>{tr('눌러서 직접 들어 보세요')}</small>}
            </>
          ) : (
            pieces(row.text, it.hit).map((x, k) => {
              const word = x.num ? <u key={k}>{x.text}</u> : x.text
              return x.hit ? (
                <mark key={k} data-near={x.hit === 'near' || undefined}>
                  {word}
                </mark>
              ) : (
                <span key={k}>{word}</span>
              )
            })
          )}
        </p>
        {pick && (
          <>
            {near(it.row, 1)}
            <button
              type="button"
              className={s.more}
              onClick={(e) => {
                e.stopPropagation()
                p.around(it.row)
              }}
            >
              {tr('이 자리의 앞뒤 보기')}
            </button>
          </>
        )}
      </li>
    )
  }
  const one = (it: Item, i: number): ReactElement => {
    if (it.k === 'row') return line(it, i)
    const key = keyOfItem(it)
    if (it.k === 'sect')
      return (
        <li key={key} data-index={i} ref={list.measureElement} className={s.sect} data-first={it.same || undefined}>
          <b>{it.same ? tr('그대로 맞은 줄') : tr('비슷한 말')}</b>
          <em>{it.count}</em>
          {!it.same && <small>{tr('틀리게 받아쓴 것일 수 있습니다')}</small>}
        </li>
      )
    if (it.k === 'tail')
      return (
        <li key={key} data-index={i} ref={list.measureElement} className={s.tail}>
          {it.live && <i />}
          {it.text}
        </li>
      )
    return (
      <li key={key} data-index={i} ref={list.measureElement} className={s.hint}>
        <Info size={14} />
        <span>{it.text}</span>
      </li>
    )
  }
  // 그리지 않는 곳은 빈 칸으로 채운다. 붙어 있는 묶음 이름이 흐름 안에 남는다
  const out: ReactElement[] = []
  let end = 0
  for (const v of list.getVirtualItems()) {
    if (v.start > end) out.push(<li key={`space-${v.index}`} className={s.spacer} style={{ height: v.start - end }} aria-hidden="true" />)
    out.push(one(p.items[v.index]!, v.index))
    end = v.end
  }
  const rest = list.getTotalSize() - end
  if (rest > 0) out.push(<li key="space-end" className={s.spacer} style={{ height: rest }} aria-hidden="true" />)
  return (
    <ol ref={box} className={s.list} onKeyDown={keys} onWheel={p.moved} onTouchMove={p.moved}>
      {out}
    </ol>
  )
}
