/** 분기, 반기, 연간 정리. 프로젝트마다 접어 두고, 줄이 많으면 달마다 고르게 몇 줄만 보인다. 보이는 만큼만 복사하고 저장한다 */
import { listed, named, tr } from '../../../../shared/i18n'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { type CSSProperties, type ReactElement, useId, useMemo, useRef, useState } from 'react'
import {
  byMonth, countOf, countsText, lineText, monthsOf, onlyMonth, pickLines, projectName, REVIEW_PARTS, reviewMarkdown, reviewRows, type ReviewShape, totalOf, whenOf
} from '../../../../shared/review'
import { monthName, monthTick, num, yearMonth } from '../../../../shared/i18n/dates'
import type { ReviewKind } from '../../../../shared/review-kinds'
import type { Review, ReviewLine, ReviewPart, ReviewProject } from '../../../../shared/types'
import { api } from '../../lib/api'
import { cx } from '../../lib/format'
import { useUi } from '../../lib/store'
import { Button, Rolling, Segmented, useTurn } from '../../ui'
import { reviewPeriod } from './model/report'
import { useReportView } from './page-view'
import { Loaded } from './parts'
import p from './parts.module.css'
import { useReportActs } from './report-acts'
import s from './report.module.css'
import { ReportHead } from './ReportHead'
import { Check, flip, ProjectPicks, savePick, useReportPicks } from './ReportPick'
import { type Picks, usePicks } from './review-picks'
import v from './review.module.css'
import r from './rows.module.css'

const SIZES = ['5', '15', '0'] as const
const at = (id: string | null): string => id ?? '-'

export default function ReviewPage({ kind }: { kind: ReviewKind }): ReactElement {
  const { offset, month } = useReportView()
  const of = useReportPicks()
  const { pick, pending, chosen } = of
  const { off, lines: limit, blank } = pick.review ?? { off: [], lines: 5, blank: false }
  const set = (next: Partial<NonNullable<typeof pick.review>>): void => savePick({ ...pick, review: { off, lines: limit, blank, ...next } })
  const period = reviewPeriod(kind, offset)
  const [picking, setPicking] = useState(false)
  const paper = useRef<HTMLElement>(null)
  useTurn(paper, offset)
  const picks = usePicks(period.from.slice(0, 4))
  // 펼친 것은 기간마다 따로 기억하지 않는다. 처음에는 첫 프로젝트만 펼친다
  const [opened, setOpened] = useState<ReadonlySet<string> | null>(null)
  const [full, setFull] = useState<ReadonlySet<string>>(new Set())
  const q = useQuery({ queryKey: ['stats', 'review', period.from, period.to, chosen], queryFn: () => api.stats.review(period.from, period.to, chosen), enabled: !pending, placeholderData: (x) => x })

  const parts = REVIEW_PARTS.map((x) => x.id).filter((x) => !off.includes(x))
  const shape = (d: Review): ReviewShape => {
    const first = d.projects.find((x) => parts.some((k) => x[k].length))?.id
    return {
      kind, parts, blank, months: !off.includes('months') && !month,
      label: month ? yearMonth(month) : period.label,
      open: (id) => (opened ? opened.has(at(id)) : first !== undefined && id === first),
      lines: (id, part, list) => pickLines(list, full.has(`${at(id)}|${part}`) ? 0 : limit, (l) => picks.has(id, part, l))
    }
  }
  const title = of.titled(month ? `${period.title} ${monthName(month)}` : period.title)
  // 쓰던 기록을 저장한 뒤에 다시 읽어 마지막 내용까지 넣는다
  const read = async (forAi?: boolean): Promise<Review> => onlyMonth(await api.stats.review(period.from, period.to, chosen, forAi), month)
  const { busy, acts } = useReportActs(title, period, async (how) => {
    const d = await read(how?.forAi)
    return reviewMarkdown(d, { ...shape(d), ids: !!how?.links })
  }, async () => reviewRows(await read(), parts))
  const empty = !!q.data && !q.data.projects.length
  return (
    <>
      <ReportHead label={period.label} ready={!!q.data && !empty && !q.isPlaceholderData && !busy} acts={acts} />
      <div className={`${p.scroll} edge`}>
        <div className={s.cols}>
          <div className={s.main}>
            <article ref={paper} className={cx(s.paper, v.paper)} aria-label={title} aria-busy={q.isPlaceholderData}>
              <Loaded q={q} failed={tr('정리를 불러오지 못했습니다')}>
                {(all) => {
                  if (!all.projects.length) return <p className={p.small}>{tr('이 기간에 끝낸 일, 정한 것, 회의가 없습니다.')}</p>
                  const d = onlyMonth(all, month)
                  const how = shape(d)
                  const list = d.projects.filter((x) => parts.some((k) => x[k].length))
                  const toggle = (id: string | null): void => {
                    const now = new Set(list.filter((x) => how.open(x.id)).map((x) => at(x.id)))
                    setOpened(flip(opened ?? now, [at(id)], !how.open(id)))
                  }
                  const every = list.every((x) => how.open(x.id))
                  return (
                    <>
                      {!off.includes('months') && <Strip data={all} parts={parts} month={month} />}
                      <div className={v.sum}>
                        {(['done', 'decisions', 'meetings'] as const).filter((k) => parts.includes(k)).map((k) => <span key={k}>{tr(REVIEW_PARTS.find((x) => x.id === k)!.label)} <b><Rolling value={totalOf(d, k)} /></b></span>)}
                        {list.length > 1 && <button type="button" className={v.every} onClick={() => setOpened(new Set(every ? [] : list.map((x) => at(x.id))))}>{every ? tr('모두 접기') : tr('모두 펼치기')}</button>}
                      </div>
                      {list.map((x) => (
                        <Project key={at(x.id)} of={x} how={how} months={monthsOf(all)} picks={picks} onToggle={() => toggle(x.id)}
                          full={full} onFull={(part) => setFull(flip(full, [`${at(x.id)}|${part}`], !full.has(`${at(x.id)}|${part}`)))} />
                      ))}
                      {!parts.length && <p className={p.small}>{tr('넣을 내용을 고르면 여기에 보입니다.')}</p>}
                    </>
                  )
                }}
              </Loaded>
            </article>
          </div>
          <aside className={s.side} aria-label={tr('정리에 넣을 것')} data-open={picking}>
            <button type="button" className={cx(r.fold, s.fold)} aria-expanded={picking} onClick={() => setPicking(!picking)}><ChevronRight size={14} />{tr('넣을 내용 고르기')}</button>
            <fieldset>
              <legend>{tr('넣을 내용')}</legend>
              {[...named(REVIEW_PARTS), { id: 'months', label: tr('달마다의 수') }, { id: 'blank', label: tr('달라진 점을 적을 빈 줄') }].map((x) => (
                x.id === 'blank'
                  ? <Check key={x.id} on={blank} onChange={(on) => set({ blank: on })}>{x.label}</Check>
                  : <Check key={x.id} on={!off.includes(x.id)} onChange={(on) => { if (x.id === 'months') useReportView.setState({ month: null }); set({ off: [...flip(new Set(off), [x.id], !on)] }) }}>{x.label}</Check>
              ))}
            </fieldset>
            <fieldset>
              <legend>{tr('종류마다 보일 줄')}</legend>
              <div className={v.sizes}><Segmented label={tr('종류마다 보일 줄')} value={String(limit) as (typeof SIZES)[number]} options={SIZES.map((value) => ({ value, label: value === '0' ? tr('모두') : tr('{n}줄', { n: value }) }))} onChange={(x) => { setFull(new Set()); set({ lines: Number(x) }) }} /></div>
              <p>{tr('화면에 보이는 만큼만 복사하고 저장합니다. 접은 프로젝트는 이름과 수만 넣습니다. ‘표로 복사’와 ‘Excel로 저장’은 접은 것까지 모두 넣습니다.')}</p>
            </fieldset>
            <ProjectPicks of={of} />
          </aside>
        </div>
      </div>
    </>
  )
}

/** 달마다의 수. 누르면 그 달만 보인다 */
function Strip({ data, parts, month }: { data: Review; parts: readonly ReviewPart[]; month: string | null }): ReactElement {
  const months = useMemo(() => monthsOf(data), [data])
  const by = parts.map((k) => ({ label: tr(REVIEW_PARTS.find((x) => x.id === k)!.label), n: byMonth(data.projects.flatMap((x) => x[k])) }))
  const all = months.map((m) => by.reduce((a, x) => a + (x.n.get(m) ?? 0), 0))
  const max = Math.max(1, ...all)
  return (
    <fieldset className={v.strip} data-pick={month ?? undefined}>
      <legend>{tr('달마다의 수: {kinds}', { kinds: listed(by.map((x) => x.label)) })}</legend>
      {months.map((m, i) => {
        const name = monthName(m)
        const what = listed(by.filter((x) => x.n.get(m)).map((x) => `${x.label} ${num(x.n.get(m)!)}`)) || tr('없음')
        return (
          <button key={m} type="button" className={v.col} aria-pressed={month === m} aria-label={tr('{month}만 보기. {counts}', { month: name, counts: what })} title={`${name}: ${what}`} disabled={!all[i]} onClick={() => useReportView.setState({ month: month === m ? null : m })}>
            <span className={v.bar}><b>{all[i] ? num(all[i]) : ''}</b><i style={{ '--h': all[i]! / max, animationDelay: `${i * 12}ms` } as CSSProperties} /></span>
            <span>{monthTick(m)}</span>
          </button>
        )
      })}
    </fieldset>
  )
}

interface ProjectProps { of: ReviewProject; how: ReviewShape; months: string[]; picks: Picks; onToggle: () => void; full: ReadonlySet<string>; onFull: (part: ReviewPart) => void }
function Project({ of: x, how, months, picks, onToggle, full, onFull }: ProjectProps): ReactElement {
  const id = useId()
  const open = how.open(x.id)
  const by = byMonth(how.parts.flatMap((k) => x[k]))
  const max = Math.max(1, ...by.values())
  return (
    <section className={v.proj} style={{ '--c': x.color || 'var(--faint)' } as CSSProperties} aria-label={projectName(x)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <i className={v.gem} />
        <h2 className="truncate">{projectName(x)}</h2>
        {/* 달마다 얼마나 했는지. 같은 수가 막대와 표에도 있어 읽어 주지 않는다 */}
        <span className={v.dots} aria-hidden>{months.length > 1 && months.map((m) => <i key={m} style={{ '--n': `${by.get(m) ? 25 + (75 * by.get(m)!) / max : 0}%` } as CSSProperties} />)}</span>
        <span className={v.nums}>{countsText(x, how.parts, ' · ')}</span>
        <ChevronRight className={v.chev} size={16} />
      </button>
      <div id={id} className={v.fold} data-open={open} inert={!open}>
        <div>
          {open && how.parts.map((part) => x[part].length > 0 && (
            <Group key={part} part={part} list={x[part]} got={how.lines(x.id, part, x[part])} full={full.has(`${at(x.id)}|${part}`)} onFull={() => onFull(part)}
              picked={(l) => picks.has(x.id, part, l)} onPick={(l) => picks.toggle(x.id, part, l)} />
          ))}
          {open && how.blank && <div className={v.group}><h3>{tr('달라진 점')}</h3><p className={v.blank}>{tr('복사하거나 기록으로 남기면 여기에 적을 빈 줄이 들어갑니다.')}</p></div>}
        </div>
      </div>
    </section>
  )
}

interface GroupProps { part: ReviewPart; list: readonly ReviewLine[]; got: { shown: ReviewLine[]; hidden: number }; full: boolean; onFull: () => void; picked: (l: ReviewLine) => boolean; onPick: (l: ReviewLine) => void }
function Group({ part, list, got: { shown, hidden }, full, onFull, picked, onPick }: GroupProps): ReactElement {
  const { label } = REVIEW_PARTS.find((x) => x.id === part)!
  // 수천 줄을 모두 보이면 화면이 멈춘다. 글에는 모두 넣는다
  const seen = shown.slice(0, MOST)
  return (
    <div className={v.group}>
      <h3>{tr(label)} {num(countOf(list))}</h3>
      <ul>
        {seen.map((l) => (
          <li key={l.key} className={v.row} data-pick={picked(l) || undefined}>
            <button type="button" className={v.star} aria-pressed={picked(l)} aria-label={tr('‘{name}’ 꼽기', { name: lineText(l) })} title={picked(l) ? tr('꼽은 것에서 빼기') : tr('꼽으면 맨 앞에 보입니다')} onClick={() => onPick(l)} />
            <button type="button" className={v.text} title={tr('기록 열기')} onClick={() => useUi.getState().openEntry(l.entryId)}>{lineText(l)}{l.dates.length > 1 && <span className={v.times}>{tr('{n}번', { n: num(l.dates.length) })}</span>}</button>
            <span className={v.date}>{whenOf(l)}</span>
          </li>
        ))}
      </ul>
      {shown.length > MOST && <p className={v.over}>{tr('{n}줄은 화면에 줄여 보입니다. 복사하고 저장한 글에는 모두 들어갑니다.', { n: num(shown.length - MOST) })}</p>}
      {(hidden > 0 || full) && <Button size="sm" variant="ghost" className={v.more} data-open={full || undefined} icon={ChevronDown} onClick={onFull}>{full ? tr('줄여 보기') : tr('{n}줄 더 보기', { n: num(hidden) })}</Button>}
    </div>
  )
}
const MOST = 300
