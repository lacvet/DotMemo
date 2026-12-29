/** 통합 검색 창의 결과 목록과 키보드 이동. 빠른 전환, 명령, 본문 검색이 함께 쓴다 */
import { FileText, Pin } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { tr, trLater } from '../../../../shared/i18n'
import type { FileHit } from '../../../../shared/types'
import { isMac } from '../../lib/api'
import { reallyMoved } from '../../lib/hover'
import { trRich } from '../../lib/rich'
import { FileRow, type Files } from '../files'
import type { OpenEvent } from './actions'
import { highlight } from './match'
import s from './palette.module.css'
import { MarkIcon, type Mark } from './route'

export interface Item {
  key: string
  group?: string
  mark: Pick<Mark, 'icon' | 'emoji' | 'color'>
  /** 기록이 든 프로젝트의 색. 아이콘에 입힌다 */
  tint?: string
  title: ReactNode
  detail?: ReactNode
  note?: ReactNode
  /** 맨 위에 고정할 수 있는 항목 */
  pin?: { on: boolean; toggle: () => void }
  run: (e: OpenEvent) => void
  /** 첨부 파일의 줄. 줄 안을 파일 모양으로 그린다 */
  file?: FileHit
  /** 앞 말의 답이라 Enter로 바로 열지 않는다. 첫 줄이면 새 답을 기다려 그 첫 줄을 연다 */
  stale?: boolean
  /** 창을 연 뒤 파일이 처음 나왔다 */
  fresh?: boolean
}
/** 띄어쓰기만 다른 결과 위에 붙이는 이름. 글자 그대로 맞는 것은 늘 이 위에 있다 */
export const SPACED = trLater('띄어쓰기가 다른 기록')
export const Marked = ({ text, terms }: { text: string; terms: readonly string[] }): ReactElement => <>{highlight(text, terms).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>
export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
export interface BodyProps {
  query: string
  setQuery: (q: string) => void
  close: () => void
  input: React.RefObject<HTMLInputElement | null>
  onPeek: (hit: FileHit, text: string) => void
}
/** 파일 줄. Enter는 보기 창, ⌘/Ctrl+Enter와 가운데 단추는 그 기록을 새 탭으로 */
export function fileItems(files: Files, group: string | undefined, fresh: boolean, open: (e: OpenEvent, hit: FileHit) => void): Item[] {
  return files.hits.map((hit) => ({
    key: `f:${hit.attachmentId}`, group, mark: { icon: FileText }, title: hit.fileName, file: hit, stale: files.stale, fresh,
    run: (e) => open(e, hit)
  }))
}
export const toEntry = (e: OpenEvent): boolean => !!e.button || (isMac ? !!e.metaKey : !!e.ctrlKey)
/** 결과 목록과 키보드 이동. 초점은 계속 입력란에 둔다 */
export function Results({ items, input, empty, extra, footer, resetKey, hold = false, onMake }: {
  items: Item[]; input: React.RefObject<HTMLInputElement | null>; empty?: ReactNode; /** 목록 바로 아래 */ extra?: ReactNode; /** 함수면 고른 줄에 맞춰 만든다 */ footer?: ReactNode | ((current: Item | undefined) => ReactNode); resetKey: string
  /** 첫 결과를 아직 모른다. 아무 줄도 고르지 않고, 이때 누른 Enter는 결과가 온 뒤에 첫 줄을 연다 */
  // 기다리는 Enter는 더 치거나, 화살표나 Esc를 누르거나, 입력란을 떠나거나, 창을 닫으면 버린다
  hold?: boolean
  /** Shift+Enter로 적은 이름 그대로 새로 만든다 */
  onMake?: (e: OpenEvent) => void
}): ReactElement {
  /** null이면 아직 직접 고르지 않았다 */
  const [at, setAt] = useState<number | null>(null)
  const waiting = useRef<{ how: OpenEvent; typed: string } | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const byKey = useRef(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 검색어가 바뀌면 첫 결과로 돌아간다
  useEffect(() => setAt(null), [resetKey])
  const cur = Math.min(at ?? (hold ? -1 : 0), items.length - 1)
  useEffect(() => {
    const w = waiting.current
    if (!w || hold || items[0]?.stale) return
    waiting.current = null
    if (input.current?.value === w.typed) items[0]?.run(w.how)
  }, [hold, items, input])
  useEffect(() => {
    if (byKey.current) list.current?.querySelector(`[data-at="${cur}"]`)?.scrollIntoView({ block: 'nearest' })
    if (cur < 0) input.current?.removeAttribute('aria-activedescendant')
    else input.current?.setAttribute('aria-activedescendant', `palette-${cur}`)
  }, [cur, input])
  // 고정하거나 풀어 목록이 밀려도 고르던 항목에 머문다
  const curKey = useRef<{ key?: string; at?: number; reset: string }>({ reset: resetKey })
  useLayoutEffect(() => {
    const was = curKey.current
    const moved = was.reset === resetKey && items[cur]?.key !== was.key && was.at === cur ? items.findIndex((x) => x.key === was.key) : -1
    if (moved >= 0) setAt(moved)
    curKey.current = { key: items[moved >= 0 ? moved : cur]?.key, at: moved >= 0 ? moved : cur, reset: resetKey }
  }, [items, cur, resetKey])
  const latest = useRef({ items, cur, hold, onMake })
  latest.current = { items, cur, hold, onMake }
  useEffect(() => {
    const el = input.current
    if (!el) return
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.isComposing) return
      const { items: list, cur: i, hold: wait, onMake: make } = latest.current
      if (e.key === 'Escape') waiting.current = null
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && list.length) {
        e.preventDefault()
        byKey.current = true
        waiting.current = null
        setAt(i < 0 && e.key === 'ArrowUp' ? list.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const how = { metaKey: e.metaKey, ctrlKey: e.ctrlKey, button: 0 }
        if (e.shiftKey && make) make(how)
        else if (i < 0 ? wait : i === 0 && list[0]!.stale) waiting.current = { how, typed: el.value }
        else if (!list[i]?.stale) list[i]?.run(how)
      }
    }
    const drop = (): void => { waiting.current = null }
    el.addEventListener('keydown', onKey)
    el.addEventListener('blur', drop)
    return () => {
      el.removeEventListener('keydown', onKey)
      el.removeEventListener('blur', drop)
    }
  }, [input])
  return (
    <>
      <div className={s.scroll}>
        <div ref={list} id="palette-list" role="listbox" aria-label={tr('결과')} className={s.list} onMouseMove={(e) => { if (reallyMoved(e)) byKey.current = false }}>
          {items.map((it, i) => (
            <div key={it.key} role="presentation" className={s.line} data-fresh={it.fresh || undefined}>
              {it.group && it.group !== items[i - 1]?.group && <h4>{it.group}</h4>}
              <button type="button" role="option" id={`palette-${i}`} data-at={i} tabIndex={-1} aria-selected={i === cur} onMouseMove={(e) => { if (i !== cur && reallyMoved(e)) setAt(i) }} onClick={(e) => it.run(e)} onAuxClick={(e) => { if (e.button === 1) it.run(e) }}>
                {it.file ? <FileRow hit={it.file} /> : (
                  <>
                    <span className={s.icon} style={it.tint ? ({ '--tint': it.tint } as CSSProperties) : undefined}><MarkIcon mark={it.mark} /></span>
                    <span className={s.text}><strong className="truncate">{it.title}</strong>{it.detail && <small>{it.detail}</small>}</span>
                    {it.note && <span className={s.note}>{it.note}</span>}
                  </>
                )}
                {it.pin && <span className={s.pinSpace} />}
              </button>
              {it.pin && <button type="button" tabIndex={-1} className={s.pin} data-on={it.pin.on} aria-label={it.pin.on ? tr('고정 해제') : tr('맨 위에 고정')} title={it.pin.on ? tr('고정 해제') : tr('맨 위에 고정')} onMouseMove={(e) => { if (i !== cur && reallyMoved(e)) setAt(i) }} onClick={() => { it.pin!.toggle(); input.current?.focus() }}><Pin size={14} /></button>}
            </div>
          ))}
          {!items.length && empty}
        </div>
        {extra}
      </div>
      <footer className={s.foot}>
        {(typeof footer === 'function' ? footer(items[cur]) : footer) ?? <><span>{trRich('<kbd>↑↓</kbd> 이동', { kbd: (x) => <kbd>{x}</kbd> })}</span><span>{trRich('<kbd>Enter</kbd> 열기', { kbd: (x) => <kbd>{x}</kbd> })}</span><span><kbd>{isMac ? '⌘' : 'Ctrl+'}Enter</kbd>{' '}{tr('새 탭')}</span>{onMake && <span><kbd>{isMac ? '⇧' : 'Shift+'}Enter</kbd>{' '}{tr('새 기록')}</span>}<span className={s.push}>{trRich('<kbd>></kbd> 명령', { kbd: (x) => <kbd>{x}</kbd> })}</span></>}
      </footer>
    </>
  )
}
