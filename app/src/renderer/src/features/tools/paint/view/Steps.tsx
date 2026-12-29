/** 되돌리기 목록. 누르면 그때로 돌아간다 */
import { type ReactElement, useEffect, useRef } from 'react'
import { Panel } from '../../../../ui/tool'
import { paint, usePaint } from '../store'
import { iconOf } from './icons'
import s from './panels.module.css'
import { tr } from '../../../../../../shared/i18n'

export function Steps(): ReactElement | null {
  const doc = usePaint((x) => x.doc)
  const list = useRef<HTMLOListElement>(null)
  const at = doc?.at
  // biome-ignore lint/correctness/useExhaustiveDependencies: 지금 자리가 바뀔 때만 보이게 한다
  useEffect(() => {
    // scrollIntoView는 넘치는 것을 감춘 바깥 판까지 민다. 목록만 움직인다
    const box = list.current?.parentElement
    const now = list.current?.querySelector('[aria-current="step"]')?.getBoundingClientRect()
    if (!box || !now) return
    const { top, bottom } = box.getBoundingClientRect()
    if (now.bottom > bottom) box.scrollTop += now.bottom - bottom
    else if (now.top < top) box.scrollTop -= top - now.top
  }, [at, doc?.steps.length])
  if (!doc) return null
  return (
    <Panel title={tr('되돌리기 목록')} flush foldable className={s.history}>
      <ol ref={list} className={s.steps}>
        {doc.steps.map((x, i) => {
          const Icon = iconOf(x.icon)
          return (
            <li key={x.id} data-later={i > doc.at}>
              <button type="button" className={s.step} aria-current={i === doc.at ? 'step' : undefined} onClick={() => void paint.send.files.go(i)}>
                <i><Icon size={13} /></i><span className="truncate">{x.label}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
