/** 보고서. 주간·월간은 넣을 내용을 고른 글이고, 분기·반기·연간은 프로젝트별로 접은 정리다(ReviewPage) */
import { tr } from '../../../../shared/i18n'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, X } from 'lucide-react'
import { Fragment, lazy, Suspense, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import type { ReportOptions } from '../../../../shared/types'
import { workWeekNo } from '../../../../shared/week'
import { api, type Project } from '../../lib/api'
import { cx } from '../../lib/format'
import { useWeeks } from '../../lib/weeks'
import { Button, IconButton, useTurn } from '../../ui'
import { MarkdownView } from '../editor'
import { periodEnd, reportPeriod, sectionsOf } from './model/report'
import { type DraftKind, isDraft, useReportView } from './page-view'
import { Loaded, Loading, Page } from './parts'
import p from './parts.module.css'
import { useReportActs } from './report-acts'
import s from './report.module.css'
import { ReportHead } from './ReportHead'
import { Check, flip, ProjectPicks, savePick, useReportPicks } from './ReportPick'
import r from './rows.module.css'

const ReviewPage = lazy(() => import('./ReviewPage'))

function Paper({ markdown, projects }: { markdown: string; projects: readonly Project[] }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  // 링크로 시작하는 줄은 출처가 아니라 항목이다. CSS로는 앞에 글이 있는지 알 수 없다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 글이 바뀌면 링크도 새로 그려진다
  useLayoutEffect(() => { for (const x of box.current!.querySelectorAll('.wiki')) if ([...x.parentElement!.childNodes].find((n) => n.textContent) === x) x.setAttribute('data-item', '') }, [markdown])
  // 프로젝트 제목에 그 프로젝트의 색을 단다. 복사하거나 저장하는 글에는 들어가지 않는다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 글이 바뀌면 제목도 새로 그려진다
  useLayoutEffect(() => {
    const colors = new Map(projects.map((x) => [x.name.trim(), x.color]))
    for (const h of box.current!.querySelectorAll<HTMLElement>('h3')) {
      const c = colors.get(h.textContent!.trim())
      h.toggleAttribute('data-project', !!c)
      if (c) h.style.setProperty('--c', c)
    }
  }, [markdown, projects])
  return <div ref={box}><MarkdownView markdown={markdown} knownLinks /></div>
}

export function ReportPage(): ReactElement {
  const kind = useReportView((v) => v.kind)
  return <Page label={tr('보고서')}>{isDraft(kind) ? <Draft kind={kind} /> : <Suspense fallback={<Loading />}><ReviewPage kind={kind} /></Suspense>}</Page>
}

function Draft({ kind }: { kind: DraftKind }): ReactElement {
  const offset = useReportView((v) => v.offset)
  const of = useReportPicks()
  const { pick, pending, projects, chosen } = of
  const [picking, setPicking] = useState(false)
  const period = reportPeriod(kind, offset)
  const weeks = useWeeks()
  const week = kind === 'weekly' && weeks.on ? workWeekNo(period.anchor, weeks.rule) : undefined
  const paper = useRef<HTMLElement>(null)
  useTurn(paper, offset)
  const off = new Set(pick[kind])
  const { links } = pick
  const sections = sectionsOf(kind)
  const options: ReportOptions = {
    sections: sections.filter((x) => !off.has(x.id)).map((x) => x.id),
    ...(chosen && { projects: chosen }),
    ...(kind === 'weekly' && pick.journal === true && { journal: true }),
    ...(kind === 'weekly' && pick.notes === true && { notes: true }),
    ...(week && { week })
  }
  // 일지에 적은 글은 처음에 넣지 않는다. 넣을지 정한 적이 없으면 글이 있다고 보고서 밖에서 알린다
  const ask = kind === 'weekly' && pick.journal === undefined && !off.has('done')
  const journals = useQuery({ queryKey: ['stats', 'journals', period.anchor, options.projects], queryFn: () => api.stats.journals(period.anchor, options.projects), enabled: ask && !pending })
  const q = useQuery({ queryKey: ['stats', 'report', kind, period.anchor, { ...options, links }], queryFn: () => api.stats.report(kind, period.anchor, { ...options, links }), enabled: !pending, placeholderData: (x) => x })
  const title = of.titled(period.title)
  // 밖으로 내는 글에는 출처 링크를 넣지 않는다
  const { busy, acts } = useReportActs(title, { from: period.anchor, to: periodEnd(kind, period.anchor) }, (forAi) => api.stats.report(kind, period.anchor, { ...options, forAi }))
  return (
    <>
      <ReportHead label={week ? tr('{week}주차, {period}', { week, period: period.label }) : period.label} ready={q.data !== undefined && !busy} acts={acts} />
      <div className={`${p.scroll} edge`}>
        <div className={s.cols}>
          <div className={s.main}>
            {ask && !!journals.data && (
              <div className={s.hint} role="status">
                <span>{tr('일지 {n}개에 적은 글이 있습니다.', { n: journals.data })}</span>
                <Button size="sm" onClick={() => savePick({ ...pick, journal: true })}>{tr('보고서에 넣기')}</Button>
                <IconButton icon={X} size="sm" label={tr('넣지 않고 닫기')} onClick={() => savePick({ ...pick, journal: false })} />
              </div>
            )}
            <article ref={paper} className={s.paper} aria-label={title}>
              <Loaded q={q} failed={tr('보고서를 불러오지 못했습니다')}>
                {/* 첫 줄의 제목은 화면 제목과 겹친다 */}
                {(md) => { const body = md.replace(/^# .*\n+/, ''); return body.trim() ? <Paper markdown={body} projects={projects} /> : <p className={p.small}>{tr('넣을 내용을 고르면 여기에 보입니다.')}</p> }}
              </Loaded>
            </article>
          </div>
          <aside className={s.side} aria-label={tr('보고서에 넣을 것')} data-open={picking}>
            <button type="button" className={cx(r.fold, s.fold)} aria-expanded={picking} onClick={() => setPicking(!picking)}><ChevronRight size={14} />{tr('넣을 내용 고르기')}</button>
            <fieldset>
              <legend>{tr('넣을 내용')}</legend>
              <span className={s.count}>{sections.filter((x) => !off.has(x.id)).length}/{sections.length}</span>
              {sections.map((x) => (
                <Fragment key={x.id}>
                  <Check on={!off.has(x.id)} onChange={(on) => savePick({ ...pick, [kind]: [...flip(off, [x.id], !on)] })}>{x.label}</Check>
                  {kind === 'weekly' && x.id === 'done' && (
                    <>
                      <Check depth={1} disabled={off.has('done')} on={pick.journal === true} onChange={(on) => savePick({ ...pick, journal: on })}>{tr('일지에 적은 글')}</Check>
                      <Check depth={1} disabled={off.has('done')} on={pick.notes === true} onChange={(on) => savePick({ ...pick, notes: on })}>{tr('다른 기록에 적은 글')}</Check>
                    </>
                  )}
                </Fragment>
              ))}
            </fieldset>
            <ProjectPicks of={of} />
            <fieldset>
              <legend>{tr('출처 링크')}</legend>
              <Check on={links} onChange={(on) => savePick({ ...pick, links: on })}>{tr('화면에 보이기')}</Check>
              <p>{tr('복사하거나 저장한 글에는 넣지 않습니다.')}</p>
            </fieldset>
          </aside>
        </div>
      </div>
    </>
  )
}
