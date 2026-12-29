import { useQuery } from '@tanstack/react-query'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import { showTitle } from '../../../../../shared/day-title'
import { api, type EntrySummary } from '../../../lib/api'
import { Flip } from '../../../ui'
import { MoreButton } from '../menu'
import { Checkbox, EntryTitle, previewOf } from '../parts'
import { CardFields, isFoot } from './CardFields'
import { useRowActions, visibleFields } from './shared'
import { useColl } from './state'
import s from './views.module.css'
import { tr } from '../../../../../shared/i18n'

/** 커버 → 본문 첫 이미지 순서. 둘 다 못 읽으면 글을 보인다. 색·그라데이션 커버는 그대로 칠한다 */
function Cover({ entry: e, preview }: { entry: EntrySummary; preview: boolean }): ReactElement {
  const paint = e.cover && /^(#|rgb|hsl|var\(|linear-gradient)/i.test(e.cover) ? e.cover : null
  const refs = paint ? [] : [e.cover, e.firstImage].filter((x): x is string => !!x)
  const { data } = useQuery({ queryKey: ['attachments', 'cover', e.id, refs], queryFn: () => api.attachments.resolve(refs, e.id), enabled: refs.length > 0 })
  const urls = refs.map((r) => data?.[r]).filter((u): u is string => !!u)
  const [bad, setBad] = useState(0)
  const url = urls[bad]
  return <div className={s.cover} style={paint ? { background: paint } : undefined}>{url ? <img src={url} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBad((n) => n + 1)} /> : !paint && preview && <p className={s.coverText}>{previewOf(e)}</p>}</div>
}

const GAP = 16
export function GalleryView(): ReactElement {
  const c = useColl()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(4)
  const rows = c.rows
  const order = useMemo(() => rows.map((e) => e.id), [rows])
  const act = useRowActions(c, order)
  const all = visibleFields(c)
  const fields = all.filter((f) => f.key !== 'preview')
  const focus = useRef<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setCols(Math.max(1, Math.floor((e!.contentRect.width + GAP) / (220 + GAP)))))
    ro.observe(box.current!.firstElementChild!)
    return () => ro.disconnect()
  }, [])
  // 그림이 없는 카드는 회색 칸을 두지 않고 그 자리에 글을 이어 보인다. 높이는 모두 같다
  const lines = Math.min(2, fields.filter((f) => !isFoot(f)).length)
  const height = 128 + 46 + (lines + +fields.some(isFoot)) * 24 + GAP
  const preview = all.length > fields.length
  const v = useVirtualizer({ count: Math.ceil(rows.length / cols), getScrollElement: () => box.current, estimateSize: () => height, overscan: 3, scrollMargin: 16 })
  // biome-ignore lint/correctness/useExhaustiveDependencies: 카드 크기가 바뀌면 높이를 다시 잰다
  useEffect(() => v.measure(), [height, cols, v])
  useEffect(() => {
    if (focus.current === null) return
    const el = box.current?.querySelector<HTMLElement>(`[data-i="${focus.current}"]`)
    if (el) { focus.current = null; el.focus() }
  })
  return (
    <div className={`${s.scroller} edge`} ref={box} data-picking={c.selected.size > 0} data-testid="gallery-scroller">
      <div className={s.gallery}>
        <div ref={canvas} className={s.canvas} style={{ height: v.getTotalSize() }}>
          <Flip of={canvas} sig={rows} />
          {v.getVirtualItems().map((r) => (
            <div key={r.key} className={`${s.abs} ${s.grow}`} style={{ height: height - GAP, transform: `translateY(${r.start - 16}px)`, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {rows.slice(r.index * cols, r.index * cols + cols).map((e, k) => {
                const i = r.index * cols + k
                const project = c.projects.get(e.projectId ?? '')
                const pic = !!(e.cover || e.firstImage)
                return (
                  // biome-ignore lint/a11y/useSemanticElements: 안에 체크박스와 버튼이 있어 button으로 만들 수 없다
                  <div
                    key={e.id} data-flip={e.id} className={s.gcard} data-text={!pic} style={{ '--tint': project?.color, '--lines': lines } as CSSProperties} role="button" data-i={i} tabIndex={i === 0 || focus.current === i ? 0 : -1} data-entry-id={e.id} data-on={c.selected.has(e.id)} aria-label={showTitle(e.title)} onClick={(x) => act.onClick(e.id, x)}
                    onKeyDown={(x) => {
                      if (x.target !== x.currentTarget || act.onKey(e.id, x)) return
                      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[x.key]
                      if (!d || !rows[i + d]) return
                      x.preventDefault()
                      focus.current = i + d
                      v.scrollToIndex(Math.floor((i + d) / cols))
                      box.current?.querySelector<HTMLElement>(`[data-i="${i + d}"]`)?.focus()
                    }}
                  >
                    {pic && <Cover entry={e} preview={preview} />}
                    <div className={s.gmeta}><EntryTitle entry={e} />{!pic && <p className={s.gtext}>{preview && previewOf(e)}</p>}<CardFields entry={e} props={c.values[e.id]} fields={fields} project={project} wrap /></div>
                    <Checkbox className={s.box} tabIndex={-1} checked={c.selected.has(e.id)} aria-label={tr('{title} 선택', { title: showTitle(e.title) })} onChange={() => {}} onClick={(x) => { x.stopPropagation(); act.toggle(e.id, x.shiftKey) }} />
                    <MoreButton className={s.more} />
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
