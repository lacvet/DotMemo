import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react'
import { showTitle } from '../../../../../shared/day-title'
import { rowStart, weekOf } from '../../../../../shared/week'
import { api, type EntrySummary } from '../../../lib/api'
import { addDays, friendlyDate, localDate } from '../../../lib/format'
import { toast, toastError } from '../../../lib/toast'
import { useWeeks, weekText } from '../../../lib/weeks'
import { Button } from '../../../ui'
import { change } from '../actions'
import { changeFor, isTold, readValue, type Change } from '../model/fields'
import { addMonths, dayDiff, dragBar, monthLabel, monthOf, weekendAt } from '../model/dates'
import { EntryTitle } from '../parts'
import { ValueView } from './cells'
import { useRowActions, visibleFields } from './shared'
import { useColl } from './state'
import s from './views.module.css'
import { tr, trLater } from '../../../../../shared/i18n'

const SCALE = { week: 40, month: 20, quarter: 7 } as const
const SCALE_LABEL = { week: trLater('주'), month: trLater('월'), quarter: trLater('분기') } as const
interface Bar {
  entry: EntrySummary
  start: string
  end: string
}

/** 막대 끌기 = 이동, 양 끝 끌기 = 기간 조절. 키보드: Alt+←/→ = 하루 이동, Alt+Shift+←/→ = 끝 날짜 조절 */
export function TimelineView(): ReactElement {
  const c = useColl()
  const box = useRef<HTMLDivElement>(null)
  const startF = c.map.get(c.cfg.startField ?? 'entryDate') ?? c.map.get('entryDate')!
  const endF = c.cfg.endField && c.cfg.endField !== startF.key ? c.map.get(c.cfg.endField) : undefined
  const scale = c.cfg.scale ?? 'month'
  const px = SCALE[scale]
  const today = localDate()
  const fields = visibleFields(c)
  const { bars, undated } = useMemo(() => {
    const bars: Bar[] = []
    let undated = 0
    for (const entry of c.rows) {
      const a = readValue(entry, startF, c.values) as string | null
      const b = endF ? (readValue(entry, endF, c.values) as string | null) : null
      const start = a ?? b
      if (!start) { undated++; continue }
      bars.push({ entry, start, end: b && b > start ? b : start })
    }
    // 시작이 빠른 것부터 보여야 막대가 계단처럼 이어진다
    bars.sort((x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0))
    return { bars, undated }
  }, [c.rows, c.values, startF, endF])
  const [from, days] = useMemo(() => {
    let lo = today
    let hi = today
    for (const b of bars) { if (b.start < lo) lo = b.start; if (b.end > hi) hi = b.end }
    const a = `${addMonths(monthOf(lo), -1)}-01`
    return [a, dayDiff(a, `${addMonths(monthOf(hi), 3)}-01`)]
  }, [bars, today])
  const order = useMemo(() => bars.map((b) => b.entry.id), [bars])
  const act = useRowActions(c, order)
  const weeks = useWeeks()
  /** 머리의 높이. 주차를 보이면 달과 날짜 사이에 한 줄이 더 생긴다 */
  const top = weeks.on ? 62 : 44
  const rowV = useVirtualizer({ count: bars.length, getScrollElement: () => box.current, estimateSize: () => 36, overscan: 10, scrollMargin: top, scrollPaddingStart: top, paddingEnd: 72 })
  const months = useMemo(() => {
    const out: { m: string; x: number; w: number }[] = []
    for (let m = monthOf(from), x = 0; x < days; m = addMonths(m, 1)) { const w = dayDiff(`${m}-01`, `${addMonths(m, 1)}-01`); out.push({ m, x, w }); x += w }
    return out
  }, [from, days])
  const [view, setView] = useState({ x: 0, w: 1200 })
  const goTo = (d: string, smooth = false): void => box.current?.scrollTo({ left: dayDiff(from, d) * px - box.current.clientWidth / 3, behavior: smooth ? 'smooth' : 'auto' })
  // 처음 열거나 배율을 바꾸면 오늘 근처로 맞추고, 오늘 이후 첫 막대가 보이게 한다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 기록이 바뀔 때마다 스크롤을 되돌리지 않는다
  useLayoutEffect(() => {
    const i = bars.findIndex((b) => b.end >= addDays(today, -7))
    goTo(today)
    if (i > 3) rowV.scrollToIndex(i - 2, { align: 'start' })
  }, [px, from])
  useEffect(() => {
    const el = box.current!
    const on = (): void => setView((v) => (Math.abs(v.x - el.scrollLeft) > 200 || v.w !== el.clientWidth ? { x: el.scrollLeft, w: el.clientWidth } : v))
    on()
    el.addEventListener('scroll', on, { passive: true })
    const ro = new ResizeObserver(on)
    ro.observe(el)
    return () => { el.removeEventListener('scroll', on); ro.disconnect() }
  }, [])
  const [drag, setDrag] = useState<{ id: string; mode: 'move' | 'start' | 'end'; days: number } | null>(null)
  const moved = useRef(false)

  const commit = (b: Bar, mode: 'move' | 'start' | 'end', n: number): void => {
    if (!n) return
    const next = dragBar(mode, b.start, b.end, n)
    // 속성이 둘이면 각각 저장해야 하므로 한 기록에 두 번 쓴다
    const writes: (Change | null)[] = []
    const had = endF ? readValue(b.entry, endF, c.values) : null
    if (mode !== 'end') writes.push(changeFor(startF, next.start))
    if (endF && (mode !== 'start' || !had) && (had || mode === 'end')) writes.push(changeFor(endF, next.end))
    const prev: (Change | null)[] = [changeFor(startF, readValue(b.entry, startF, c.values)), endF ? changeFor(endF, had) : null]
    const apply = async (list: (Change | null)[]): Promise<void> => { for (const w of list) if (w) await change([b.entry], () => w, { values: {} }) }
    void apply(writes).then(() => toast(tr('{friendlyDate}{x}로 바꿨습니다.', { friendlyDate: friendlyDate(next.start), x: next.end > next.start ? ` – ${friendlyDate(next.end)}` : '' }), { label: tr('실행 취소'), run: () => void restore(prev) }))
    const restore = async (list: (Change | null)[]): Promise<void> => {
      try {
        for (const w of list) {
          if (w?.patch) await api.entries.update(b.entry.id, w.patch)
          if (w?.prop) await api.properties.setValue(b.entry.id, w.prop.id, w.prop.value)
        }
      } catch (e) { toastError(e) }
    }
  }
  const grab = (e: PointerEvent<HTMLElement>, b: Bar, mode: 'move' | 'start' | 'end'): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    const el = e.currentTarget
    const x0 = e.clientX
    const scroll0 = box.current!.scrollLeft
    let n = 0
    moved.current = false
    el.setPointerCapture(e.pointerId)
    const onMove = (x: globalThis.PointerEvent): void => {
      const dx = x.clientX - x0 + box.current!.scrollLeft - scroll0
      if (!moved.current && Math.abs(dx) < 4) return
      moved.current = true
      n = Math.round(dx / px)
      setDrag({ id: b.entry.id, mode, days: n })
    }
    const stop = (save: boolean): void => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onEsc, true)
      setDrag(null)
      if (save && moved.current) commit(b, mode, n)
    }
    const onUp = (): void => stop(true)
    const onEsc = (k: globalThis.KeyboardEvent): void => { if (k.key === 'Escape') { k.stopPropagation(); stop(false) } }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', () => stop(false), { once: true })
    window.addEventListener('keydown', onEsc, true)
  }
  const onKey = (i: number, b: Bar, e: KeyboardEvent): void => {
    const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (side && e.altKey) { e.preventDefault(); e.stopPropagation(); commit(b, e.shiftKey ? 'end' : 'move', side); return }
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (step && bars[i + step]) {
      e.preventDefault()
      rowV.scrollToIndex(i + step)
      requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-i="${i + step}"]`)?.focus())
    } else act.onKey(b.entry.id, e)
  }
  const makeEnd = async (): Promise<void> => {
    try {
      const d = await api.properties.saveDef({ name: tr('종료일'), type: 'date', projectId: c.projectId })
      c.update({ endField: `prop:${d.id}` })
    } catch (e) { toastError(e) }
  }
  const width = days * px
  /** 보이는 자리의 주. 달력과 같은 요일에 시작한다 */
  const shownWeeks = (): ReactElement[] => {
    const out: ReactElement[] = []
    for (let d = rowStart(addDays(from, Math.max(0, Math.floor((view.x - 600) / px))), weeks.rule.start); dayDiff(from, d) < days && dayDiff(from, d) * px < view.x + view.w + 600; d = addDays(d, 7)) {
      const w = weekOf(d, weeks.rule)
      out.push(<div key={d} className={s.tlWeek} title={weekText(w)} style={{ left: dayDiff(from, d) * px, width: 7 * px }}>{tr('{week}주', { week: w.week })}</div>)
    }
    return out
  }
  const near = (x: number, w: number): boolean => (x + w) * px > view.x - 600 && x * px < view.x + view.w + 600
  const dates = c.fields.filter((f) => f.kind === 'date' && f.editable)
  return (
    <div className={s.body}>
      <div className={s.tlTools}>
        {/* biome-ignore lint/a11y/useSemanticElements: 버튼 묶음이다 */}
        <span className={s.seg} role="group" aria-label={tr('배율')}>{(Object.keys(SCALE) as (keyof typeof SCALE)[]).map((k) => <button key={k} type="button" aria-pressed={k === scale} onClick={() => c.update({ scale: k })}>{tr(SCALE_LABEL[k])}</button>)}</span>
        <Button size="sm" variant="ghost" onClick={() => goTo(today, true)}>{tr('오늘')}</Button>
        <span style={{ flex: 1 }} />
        {undated > 0 && <span>{tr('날짜 없는 기록 {undated}개', { undated })}</span>}
        {!endF && (dates.length > 1 ? <span>{tr('보기 설정에서 끝 날짜를 고르면 기간으로 표시됩니다')}</span> : <Button size="sm" variant="ghost" onClick={() => void makeEnd()}>{tr('종료일 속성 만들기')}</Button>)}
      </div>
      <div className={s.tl} ref={box} data-testid="timeline-scroller">
        <div className={s.tlHead} data-weeks={weeks.on || undefined} style={{ width }}>
          {weeks.on && shownWeeks()}
          {months.filter((m) => near(m.x, m.w)).map((m) => <div key={m.m} className={s.tlMonth} style={{ left: m.x * px, width: m.w * px }}><span>{monthLabel(m.m)}</span></div>)}
          {months.filter((m) => near(m.x, m.w)).flatMap((m) => Array.from({ length: m.w }, (_, i) => i).filter((i) => scale === 'week' || (scale === 'month' ? true : i % 7 === 0 && m.w - i > 3)).map((i) => {
            const d = addDays(`${m.m}-01`, i)
            return <div key={d} className={s.tlDay} data-today={d === today} style={{ left: (m.x + i) * px - (scale === 'quarter' ? 8 : 0), width: scale === 'quarter' ? 24 : px }}><b style={{ fontWeight: 'inherit' }}>{i + 1}</b></div>
          }))}
        </div>
        <div style={{ position: 'relative', width, height: Math.max(rowV.getTotalSize(), 200) }}>
          {scale !== 'quarter' && <span className={s.tlWeekend} style={{ backgroundSize: `${7 * px}px 100%`, backgroundPositionX: weekendAt(from) * px }} />}
          {months.filter((m) => near(m.x, m.w)).map((m) => <span key={m.m} className={s.tlLine} style={{ left: m.x * px }} />)}
          <span className={s.tlNow} style={{ left: dayDiff(from, today) * px + px / 2 - 1 }} />
          {rowV.getVirtualItems().map((r) => {
            const b = bars[r.index]!
            const d = drag?.id === b.entry.id ? dragBar(drag.mode, b.start, b.end, drag.days) : b
            const x = dayDiff(from, d.start) * px
            const w = (dayDiff(d.start, d.end) + 1) * px
            const color = b.entry.projectId ? c.projects.get(b.entry.projectId)?.color : undefined
            return (
              <div key={b.entry.id} className={s.tlRow} style={{ transform: `translateY(${r.start - top}px)` }}>
                {/* biome-ignore lint/a11y/useSemanticElements: 안에 끝 조절 손잡이가 있어 button으로 만들 수 없다 */}
                <div
                  className={s.bar} data-point={d.end === d.start} role="button" data-i={r.index} tabIndex={r.index === rowV.range?.startIndex ? 0 : -1} data-entry-id={b.entry.id} data-drag={drag?.id === b.entry.id} aria-label={d.end > d.start ? tr('{title}, {from}부터 {to}까지', { title: showTitle(b.entry.title), from: friendlyDate(d.start), to: friendlyDate(d.end) }) : `${showTitle(b.entry.title)}, ${friendlyDate(d.start)}`}
                  style={{ left: x, width: Math.max(w - 2, 10), '--c': color ?? 'var(--text-3)' } as CSSProperties} title={`${friendlyDate(d.start)}${d.end > d.start ? ` – ${friendlyDate(d.end)}` : ''}`}
                  onPointerDown={(e) => grab(e, b, 'move')} onClick={(e) => { if (moved.current) { moved.current = false; return } act.onClick(b.entry.id, e) }} onKeyDown={(e) => onKey(r.index, b, e)}
                >
                  <span className={s.edge} style={{ left: 0 }} data-edge="start" onPointerDown={(e) => grab(e, b, 'start')} hidden={!endF} />
                  <span className={s.barLabel} data-out={w < 64} style={w < 64 ? { marginLeft: Math.max(w, 12) } : undefined}><EntryTitle entry={b.entry} icon={!!b.entry.icon} />{fields.filter((f) => isTold(b.entry, f, c.values[b.entry.id])).map((f) => <ValueView key={f.key} field={f} entry={b.entry} props={c.values[b.entry.id]} />)}</span>
                  <span className={s.edge} style={{ right: 0 }} data-edge="end" onPointerDown={(e) => grab(e, b, 'end')} hidden={!endF} />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
