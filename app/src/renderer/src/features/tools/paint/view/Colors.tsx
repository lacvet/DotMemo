/** 주 색 고르기. 그림에서 집는 것은 스포이트 도구가 한다 */
import { useState, type ReactElement } from 'react'
import { ColorPicker, Panel, SWATCHES } from '../../../../ui/tool'
import { usePaint } from '../store'
import s from './panels.module.css'
import { tr } from '../../../../../../shared/i18n'

/** 한 줄에 보이는 만큼 */
const MOST = 8
const put = (ink: string): void => usePaint.setState({ ink })

export function Colors(): ReactElement {
  const ink = usePaint((x) => x.ink)
  const [recent, setRecent] = useState<readonly string[]>([])
  const done = (hex: string): void => {
    put(hex)
    if (!SWATCHES.some((x) => x.value === hex)) setRecent((was) => [hex, ...was.filter((x) => x !== hex)].slice(0, MOST))
  }
  return (
    <Panel title={tr('색')} className={s.colors}>
      <ColorPicker value={ink} recent={recent} onChange={put} onDone={done} onEyedropper={() => usePaint.setState({ tool: 'pick', say: null })} />
    </Panel>
  )
}
