import { ChevronsDownUp, ChevronsUpDown, Network, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { useEntry } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { EmptyState, IconButton } from '../../ui'
import { useToc } from '../editor'
import g from './GraphPage.module.css'
import { headingTree, layoutTree, parseHeadings, type HeadingNode, type PlacedNode } from './model/headings'
import { Loaded } from './parts'
import { tr } from '../../../../shared/i18n'

const COL = 248
const ROW = 38
/** 키보드: ↑↓ = 위아래, → = 펼치기·안으로, ← = 접기·밖으로, Enter = 본문의 제목으로 이동 */
export function MindMap({ entryId }: { entryId: string }): ReactElement {
  const q = useEntry(entryId)
  const toc = useToc(entryId)
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set())
  const [zoom, setZoom] = useState(1)
  const [cursor, setCursor] = useState('root')
  const box = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  // 편집기가 떠 있으면 그 목차를 써서 저장 전 제목까지 보이고 바로 이동할 수 있다
  const items = useMemo(() => (toc.items.length ? toc.items : parseHeadings(q.data?.content ?? '')), [toc.items, q.data?.content])
  const text = q.data?.title || tr('제목 없음')
  const root = useMemo<HeadingNode>(() => ({ id: 'root', level: 0, text, children: headingTree(items) }), [items, text])
  const { nodes, rows } = useMemo(() => layoutTree(root, collapsed), [root, collapsed])
  const byId = useMemo(() => new Map(nodes.map((n) => [n.node.id, n])), [nodes])
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    box.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(cursor)}"]`)?.focus()
  }, [cursor])
  const parents = nodes.filter((n) => n.node.children.length && n.node.id !== 'root')
  const fold = (id: string, on?: boolean): void => setCollapsed((s) => { const n = new Set(s); if (on ?? !n.has(id)) n.add(id); else n.delete(id); return n })
  const jump = (id: string): void => {
    const ui = useUi.getState()
    if (ui.dialog?.name === 'mindmap') ui.closeDialog()
    if (id === 'root' || !toc.items.length) ui.openEntry(entryId)
    // 대화상자가 닫히며 포커스를 돌려준 뒤에 스크롤해야 위치가 되돌아가지 않는다
    if (id !== 'root') setTimeout(() => toc.jump(id), 80)
  }
  const go = (id: string | undefined): void => { if (id && byId.has(id)) { moved.current = true; setCursor(id) } }
  const onKey = (e: KeyboardEvent, n: PlacedNode): void => {
    const i = nodes.indexOf(n)
    const id = n.node.id
    const step: Record<string, () => void> = {
      ArrowDown: () => go(nodes[i + 1]?.node.id),
      ArrowUp: () => go(nodes[i - 1]?.node.id),
      ArrowRight: () => (collapsed.has(id) ? fold(id, false) : go(n.node.children[0]?.id)),
      ArrowLeft: () => (n.node.children.length && !collapsed.has(id) && id !== 'root' ? fold(id, true) : go(n.parent ?? undefined))
    }
    const f = step[e.key]
    if (!f) return
    e.preventDefault()
    e.stopPropagation()
    f()
  }
  const x = (n: PlacedNode): number => n.depth * COL
  const y = (n: PlacedNode): number => n.row * ROW
  const width = (Math.max(...nodes.map((n) => n.depth)) + 1) * COL
  const height = rows * ROW
  const active = byId.has(cursor) ? cursor : 'root'
  return (
    <div className={g.mind}>
      <Loaded q={q} failed={tr('기록을 불러오지 못했습니다')}>
        {() =>
          !items.length ? (
            <EmptyState icon={Network} title={tr('제목이 없습니다')}><p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{tr('본문에 제목(#, ##)을 넣으면 구조가 그려집니다.')}</p></EmptyState>
          ) : (
            <>
              <div className={g.mindBar}>
                <IconButton icon={ChevronsDownUp} label={tr('모두 접기')} onClick={() => setCollapsed(new Set(parents.map((n) => n.node.id)))} />
                <IconButton icon={ChevronsUpDown} label={tr('모두 펼치기')} onClick={() => setCollapsed(new Set())} />
                <span style={{ flex: 1 }} />
                <IconButton icon={ZoomOut} label={tr('축소')} disabled={zoom <= 0.5} onClick={() => setZoom((v) => Math.max(0.5, v - 0.1))} />
                <IconButton icon={ZoomIn} label={tr('확대')} disabled={zoom >= 1.6} onClick={() => setZoom((v) => Math.min(1.6, v + 0.1))} />
              </div>
              <div className={g.mindScroll} ref={box} role="tree" aria-label={tr('제목 구조')} tabIndex={-1} onWheel={(e) => { if (e.ctrlKey || e.metaKey) setZoom((v) => Math.max(0.5, Math.min(1.6, v * Math.exp(-e.deltaY * 0.005)))) }}>
                <div style={{ width: width * zoom, height: height * zoom + 16 }}>
                  <div className={g.mindMap} style={{ width, height, transform: `scale(${zoom})` }}>
                    <svg width={width} height={height} aria-hidden>
                      {nodes.map((n) => {
                        const p = n.parent ? byId.get(n.parent) : undefined
                        if (!p) return null
                        // 부모 글자 폭만큼만 가로선이 필요하다. 상자 폭(최대 200)은 넉넉히 가린다
                        const x1 = x(p) + 60
                        const x2 = x(n)
                        const mid = x2 - 24
                        return <path key={n.node.id} d={`M${x1},${y(p) + 14}H${mid - 12}C${mid + 6},${y(p) + 14} ${mid - 6},${y(n) + 14} ${x2},${y(n) + 14}`} />
                      })}
                    </svg>
                    {nodes.map((n) => (
                      <div key={n.node.id} className={g.node} data-depth={Math.min(n.depth, 2)} style={{ left: x(n), top: y(n), background: 'var(--bg-elev)', borderRadius: 'var(--r)' }}>
                        <button type="button" className="truncate" role="treeitem" aria-level={n.depth + 1} aria-selected={n.node.id === active} aria-expanded={n.node.children.length ? !collapsed.has(n.node.id) : undefined} data-node={n.node.id} tabIndex={n.node.id === active ? 0 : -1} title={n.node.text} onFocus={() => setCursor(n.node.id)} onClick={() => jump(n.node.id)} onKeyDown={(e) => onKey(e, n)}>{n.node.text}</button>
                        {!!n.node.children.length && n.node.id !== 'root' && <button type="button" className={g.fold} tabIndex={-1} aria-label={collapsed.has(n.node.id) ? tr('{text} 펼치기', { text: n.node.text }) : tr('{text} 접기', { text: n.node.text })} onClick={() => fold(n.node.id)}>{collapsed.has(n.node.id) ? n.hiddenCount : '–'}</button>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )
        }
      </Loaded>
    </div>
  )
}
