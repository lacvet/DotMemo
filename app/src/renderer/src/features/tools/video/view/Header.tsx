/** 머리줄: 이름, 저장된 것, 되돌리기, 내보내기 */
import { Captions, Check, CircleAlert, ChevronDown, Download, FolderOpen, House, Pencil, Plus, Redo2, SlidersHorizontal, Undo2 } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import icon from '../../../../../../../build/tools/video.svg?url'
import { api } from '../../../../lib/api'
import { cx } from '../../../../lib/format'
import { formatShortcut } from '../../../../lib/shortcuts'
import { Button, IconButton, Menu, Popover, Segmented } from '../../../../ui'
import { Help } from '../../common/Help'
import head from '../../common/head.module.css'
import { EXPERT, SIMPLE } from '../../common/modes'
import { useNarrow } from '../../common/narrow'
import { keyOf, tip, videoKeys } from '../commands'
import { longOf } from '../project/model'
import { openCaptions } from '../state/captions'
import { goHome, newProject, openFiles } from '../state/desk'
import { edit, redo, undo } from '../state/edit'
import { setExpert, useMode } from '../state/mode'
import { pause } from '../state/screen'
import { shownOf, shutOf, useVideo } from '../state/store'
import { STOPS } from '../stops'
import { Export } from './Export'
import s from './header.module.css'
import { named, tr } from '../../../../../../shared/i18n'

export function Header(): ReactElement {
  const has = useVideo((x) => x.history !== null)
  const past = useVideo((x) => x.history?.now.what && x.history.past.length > 0)
  const next = useVideo((x) => !!x.history?.next.length)
  const some = useVideo((x) => x.sel !== null)
  const panel = useVideo((x) => x.panel)
  const ready = useVideo((x) => x.history !== null && shutOf(x) === null)
  const narrow = useNarrow()
  return (
    <header className={cx(head.head, 'drag')} data-os={api.platform}>
      <div className={head.brand}><img src={icon} alt="" width={22} height={22} draggable={false} />{!has && tr('동영상 편집')}</div>
      {has && <><Mode /><Name /><Kept /></>}
      <div className={cx(head.end, 'no-drag')}>
        {has && <IconButton icon={Undo2} {...tip('undo')} disabled={!past} onClick={undo} />}
        {has && <IconButton icon={Redo2} {...tip('redo')} disabled={!next} onClick={redo} />}
        <Help
          id="video" name={tr('동영상 편집')} groups={videoKeys} stops={STOPS} ready={ready} offer={ready && !past && !next && !some} later={tr('영상을 열면 볼 수 있습니다')} onOpen={pause}
        />
        {has && (
          <>
            {narrow && <IconButton icon={SlidersHorizontal} label={tr('고른 것의 속성')} active={panel && some} disabled={!some} onClick={() => useVideo.setState({ panel: !panel })} />}
            <Out />
          </>
        )}
      </div>
    </header>
  )
}
const MODES = [{ value: 'simple', ...SIMPLE }, { value: 'expert', ...EXPERT }] as const
/** 같은 프로젝트를 쉽게 또는 자세히 다룬다 */
function Mode(): ReactElement {
  const expert = useMode((x) => x.expert)
  return (
    <div className={cx(s.mode, 'no-drag')}>
      <Segmented label={tr('편집하는 방법')} value={expert ? 'expert' : 'simple'} options={named(MODES)} onChange={(v) => setExpert(v === 'expert')} />
    </div>
  )
}
/** 이름. 누르면 그 자리에서 고친다 */
function Name(): ReactElement {
  const name = useVideo((x) => shownOf(x)?.name ?? '')
  const [typed, setTyped] = useState<string | null>(null)
  const done = (): void => {
    const next = typed?.trim().slice(0, 200)
    if (next && next !== name) edit(tr('이름 바꾸기'), (p) => ({ ...p, name: next }))
    setTyped(null)
  }
  if (typed !== null) {
    return (
      <input
        autoFocus className={cx(s.name, 'no-drag')} aria-label={tr('프로젝트 이름')} value={typed} maxLength={200} onFocus={(e) => e.target.select()} onBlur={done}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') done()
          if (e.key === 'Escape') setTyped(null)
        }}
      />
    )
  }
  return (
    <Menu
      trigger={<button type="button" className={cx(s.title, 'no-drag')}><span className="truncate">{name}</span><ChevronDown size={14} aria-hidden /></button>}
      items={() => [
        { label: tr('이름 바꾸기'), icon: Pencil, onSelect: () => setTyped(name) }, { label: tr('영상 이어 붙이기'), icon: FolderOpen, onSelect: () => void openFiles('end') },
        { label: tr('자막 가져오기'), icon: Captions, onSelect: () => void openCaptions() }, { separator: true },
        { ...tip('create'), icon: Plus, onSelect: () => void newProject() }, { label: tr('다른 프로젝트 열기'), icon: House, onSelect: () => void goHome() }
      ]}
    />
  )
}
function Kept(): ReactElement {
  const saved = useVideo((x) => x.saved)
  const [Icon, text] = saved === 'failed' ? [CircleAlert, tr('저장하지 못했습니다')] : saved === 'done' ? [Check, tr('저장됨')] : [null, tr('저장하는 중')]
  return <span className={s.saved} data-state={saved} role="status">{Icon && <Icon size={14} aria-hidden />}<span>{text}</span></span>
}
function Out(): ReactElement {
  const open = useVideo((x) => x.out)
  const blank = useVideo((x) => { const p = shownOf(x); return !p || !longOf(p) })
  const percent = useVideo((x) => (x.making?.step === 'going' ? Math.floor((x.making.done / Math.max(1, x.making.all)) * 100) : null))
  return (
    <Popover
      open={open} onOpenChange={(out) => useVideo.setState({ out })} align="end" width={360} className={s.pop}
      trigger={<Button data-tour="save" variant="primary" icon={Download} disabled={blank} aria-keyshortcuts={keyOf('out').replace('Ctrl', 'Control')} title={tr('내보내기 ({formatShortcut})', { formatShortcut: formatShortcut(keyOf('out')) })} className={s.out}><span>{percent === null ? tr('내보내기') : tr('만드는 중 {percent}%', { percent })}</span></Button>}
    >
      <Export />
    </Popover>
  )
}
