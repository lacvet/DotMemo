import { Maximize, Minus, Plus, Waypoints, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { showTitle } from '../../../../shared/day-title'
import type { GraphData } from '../../lib/api'
import { useGraph, useProjectMap } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { Button, Dot, EmptyState, IconButton, Switch } from '../../ui'
import { GraphCanvas, neighbors, visibleGraph } from './graph'
import g from './GraphPage.module.css'
import { EntryTitle, Loaded, Page, PageHead, SearchBox } from './parts'
import { tr } from '../../../../shared/i18n'
import { num } from '../../../../shared/i18n/dates'

const open = (id: string): void => useUi.getState().openEntry(id)
function Stage({ data, query, isolated, onQuery }: { data: GraphData; query: string; isolated: boolean; onQuery: (q: string) => void }): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const graph = useRef<GraphCanvas | null>(null)
  const projects = useProjectMap()
  const [picked, setPicked] = useState<string | null>(null)
  const shown = useMemo(() => visibleGraph(data, isolated), [data, isolated])
  const byId = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data])
  const near = useMemo(() => neighbors(data.edges), [data])
  useEffect(() => {
    const c = new GraphCanvas(canvas.current!, { select: setPicked, open })
    graph.current = c
    return () => { c.destroy(); graph.current = null }
  }, [])
  useEffect(() => graph.current?.setData(shown, (id) => (id ? projects.get(id)?.color : undefined)), [shown, projects])
  useEffect(() => graph.current?.select(picked), [picked])
  const needle = query.trim().normalize('NFC').toLowerCase()
  const hits = useMemo(() => (needle ? shown.nodes.filter((n) => n.title.normalize('NFC').toLowerCase().includes(needle)).sort((a, b) => b.degree - a.degree) : null), [shown, needle])
  useEffect(() => graph.current?.highlight(hits ? new Set(hits.map((n) => n.id)) : null), [hits])
  const pick = (id: string): void => { setPicked(id); onQuery(''); graph.current?.select(id, true) }
  const legend = useMemo(() => {
    const m = new Map<string | null, number>()
    for (const n of shown.nodes) m.set(n.projectId, (m.get(n.projectId) ?? 0) + 1)
    return [...m].filter(([id]) => id && projects.has(id)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => projects.get(id!)!)
  }, [shown, projects])
  const sel = picked ? byId.get(picked) : undefined
  const linked = picked ? [...(near.get(picked) ?? [])].flatMap((id) => byId.get(id) ?? []).sort((a, b) => b.degree - a.degree) : []
  return (
    <div className={g.stage}>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label={tr('기록 {n}개와 연결 {n2}개. 화살표로 이동, 더하기와 빼기로 확대, 0으로 전체 보기. 기록은 위 검색에서 고를 수 있습니다.', { n: shown.nodes.length, n2: shown.edges.length })} />
      {!shown.nodes.length && (
        <EmptyState icon={Waypoints} title={tr('연결된 기록이 없습니다')}><p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{tr('본문에 [[다른 기록 제목]]을 적으면 서로 이어집니다.')}</p></EmptyState>
      )}
      {hits && (
        <div className={g.results} role="listbox" aria-label={tr('검색 결과')}>
          <div className={g.links} style={{ margin: 0 }}>
            {hits.slice(0, 30).map((n) => <button key={n.id} type="button" role="option" aria-selected={n.id === picked} onClick={() => pick(n.id)}><EntryTitle entry={n} /></button>)}
            {!hits.length && <p style={{ padding: 8, fontSize: 13, color: 'var(--text-muted)' }}>{tr('맞는 기록이 없습니다.')}</p>}
          </div>
        </div>
      )}
      {sel && (
        <aside className={g.panel} aria-label={tr('고른 기록')}>
          <header><strong>{sel.icon} {showTitle(sel.title)}</strong><IconButton icon={X} size="sm" label={tr('닫기')} onClick={() => setPicked(null)} /></header>
          <p>{sel.projectId && projects.get(sel.projectId) ? `${projects.get(sel.projectId)!.name} · ` : ''}{tr('연결 {n}개', { n: linked.length })}</p>
          <div className={g.links}>{linked.map((n) => <button key={n.id} type="button" onClick={() => pick(n.id)}><Dot color={(n.projectId && projects.get(n.projectId)?.color) || 'var(--text-3)'} /><span className="truncate">{showTitle(n.title)}</span></button>)}</div>
          <Button size="sm" variant="primary" onClick={() => open(sel.id)}>{tr('기록 열기')}</Button>
        </aside>
      )}
      <div className={g.legend}>{legend.map((p) => <span key={p.id}><Dot color={p.color} />{p.name}</span>)}</div>
      <div className={g.zoom}>
        <IconButton icon={Plus} size="sm" label={tr('확대')} onClick={() => graph.current?.zoom(1.25)} />
        <IconButton icon={Minus} size="sm" label={tr('축소')} onClick={() => graph.current?.zoom(0.8)} />
        <IconButton icon={Maximize} size="sm" label={tr('전체 보기')} onClick={() => graph.current?.fit()} />
      </div>
    </div>
  )
}
export function GraphPage(): ReactElement {
  const q = useGraph()
  const [query, setQuery] = useState('')
  const [isolated, setIsolated] = useState(false)
  return (
    <Page label={tr('그래프')}>
      <PageHead icon={Waypoints} title={tr('그래프')} meta={q.data ? tr('연결 {n}개', { n: num(q.data.edges.length) }) : undefined}>
        <span className={g.toggle}><span>{tr('연결 없는 기록')}</span><Switch label={tr('연결 없는 기록 표시')} checked={isolated} onChange={setIsolated} /></span>
        <SearchBox value={query} onChange={setQuery} label={tr('그래프에서 찾기')} />
      </PageHead>
      <Loaded q={q} failed={tr('그래프를 불러오지 못했습니다')}>{(data) => <Stage data={data} query={query} isolated={isolated} onQuery={setQuery} />}</Loaded>
    </Page>
  )
}
