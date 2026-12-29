/** 목록의 한 단계 */
import { ArrowDown, ArrowUp, Camera, Ellipsis, EyeOff, GripVertical, Merge, Trash2, Type } from 'lucide-react'
import { type CSSProperties, memo, type ReactElement, useEffect, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { type Step, viewBox } from '../../../../../../shared/tools/steps'
import { ContextMenu, IconButton, Menu, type MenuItem, Popover } from '../../../../ui'
import { addText, drop, mergeAsk, mergeInto, moreNow, shift } from '../actions'
import { useLang } from '../../../../lib/lang'
import s from '../editor.module.css'
import { covered } from '../model'
import { useSmall } from '../pictures'
import { select, useSheet } from '../store'

const WIDE = { w: 72, h: 45 }
const SLIM = { w: 64, h: 40 }

interface Props {
  step: Step
  at: number
  draft: string
  narrow: boolean
  on: boolean
  here: boolean
  onDrag(e: React.PointerEvent, id: string): void
}

export const Row = memo(function Row({ step, at, draft, narrow, on, here, onDrag }: Props): ReactElement {
  useLang()
  const hidden = useSheet((x) => covered(x.now?.marks[step.id]))
  const asking = useSheet((x) => x.merging !== null && x.current === step.id)
  const wave = useSheet((x) => x.wave)
  const row = useRef<HTMLDivElement>(null)
  const items = (): MenuItem[] => itemsFor(step, at)
  const name = [tr('{n}단계', { n: at + 1 }), step.text.trim() || tr('글 없음'), hidden && tr('가린 곳 있음')].filter(Boolean).join(', ')
  return (
    <ContextMenu items={items}>
      <div
        ref={row} data-row={step.id} className={s.row} role="option" aria-selected={on} aria-label={name} title={narrow ? step.text : undefined}
        tabIndex={here ? 0 : -1} data-on={on || undefined} data-here={here || undefined}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest('button')) return
          select(step.id, e.shiftKey ? 'range' : e.ctrlKey || e.metaKey ? 'toggle' : 'one')
          onDrag(e, step.id)
        }}
        // 오른쪽 누르기는 고르지 않은 줄이면 그 줄을 고른다
        onContextMenu={() => { if (!on) select(step.id) }}
      >
        <span className={s.grip} aria-hidden="true"><GripVertical size={14} /></span>
        <b className={s.no} data-has={!!step.text.trim()}>{at + 1}</b>
        <Thumb step={step} draft={draft} size={narrow ? SLIM : WIDE} hidden={hidden} late={wave ? Math.min(at, 13) : 0} />
        {!narrow && (
          <>
            <span className={s.line} data-empty={!step.text.trim() || undefined}>{step.text.trim() || tr('글 없음')}</span>
            <Menu items={items} align="end" trigger={<IconButton size="sm" icon={Ellipsis} className={s.more} label={tr('{n}단계의 메뉴', { n: at + 1 })} tabIndex={here ? 0 : -1} />} />
          </>
        )}
        {asking && <MergePick draft={draft} />}
      </div>
    </ContextMenu>
  )
})

function itemsFor(step: Step, at: number): MenuItem[] {
  const { picked } = useSheet.getState()
  if (picked.length > 1 && picked.includes(step.id)) {
    return [
      { label: tr('{n}개 합치기', { n: picked.length }), icon: Merge, onSelect: () => mergeAsk() },
      { label: tr('위로'), icon: ArrowUp, shortcut: 'Alt+ArrowUp', onSelect: () => shift(-1) },
      { label: tr('아래로'), icon: ArrowDown, shortcut: 'Alt+ArrowDown', onSelect: () => shift(1) },
      { label: tr('{n}개 지우기', { n: picked.length }), icon: Trash2, danger: true, onSelect: () => drop() }
    ]
  }
  const one = (f: () => void) => () => {
    select(step.id)
    f()
  }
  return [
    { label: tr('앞 단계와 합치기'), icon: Merge, shortcut: 'Ctrl+M', disabled: at === 0, onSelect: one(() => mergeAsk([step.id])) },
    { label: tr('위로'), icon: ArrowUp, shortcut: 'Alt+ArrowUp', disabled: at === 0, onSelect: one(() => shift(-1)) },
    { label: tr('아래로'), icon: ArrowDown, shortcut: 'Alt+ArrowDown', onSelect: one(() => shift(1)) },
    { label: tr('뒤에 글만 있는 단계'), icon: Type, onSelect: one(() => addText(step.id)) },
    { label: tr('화면만 다시 찍기'), icon: Camera, onSelect: () => moreNow(step.id) },
    { separator: true },
    { label: tr('지우기'), icon: Trash2, shortcut: 'Delete', danger: true, onSelect: one(() => drop([step.id])) }
  ]
}

/** 보이는 곳으로 자른 작은 그림. 목록에 들어올 때 읽는다 */
interface ThumbProps {
  step: Step
  draft: string
  size: { w: number; h: number }
  hidden?: boolean
  /** 가린 표시가 몇 번째로 나타나는지 */
  late?: number
}
export function Thumb({ step, draft, size, hidden, late = 0 }: ThumbProps): ReactElement {
  const box = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (near) return
    const watch = new IntersectionObserver(([e]) => { if (e!.isIntersecting) setNear(true) }, { rootMargin: '200px' })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [near])
  const url = useSmall(draft, near && step.shot ? step.shot.id : null)
  const { shot } = step
  const view = shot ? (viewBox(step) ?? { x: 0, y: 0, w: shot.width, h: shot.height }) : null
  const k = view ? Math.max(size.w / view.w, size.h / view.h) : 0
  return (
    <span ref={box} className={s.thumb} data-text={!shot || undefined} style={{ width: size.w, height: size.h }}>
      {shot && view ? (
        url && <img
          src={url} alt="" draggable={false}
          style={{ width: shot.width * k, height: shot.height * k, left: -view.x * k + (size.w - view.w * k) / 2, top: -view.y * k + (size.h - view.h * k) / 2 }}
        />
      ) : <Type size={16} aria-hidden />}
      {hidden && <i aria-hidden="true" style={{ '--late': late } as CSSProperties}><EyeOff size={11} /></i>}
    </span>
  )
}

/** 합칠 때 남길 그림 */
function MergePick({ draft }: { draft: string }): ReactElement {
  const ids = useSheet((x) => x.merging!)
  const steps = useSheet((x) => x.now!.doc.steps)
  const picked = steps.filter((s) => ids.includes(s.id) && s.shot)
  return (
    <Popover
      open onOpenChange={(o) => { if (!o) useSheet.setState({ merging: null }) }} side="right" width={300} className={s.mergeBox}
      trigger={<span className={s.anchor} />}
    >
      <b>{tr('남길 그림을 고르세요')}</b>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 안의 단추를 좌우 화살표로 오간다 */}
      <div
        className={s.choices}
        onKeyDown={(e) => {
          const all = [...e.currentTarget.querySelectorAll('button')]
          const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!by) return
          e.preventDefault()
          all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length]!.focus()
        }}
      >
        {picked.map((x) => (
          <button key={x.id} type="button" onClick={() => mergeInto(ids, x.id)}>
            <Thumb step={x} draft={draft} size={{ w: 128, h: 80 }} />
            <span>{tr('{n}단계', { n: steps.indexOf(x) + 1 })}</span>
          </button>
        ))}
      </div>
    </Popover>
  )
}
