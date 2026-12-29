/** 왼쪽의 도구와 두 색. 좁으면 묶음마다 마지막에 쓴 도구 하나만 보이고, 누르면 나머지가 펼쳐진다 */
import { ArrowLeftRight } from 'lucide-react'
import { Fragment, type ReactElement, useRef, useState } from 'react'
import { Popover, Tooltip } from '../../../../ui'
import { ToolBar, ToolButton, ToolDivider } from '../../../../ui/tool'
import { swapInks, usePaint } from '../store'
import { GROUPS, type Tool, type ToolId } from '../tools'
import { useNarrow } from '../../common/narrow'
import s from './tools.module.css'
import { tr } from '../../../../../../shared/i18n'

const use = (tool: ToolId): void => usePaint.setState({ tool, say: null })
const Pick = ({ t, now, side, onDone }: { t: Tool; now: ToolId; side: 'right' | 'bottom'; onDone?: () => void }): ReactElement => (
  <ToolButton icon={t.icon} label={tr(t.label)} shortcut={t.key} side={side} pressed={t.id === now} onClick={() => { use(t.id); onDone?.() }} />
)
/** 접힌 묶음 */
function Fold({ name, tools, now }: { name: string; tools: readonly Tool[]; now: ToolId }): ReactElement {
  const [open, setOpen] = useState(false)
  const lead = useRef(tools[0]!)
  const on = tools.find((t) => t.id === now)
  if (on) lead.current = on
  const t = lead.current
  return (
    <Popover
      side="right" open={open} onOpenChange={setOpen} className={s.fold!}
      trigger={<ToolButton icon={t.icon} label={`${name}: ${tr(t.label)}`} side="right" more pressed={!!on} />}
    >
      <ToolBar label={name} now={now}>{tools.map((x) => <Pick key={x.id} t={x} now={now} side="bottom" onDone={() => setOpen(false)} />)}</ToolBar>
    </Popover>
  )
}
export function Tools(): ReactElement {
  const now = usePaint((x) => x.tool)
  const narrow = useNarrow()
  return (
    <ToolBar label={tr('도구')} direction="column" columns={narrow ? 1 : 2} raised now={now} className={s.tools}>
      {GROUPS.map((g, i) => (
        <Fragment key={tr(g.name)}>
          {i > 0 && <ToolDivider />}
          {narrow && g.tools.length > 1 ? <Fold name={tr(g.name)} tools={g.tools} now={now} /> : g.tools.map((t) => <Pick key={t.id} t={t} now={now} side="right" />)}
        </Fragment>
      ))}
      <ToolDivider />
      <Inks narrow={narrow} />
    </ToolBar>
  )
}
function Inks({ narrow }: { narrow: boolean }): ReactElement {
  const { ink, back } = usePaint()
  return (
    <div className={s.inks} data-narrow={narrow}>
      <Tooltip label={tr('보조 색')} side="right">
        <button type="button" className={s.back} style={{ background: back }} aria-label={tr('보조 색 {back}', { back })} onClick={swapInks} />
      </Tooltip>
      <Tooltip label={tr('주 색')} side="right">
        <button type="button" className={s.ink} style={{ background: ink }} aria-label={tr('주 색 {ink}', { ink })} onClick={swapInks} />
      </Tooltip>
      <Tooltip label={tr('두 색 바꾸기')} shortcut="X" side="right">
        <button type="button" className={s.swap} aria-label={tr('두 색 바꾸기')} onClick={swapInks}><ArrowLeftRight size={12} /></button>
      </Tooltip>
    </div>
  )
}
