/** 회의와 기록에서 정한 것 모아 보기 */
import { Copy, Diamond, SearchX } from 'lucide-react'
import { useMemo, useState, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import type { Decision } from '../../../../shared/types'
import { cx, fold, friendlyDate } from '../../lib/format'
import { useDecisions, useProjectMap } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { Button, Dot, EmptyState } from '../../ui'
import { useDecisionsView } from './page-view'
import { Loaded, Page, PageHead, SearchBox } from './parts'
import p from './parts.module.css'
import { ProjectMenu } from './ProjectMenu'
import { copyWords, itemMenu, openItems } from './item-menu'
import s from './rows.module.css'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

const PAGE = 100

function Row({ d }: { d: Decision }): ReactElement {
  const project = useProjectMap().get(d.projectId ?? '')
  return (
    <button type="button" className={s.decision} {...itemMenu(() => [...openItems(d.entryId, { kind: 'line', line: d.line, text: d.text }), { label: tr('글 복사'), icon: Copy, onSelect: () => void copyWords(d.detail ? `${d.text}\n${d.detail}` : d.text) }])} onClick={(e) => { const tab = e.metaKey || e.ctrlKey; useUi.getState().openEntry(d.entryId, { newTab: tab, background: tab, spot: { kind: 'line', line: d.line, text: d.text } }) }}>
      <i aria-hidden />
      <span className={s.said}><strong>{d.text}</strong>{d.detail && <span>{d.detail}</span>}</span>
      <span className={s.from}>
        <span className="truncate">{showTitle(d.entryTitle)}</span>
        {project && <span className={s.proj}><Dot color={project.color} /><span className="truncate">{project.name}</span></span>}
      </span>
    </button>
  )
}
export function DecisionsPage(): ReactElement {
  const { project } = useDecisionsView()
  const known = useProjectMap().has(project ?? '')
  const q = useDecisions(project && known ? { projectId: project } : {})
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const list = useMemo(() => {
    const needle = fold(text.trim())
    return (q.data ?? []).filter((d) => !needle || fold(`${d.text}\n${d.detail}\n${d.entryTitle}`).includes(needle))
  }, [q.data, text])
  const days = [...Map.groupBy(list.slice(0, limit), (d) => d.entryDate)]
  return (
    <Page label={tr('정한 것')}>
      <div className={s.midHead}>
        <PageHead icon={Diamond} title={tr('정한 것')}>
          <ProjectMenu value={project} onChange={(id) => { useDecisionsView.setState({ project: id }); setLimit(PAGE) }} />
          <SearchBox value={text} onChange={(v) => { setText(v); setLimit(PAGE) }} label={tr('정한 것 찾기')} />
        </PageHead>
      </div>
      <div className={cx('edge', p.scroll, s.midScroll)}>
        <div className={s.mid}>
          <Loaded q={q} failed={tr('정한 것을 불러오지 못했습니다')}>
            {() => days.length ? (
              <>
                {days.map(([date, items]) => (
                  <section key={date} className={p.section} aria-label={friendlyDate(date)}>
                    <div className={s.bucketHead}><h2 className={s.day}>{friendlyDate(date)}</h2></div>
                    {items.map((d, i) => <Row key={`${d.entryId}:${i}`} d={d} />)}
                  </section>
                ))}
                {list.length > limit && <Button size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE)}>{tr('{n}개 더 보기', { n: num((list.length - limit)) })}</Button>}
              </>
            ) : text.trim() ? <EmptyState icon={SearchX} title={tr('맞는 내용이 없습니다')} /> : (
              <EmptyState icon={Diamond} title={tr('정한 것이 없습니다')}>
                <p className={p.small}>{tr('기록에서 ‘/결정’을 넣거나, ‘결정 사항’ 제목 아래에 목록으로 적으면 여기에 모입니다.')}</p>
              </EmptyState>
            )}
          </Loaded>
        </div>
      </div>
    </Page>
  )
}
