/** 사이드바의 '도구' 화면. 그림과 영상의 두 흐름을 등록 표에서 만들고, 회사가 끈 도구는 보이지 않는다 */
import { tr } from '../../../../../shared/i18n'
import { Component, Wrench } from 'lucide-react'
import type { ReactElement } from 'react'
import { isOff, type ToolDef, TOOLS } from '../../../../../shared/tools/registry'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../../lib/api'
import { useCompany, useSettings } from '../../../lib/queries'
import { useUi } from '../../../lib/store'
import { EmptyState } from '../../../ui'
import { FlowCard } from './FlowCard'
import { BESIDE, FLOWS } from './flows'
import { CLIPS_ON } from '../../../../../shared/tools/clips'
import { NoteCard } from './NoteCard'
import { Recent } from './Recent'
import s from './home.module.css'

/** 끝내지 않은 것이 있으면 그 수를 적어 목록으로 간다 */
function StepsCard({ tool, start }: { tool: ToolDef; start: string }): ReactElement {
  const q = useQuery({ queryKey: ['steps', 'list'], queryFn: () => api.steps.list(), staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: 'always' })
  const n = q.data?.length ?? 0
  return <NoteCard tool={tool} start={start} label={tr('기록 시작')} more={n ? { text: tr('끝내지 않은 것 {n}', { n }), run: () => useUi.getState().open({ type: 'tool', id: 'steps' }) } : undefined} />
}

export default function ToolsPage({ tools = TOOLS }: { /** 시험에서 다른 표를 준다 */ tools?: readonly ToolDef[] }): ReactElement {
  const off = useCompany()?.off
  const settings = useSettings()
  const list = tools.filter((t) => !isOff(t, off))
  // 설정은 백업을 따라 다른 컴퓨터로 갈 수 있다. 남은 것이 있는지는 설정이 있을 때만 묻는다. 그때는 도구가 이미 켜져 있다
  const set = !!settings?.[CLIPS_ON] && list.some((t) => t.id === 'clips')
  const clips = useQuery({ queryKey: ['clips-settings', 'state'], queryFn: () => api.clips.state(), enabled: set, staleTime: 0, refetchOnMount: 'always', refetchOnWindowFocus: 'always' })
  return (
    <section className={s.page} aria-label={tr('도구')}>
      <header className={s.head}>
        <h1><Component size={20} />{tr('도구')}</h1>
        {list.length > 0 && <span className="truncate">{tr('찍고, 고치고, 기록에 남깁니다')}</span>}
      </header>
      <div className={`${s.scroll} edge`}>
        {list.length > 0
          ? (
            <div className={s.flows}>
              {FLOWS.map((f) => <FlowCard key={f.id} flow={f} tools={list} settings={settings} />)}
              <div className={s.beside}>
                {BESIDE.map((x) => {
                  const tool = list.find((t) => t.id === x.id)
                  if (!tool) return null
                  if (x.id === 'steps') return <StepsCard key={x.id} tool={tool} start={x.start} />
                  // 묻기만 한다. 상태를 읽는 것은 운영체제의 암호를 건드리지 않는다
                  const label = x.id === 'clips' ? (set && (clips.data?.stored ?? true) ? tr('열기') : tr('켜기…')) : undefined
                  return <NoteCard key={x.id} tool={tool} start={x.start} label={label} />
                })}
              </div>
            </div>
          )
          : <EmptyState icon={Wrench} title={tr('쓸 수 있는 도구가 없습니다')}><p className={s.hint}>{tr('회사 정책이 도구를 모두 껐습니다. 설정의 ‘사내 모드’에서 까닭을 볼 수 있습니다.')}</p></EmptyState>}
        <Recent />
      </div>
    </section>
  )
}
