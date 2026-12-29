import { listed, tr } from '../../../../shared/i18n'
import { useQuery } from '@tanstack/react-query'
import { ChartNoAxesColumn } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent, type ReactElement, type ReactNode } from 'react'
import { api, type StatsOverview } from '../../lib/api'
import { fileSize, friendlyDate } from '../../lib/format'
import { trRich } from '../../lib/rich'
import { useStats } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { Button, Dot, EmptyState, Rolling, STATUS_COLOR } from '../../ui'
import { STATUS_LABEL } from '../../../../shared/types'
import { openCalendarAt } from './calendar-date'
import { monthName, num as n, slashDay, weekdays, yearMonth } from '../../../../shared/i18n/dates'
import { addMonths, weekdaysFrom } from './model/dates'
import { heatCell, heatLevel, heatWeeks, highlights, niceTicks, recentWeeks, topWithRest, trimMonths } from './model/stats'
import { Failed, Loaded, Page, PageHead } from './parts'
import p from './parts.module.css'
import r from './rows.module.css'
import s from './StatsPage.module.css'

interface Tip { x: number; y: number; value: string; label: string }
type Show = (value: string, label: string) => { onPointerEnter: (e: PointerEvent<Element>) => void; onPointerLeave: () => void; onFocus: (e: FocusEvent<Element>) => void; onBlur: () => void }
function useTip(): { tip: Tip | null; show: Show } {
  const [tip, setTip] = useState<Tip | null>(null)
  const at = (el: Element, value: string, label: string): void => { const b = el.getBoundingClientRect(); setTip({ x: Math.max(80, Math.min(window.innerWidth - 80, b.left + b.width / 2)), y: b.top, value, label }) }
  return { tip, show: (value, label) => ({ onPointerEnter: (e) => at(e.currentTarget, value, label), onPointerLeave: () => setTip(null), onFocus: (e) => at(e.currentTarget, value, label), onBlur: () => setTip(null) }) }
}
/** 모든 차트는 같은 숫자를 표로도 볼 수 있다 */
function Chart({ title, note, tools, head, rows, children }: { title: string; note?: string; tools?: ReactNode; head: string[]; rows: (string | number)[][]; children: ReactNode }): ReactElement {
  const [table, setTable] = useState(false)
  return (
    <section className={s.chart} aria-label={title}>
      <div className={s.chartHead}><h2>{title}</h2>{note && <p>{note}</p>}<span />{tools}<Button size="sm" variant="ghost" aria-pressed={table} onClick={() => setTable(!table)}>{table ? tr('차트로 보기') : tr('표로 보기')}</Button></div>
      {table ? <div className={s.table}><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((v, k) => <td key={k}>{typeof v === 'number' ? n(v) : v}</td>)}</tr>)}</tbody></table></div> : children}
    </section>
  )
}

const bold = (x: ReactNode): ReactNode => <b>{x}</b>
function Heatmap({ all: whole, byWeekday }: { all: StatsOverview['daily']; byWeekday: number[] }): ReactElement {
  const { tip, show } = useTip()
  const box = useRef<HTMLDivElement>(null)
  const { list: daily, weeks: span } = useMemo(() => recentWeeks(whole), [whole])
  const weeks = useMemo(() => heatWeeks(daily), [daily])
  const [width, setWidth] = useState(1000)
  const cell = heatCell(width, span)
  const facts = highlights(daily, byWeekday)
  const last = daily.at(-1)?.date ?? ''
  const [cursor, setCursor] = useState(last)
  const by = useMemo(() => new Map(daily.map((d) => [d.date, d])), [daily])
  // 폭이 바뀌어도 최근 날짜를 보인다. 직접 옮긴 뒤에는 그 자리에 둔다
  const moved = useRef(false)
  useEffect(() => {
    const el = box.current!
    const keep = (): void => { if (!moved.current) el.scrollLeft = el.scrollWidth }
    const watch = new ResizeObserver(() => { setWidth(el.parentElement!.clientWidth); keep() })
    watch.observe(el.parentElement!)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  const move = (d: string): void => { if (by.has(d)) { setCursor(d); requestAnimationFrame(() => box.current?.querySelector<SVGElement>(`[data-date="${d}"]`)?.focus()) } }
  const all = daily.map((d) => d.date)
  const at = (i: number): number => Math.round(i * cell)
  return (
    <div className={s.activity}>
      <div className={s.scrollX} ref={box} onScroll={(e) => { const el = e.currentTarget; moved.current = el.scrollLeft + el.clientWidth < el.scrollWidth - 2 }}>
        {/* biome-ignore lint/a11y/useSemanticElements: SVG 안의 버튼 묶음이다 */}
        <svg className={s.heat} width={at(weeks.length) + 24} height={at(7) + 20} role="group" aria-label={tr('날짜별 기록 수. 화살표로 이동, Enter로 그날 달력 열기')}>
          {weeks.map((w, i) => w.month && <text key={w.month} x={24 + at(i)} y={11}>{monthName(w.month)}</text>)}
          {[1, 3, 5].map((d) => <text key={d} x={0} y={20 + at(d) + cell / 2 + 3}>{weekdaysFrom(0)[d]}</text>)}
          {weeks.map((w, i) => w.days.map((d, k) => d && (
            // biome-ignore lint/a11y/useSemanticElements: SVG 안의 칸이라 button을 쓸 수 없다
            <rect
              key={d.date} data-date={d.date} x={24 + at(i)} y={20 + at(k)} width={Math.floor(cell) - 3} height={Math.floor(cell) - 3} rx={3} style={{ fill: `var(--heat-${heatLevel(d.entries)})` }} role="button" tabIndex={d.date === cursor ? 0 : -1}
              aria-label={listed([friendlyDate(d.date), tr('기록 {n}개', { n: d.entries })])} {...show(tr('기록 {n}개', { n: n(d.entries) }), `${friendlyDate(d.date)} · ${tr('단어 {n}개', { n: n(d.words) })}`)} onClick={() => openCalendarAt(d.date)}
              onKeyDown={(e) => {
                const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]
                if (step) { e.preventDefault(); const to = all[all.indexOf(d.date) + step]; if (to) move(to) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCalendarAt(d.date) }
              }}
            />
          )))}
        </svg>
      </div>
      <div className={s.facts} data-beside={span < 53}>
        <p>{span === 53 ? trRich('<b>{n}일</b>한 해 동안 기록한 날', { n: n(facts.days), b: bold }) : trRich('<b>{n}일</b>지난 {weeks}주 동안 기록한 날', { n: n(facts.days), weeks: span, b: bold })}</p>
        {facts.best && <p>{trRich('<b>{n}개</b>가장 많이 쓴 날 <day/>', { n: n(facts.best.entries), b: bold, day: () => <button type="button" onClick={() => openCalendarAt(facts.best!.date)}>{friendlyDate(facts.best!.date)}</button> })}</p>}
        {facts.weekday !== null && <p>{trRich('<b>{day}</b>기록이 가장 많은 요일', { day: weekdays('long')[facts.weekday]!, b: bold })}</p>}
        <div className={s.scale} aria-hidden>{tr('적음')}{[0, 1, 2, 3, 4].map((l) => <i key={l} style={{ background: `var(--heat-${l})` }} />)}{tr('많음')}</div>
      </div>
      {tip && <TipBox tip={tip} />}
    </div>
  )
}
const TipBox = ({ tip }: { tip: Tip }): ReactElement => <div className={s.tip} style={{ left: tip.x, top: tip.y }} role="tooltip"><strong>{tip.value}</strong><span>{tip.label}</span></div>

const H = 160
/** 막대 하나가 한 구간. 값 축은 0에서 시작하고 가장 큰 값에만 숫자를 붙인다 */
function Columns({ data, text, every = 1 }: { data: readonly { label: string; name: string; value: number }[]; text: (v: number) => string; every?: number }): ReactElement {
  const { tip, show } = useTip()
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(700)
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect() }, [])
  const max = Math.max(...data.map((d) => d.value), 1)
  const ticks = niceTicks(max)
  const top = ticks.at(-1)!
  const left = 48
  const slot = (w - left) / data.length
  const bar = Math.max(2, Math.min(32, slot - 2))
  const y = (v: number): number => 8 + (H - 8) * (1 - v / top)
  const peak = data.findIndex((d) => d.value === max)
  return (
    <div ref={box}>
      {/* biome-ignore lint/a11y/useSemanticElements: SVG 안의 막대 묶음이다 */}
      <svg className={s.plot} height={H + 24} role="group">
        <g className={s.axis}>
          {ticks.map((t) => <g key={t}><line className={s.grid} x1={left} x2={w} y1={y(t)} y2={y(t)} /><text x={left - 8} y={y(t) + 4} textAnchor="end">{t >= 10000 ? n(t, { notation: 'compact', maximumFractionDigits: 3, useGrouping: true }) : n(t)}</text></g>)}
          {data.map((d, i) => i % every === 0 && <text key={d.name} x={left + slot * (i + 0.5)} y={H + 18} textAnchor="middle">{d.label}</text>)}
        </g>
        {data.map((d, i) => {
          const x = left + slot * i + (slot - bar) / 2
          const h = H - y(d.value)
          const c = Math.min(4, bar / 2, h)
          return (
            <g key={d.name}>
              {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: 키보드로도 막대 값을 읽을 수 있어야 한다 */}
              <rect className={s.slot} x={left + slot * i} y={0} width={slot} height={H} tabIndex={0} role="img" aria-label={`${d.name} ${text(d.value)}`} {...show(text(d.value), d.name)} />
              {d.value > 0 && <path className={s.col} pointerEvents="none" d={`M${x},${H}V${H - h + c}q0,${-c} ${c},${-c}H${x + bar - c}q${c},0 ${c},${c}V${H}Z`} />}
              {i === peak && d.value > 0 && <text x={x + bar / 2} y={y(d.value) - 5} textAnchor="middle" style={{ fill: 'var(--text-2)', fontSize: 11 }}>{n(d.value)}</text>}
            </g>
          )
        })}
      </svg>
      {tip && <TipBox tip={tip} />}
    </div>
  )
}
function Bars({ data, max = Math.max(...data.map((d) => d.value), 1) }: { data: { key: string; name: string; color?: string; value: number; title?: string; open?: () => void }[]; max?: number }): ReactElement {
  return (
    <div className={s.bars}>
      {data.map((d) => {
        const body = <><span className={s.barName}>{d.color && <Dot color={d.color} />}<span className="truncate">{d.name}</span></span><span className={s.barTrack}>{d.value > 0 && <i style={{ width: `calc((100% - 56px) * ${d.value / max})`, ...(d.color && { background: d.color }) }} />}<span>{n(d.value)}</span></span></>
        return d.open ? <button key={d.key} type="button" className={s.barRow} title={d.title} onClick={d.open}>{body}</button> : <div key={d.key} className={s.barRow} title={d.title}>{body}</div>
      })}
    </div>
  )
}

function Words(): ReactElement {
  const q = useQuery({ queryKey: ['stats', 'words'], queryFn: () => api.stats.wordFrequency(null, 20) })
  if (q.isError) return <Failed failed={tr('자주 쓴 단어를 불러오지 못했습니다')} error={q.error} retry={() => void q.refetch()} />
  if (q.data && !q.data.length) return <Chart title={tr('자주 쓴 단어')} head={[tr('단어'), tr('횟수')]} rows={[]}><p className={r.none}>{tr('아직 반복해서 쓴 단어가 없습니다.')}</p></Chart>
  const list = q.data ?? []
  const half = Math.ceil(list.length / 2)
  const max = list.map((w) => ({ key: w.word, name: w.word, value: w.count }))
  return (
    <Chart title={tr('자주 쓴 단어')} note={tr('모든 기록 기준')} head={[tr('단어'), tr('횟수')]} rows={list.map((w) => [w.word, w.count])}>
      <div className={s.pair}>{[max.slice(0, half), max.slice(half)].map((d, i) => <div key={i}>{!!d.length && <Bars data={d} max={max[0]!.value} />}</div>)}</div>
    </Chart>
  )
}

function Overview({ d }: { d: StatsOverview }): ReactElement {
  const [unit, setUnit] = useState<'day' | 'month'>('month')
  const open = useUi((x) => x.open)
  const months = useMemo(() => {
    const by = new Map(d.byMonth.map((m) => [m.month, m]))
    const end = d.byMonth.map((m) => m.month).sort().at(-1) ?? d.daily.at(-1)?.date.slice(0, 7) ?? '2026-01'
    return trimMonths(Array.from({ length: 12 }, (_, i) => addMonths(end, i - 11)).map((month) => ({ month, value: by.get(month)?.words ?? 0 })))
  }, [d])
  const shown = months.map((m) => ({ label: monthName(m.month), name: yearMonth(m.month), value: m.value }))
  const days = d.daily.slice(-30).map((x) => ({ label: slashDay(x.date), name: friendlyDate(x.date), value: x.words }))
  const trend = unit === 'month' ? shown : days
  const projects = topWithRest(d.byProject, 8, (x) => x.entries)
  const inDays = (v: number): string => tr('{n}일', { n: n(v) })
  const inPieces = (v: number): string => tr('{n}개@@큰 숫자', { n: n(v) })
  const [last, now] = d.byMonth.slice(-2).map((m) => m.entries)
  const figures: [string, number, (v: number) => string, string][] = [
    [tr('기록'), d.totalEntries, inPieces, tr('이번 달 {now}개, 지난달 {last}개', { now: n(now ?? 0), last: n(last ?? 0) })], [tr('연속 기록'), d.currentStreak, inDays, tr('가장 길게 {days}', { days: inDays(d.longestStreak) })],
    [tr('단어'), d.totalWords, inPieces, tr('기록 하나에 {n}개꼴', { n: n(Math.round(d.totalWords / d.totalEntries)) })], [tr('첨부'), d.attachmentBytes, fileSize, d.voiceBytes ? tr('파일 {n}개, 회의 녹음 {size}', { n: n(d.totalAttachments), size: fileSize(d.voiceBytes) }) : tr('파일 {n}개', { n: n(d.totalAttachments) })]
  ]
  return (
    <>
      <dl className={s.nums}>{figures.map(([k, v, text, more]) => <div key={k}><dt>{k}</dt><dd><Rolling value={v} text={text} fromZero /></dd><dd className={s.more}>{more}</dd></div>)}</dl>
      <Chart title={tr('활동@@통계')} note={tr('칸을 누르면 그날 달력이 열립니다')} head={[tr('날짜'), tr('기록'), tr('단어')]} rows={d.daily.filter((x) => x.entries).reverse().map((x) => [x.date, x.entries, x.words])}><Heatmap all={d.daily} byWeekday={d.byWeekday} /></Chart>
      <Chart
        title={tr('쓴 단어 수')} note={tr('기록 날짜 기준')}
        tools={(['month', 'day'] as const).map((u) => <Button key={u} size="sm" variant={unit === u ? 'default' : 'ghost'} aria-pressed={unit === u} onClick={() => setUnit(u)}>{u === 'month' ? tr('{n}개월', { n: shown.length }) : tr('{n}일', { n: 30 })}</Button>)}
        head={[tr('기간'), tr('단어')]} rows={trend.map((x) => [x.name, x.value])}>
        <Columns data={trend} text={(v) => tr('{n}개@@단어', { n: n(v) })} every={unit === 'month' ? 1 : 5} />
      </Chart>
      <div className={s.pair}>
        <Chart title={tr('프로젝트별 기록')} head={[tr('프로젝트'), tr('기록'), tr('단어')]} rows={d.byProject.map((x) => [x.name, x.entries, x.words])}>
          <Bars data={[...projects.top.map((x) => ({ key: x.projectId ?? '', name: x.name, color: x.color, value: x.entries, title: tr('{name}: 기록 {entries}개, 단어 {words}개', { name: x.name, entries: n(x.entries), words: n(x.words) }), open: () => open({ type: 'collection', scope: x.projectId ? `project:${x.projectId}` : 'unassigned' }) })), ...(projects.rest ? [{ key: '…', name: tr('그 밖의 {n}개', { n: projects.restCount }), color: 'var(--text-3)', value: projects.rest }] : [])]} />
        </Chart>
        <div>
          <Chart title={tr('상태별 기록')} head={[tr('상태'), tr('기록')]} rows={d.byStatus.map((x) => [tr(STATUS_LABEL[x.status]), x.entries])}><Bars data={d.byStatus.map((x) => ({ key: x.status, name: tr(STATUS_LABEL[x.status]), color: STATUS_COLOR[x.status], value: x.entries }))} /></Chart>
          <Chart title={tr('요일별 기록')} head={[tr('요일@@하나'), tr('기록')]} rows={d.byWeekday.map((v, i) => [weekdays('long')[i]!, v])}><Bars data={d.byWeekday.map((v, i) => ({ key: String(i), name: weekdays('long')[i]!, value: v }))} /></Chart>
        </div>
      </div>
      <Words />
    </>
  )
}
export function StatsPage(): ReactElement {
  const q = useStats()
  return (
    <Page label={tr('통계')}>
      <PageHead icon={ChartNoAxesColumn} title={tr('통계')} />
      <div className={`${p.scroll} edge`}>
        <div className={r.narrow}>
          <Loaded q={q} failed={tr('통계를 불러오지 못했습니다')}>{(d) => (d.totalEntries ? <Overview d={d} /> : <EmptyState icon={ChartNoAxesColumn} title={tr('아직 통계가 없습니다')}><p className={p.small}>{tr('기록을 쓰면 활동과 단어 수가 여기에 그려집니다.')}</p></EmptyState>)}</Loaded>
        </div>
      </div>
    </Page>
  )
}
