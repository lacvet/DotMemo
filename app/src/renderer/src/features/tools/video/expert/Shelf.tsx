/** 전문가 모드의 왼쪽: 갈래와 그 판. 좁은 창에서는 갈래를 눌러 판을 띄운다 */
import { type ReactElement, useEffect } from 'react'
import { slide } from '../../../../lib/motion'
import { Panel, ToolBar, ToolButton } from '../../../../ui/tool'
import { useNarrow } from '../../common/narrow'
import { openPanel, useMode } from '../state/mode'
import { useVideo } from '../state/store'
import s from './expert.module.css'
import { PANELS } from './panels'
import { dropSamples } from './sample'
import { tr } from '../../../../../../shared/i18n'

const enter = slide('-16px 0')
export default function Shelf(): ReactElement {
  const { panel, shelf } = useMode()
  const narrow = useNarrow()
  useEffect(() => dropSamples, [])
  // 띄운 판은 바깥을 누르거나 Esc를 누르면 닫힌다
  useEffect(() => {
    if (!narrow || !shelf) return
    const shut = (): void => useMode.setState({ shelf: false })
    const press = (e: PointerEvent): void => { if (!(e.target as Element).closest('[data-shelf], [data-radix-popper-content-wrapper], [role="dialog"]')) shut() }
    const key = (e: KeyboardEvent): void => {
      // 찾기 칸의 Esc는 찾기만 닫는다
      if (e.key !== 'Escape' || e.defaultPrevented || (e.target as Element).closest('[data-find]')) return
      e.preventDefault()
      shut()
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('keydown', key, true)
    // 넣은 것의 속성 판이 뜨면 자리를 내준다
    const off = useVideo.subscribe((x, old) => { if (x.panel && !old.panel) shut() })
    return () => {
      off()
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('keydown', key, true)
    }
  }, [narrow, shelf])
  const now = PANELS.find((x) => x.id === panel)!
  const seen = !narrow || shelf
  return (
    <div className={s.side} data-shelf>
      <ToolBar label={tr('넣을 것')} direction="column" raised now={seen ? panel : ''} className={s.rail}>
        {PANELS.map((x) => (
          <ToolButton
            key={x.id} icon={x.icon} label={tr(x.name)} text="below" pressed={seen && x.id === panel} tone="soft"
            onClick={() => (narrow && shelf && x.id === panel ? useMode.setState({ shelf: false }) : openPanel(x.id))}
          />
        ))}
      </ToolBar>
      {seen && (
        <div key={narrow ? 'over' : 'side'} ref={enter} className={s.shelf} data-over={narrow || undefined}>
          <Panel key={now.id} title={tr(now.name)} actions={now.Acts && <now.Acts />} className={s.panel}><now.Body /></Panel>
        </div>
      )}
    </div>
  )
}
