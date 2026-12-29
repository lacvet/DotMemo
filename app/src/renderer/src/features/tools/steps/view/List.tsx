/** 단계 목록: 고르기, 끌어 옮기기, 글 없는 단계로 가기 */
import { Camera, Plus, ShieldAlert, Type } from 'lucide-react'
import { type ReactElement, useCallback, useRef } from 'react'
import { tr } from '../../../../../../shared/i18n'
import { MOST_STEPS, type StepDoc } from '../../../../../../shared/tools/steps'
import { Flip, IconButton, Menu, Tooltip } from '../../../../ui'
import { useNarrow } from '../../common/narrow'
import { addText, moreNow } from '../actions'
import s from '../editor.module.css'
import { blanks, nextBlank } from '../model'
import { select, useSheet } from '../store'
import { dragRow } from './drag'
import { Row } from './Row'

export function List({ doc }: { doc: StepDoc }): ReactElement {
  const narrow = useNarrow()
  const current = useSheet((x) => x.current)
  const picked = useSheet((x) => x.picked)
  const box = useRef<HTMLDivElement>(null)
  const count = doc.steps.length
  const full = count >= MOST_STEPS

  const onDrag = useCallback((e: React.PointerEvent, id: string): void => dragRow(e, id, box.current!), [])

  const onKey = (e: React.KeyboardEvent): void => {
    if ((e.target as Element).getAttribute('role') !== 'option' || e.altKey || e.ctrlKey || e.metaKey) return
    const i = doc.steps.findIndex((x) => x.id === current)
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : null
    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      document.querySelector<HTMLTextAreaElement>('[data-words]')?.focus()
    } else if (to !== null) {
      e.preventDefault()
      const next = doc.steps[to]
      if (!next) return
      select(next.id, e.shiftKey ? 'range' : 'one')
      box.current!.querySelector<HTMLElement>(`[data-row="${next.id}"]`)?.focus()
    }
  }
  const empty = blanks(doc)
  const limit = full ? tr('200단계까지 넣을 수 있습니다') : undefined
  return (
    <section className={s.list} aria-label={tr('단계')} data-tour="list">
      <header className={s.listHead}>
        {!narrow && <b>{tr('단계')}</b>}
        <span>{count}</span>
        {!narrow && count > 1 && empty > 0 && (
          <button type="button" className={s.textLink} onClick={() => { const id = nextBlank(doc, current); if (id) select(id) }}>{tr('글 없음 {n}', { n: empty })}</button>
        )}
        <span className={s.space} />
        <span title={limit}>
          <Menu
            align="end"
            items={() => [
              { label: tr('글만 있는 단계'), icon: Type, disabled: full, onSelect: () => addText() },
              { label: tr('화면 더 찍기'), icon: Camera, disabled: full, onSelect: () => moreNow() }
            ]}
            trigger={<IconButton size="sm" icon={Plus} label={tr('단계 더하기')} />}
          />
        </span>
      </header>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 줄의 화살표 키를 함께 받는다 */}
      <div ref={box} className={s.rows} role="listbox" aria-multiselectable="true" aria-label={tr('단계')} onKeyDown={onKey}>
        {doc.steps.map((step, i) => (
          <div key={step.id} data-flip={step.id} className={s.slot}>
            <Row step={step} at={i} draft={doc.id} narrow={narrow} on={picked.includes(step.id)} here={current === step.id} onDrag={onDrag} />
          </div>
        ))}
        <Flip of={box} sig={doc.steps.map((x) => x.id).join()} />
      </div>
      <footer className={s.listFoot}>
        {narrow ? (
          <Tooltip label={tr('가리기 전 화면은 이 컴퓨터의 초안에만 있습니다. 기록을 만들거나 버리면 지웁니다.')}>
            <span role="img" aria-label={tr('가리기 전 화면은 이 컴퓨터의 초안에만 있습니다. 기록을 만들거나 버리면 지웁니다.')}><ShieldAlert size={14} /></span>
          </Tooltip>
        ) : (
          <>
            <ShieldAlert size={14} aria-hidden />
            <p>{tr('가리기 전 화면은 이 컴퓨터의 초안에만 있습니다. 기록을 만들거나 버리면 지웁니다.')}</p>
          </>
        )}
      </footer>
      <p className={s.said} role="status">{useSheet((x) => x.said)}</p>
    </section>
  )
}
