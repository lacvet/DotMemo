/** 머리줄: 연 그림들, 되돌리기, 저장. 창을 끄는 자리이기도 하다 */
import { Check, ChevronDown, Layers, Plus, Redo2, Undo2, X } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import icon from '../../../../../../../build/tools/paint.svg?url'
import { api } from '../../../../lib/api'
import { cx } from '../../../../lib/format'
import { Button, Glide, IconButton, Menu, Popover } from '../../../../ui'
import { closeFile } from '../actions'
import type { FileState } from '../engine/state'
import { FIRST_LABEL, firstOf, saveFirst } from '../first'
import { paintKeys } from '../shortcuts'
import { STOPS } from '../stops'
import { paint, usePaint } from '../store'
import { Help } from '../../common/Help'
import { EXPERT, SIMPLE } from '../../common/modes'
import head from '../../common/head.module.css'
import s from './header.module.css'
import { itemOf, saveItems } from './Menus'
import { useNarrow } from '../../common/narrow'
import { Thumb } from './Thumb'
import { tr } from '../../../../../../shared/i18n'

const { files: send } = paint.send

export function Header(): ReactElement {
  const files = usePaint((x) => x.files)
  const doc = usePaint((x) => x.doc)
  const panels = usePaint((x) => x.panels)
  const ready = usePaint((x) => !!x.doc && !x.coming && !x.saving && !x.task)
  const narrow = useNarrow()
  const tabs = useRef<HTMLDivElement>(null)
  return (
    <header className={cx(head.head, 'drag')} data-os={api.platform}>
      <div className={head.brand}><img src={icon} alt="" width={22} height={22} draggable={false} />{tr('그림 편집')}</div>
      <Expert />
      <div ref={tabs} className={s.tabs} role="tablist" aria-label={tr('연 그림')}>
        {files.map((f) => <Tab key={f.id} f={f} on={f.id === doc?.file} />)}
        <Glide of={tabs} sig={doc?.file} to='[data-on="true"]' />
      </div>
      <Menu
        trigger={<button type="button" className={cx(s.plus, 'no-drag')} aria-label={tr('그림 열기')}><Plus size={16} /></button>}
        items={() => [itemOf('open'), itemOf('create'), itemOf('pasteNew')]}
      />
      <div className={cx(head.end, 'no-drag')}>
        <IconButton icon={Undo2} label={tr('되돌리기')} shortcut="Ctrl+Z" disabled={!doc?.at} onClick={() => void send.undo()} />
        <IconButton icon={Redo2} label={tr('다시 하기')} shortcut="Ctrl+Y" disabled={!doc || doc.at >= doc.steps.length - 1} onClick={() => void send.redo()} />
        <Help id="paint" name={tr('그림 편집')} groups={paintKeys} stops={STOPS} ready={ready} later={tr('그림을 열면 볼 수 있습니다')} />
        {narrow && (
          <IconButton
            data-tour={panels ? undefined : 'layers'} icon={Layers} label={tr('색, 레이어, 되돌리기 목록')} active={panels} disabled={!doc}
            onClick={() => usePaint.setState({ panels: !panels })}
          />
        )}
        <Save disabled={!doc} />
      </div>
    </header>
  )
}
/** 어느 모드인지. 그림은 간단한 표시를 찍은 자리에서 하므로 누르면 그 길을 알려 준다 */
function Expert(): ReactElement {
  const shoots = usePaint((x) => x.shoots)
  return (
    <Popover
      width={300}
      trigger={(
        <button type="button" className={cx(s.expert, 'no-drag')} aria-label={tr('전문가 모드')}><EXPERT.icon size={15} aria-hidden /><span>{tr(EXPERT.label)}</span></button>
      )}
    >
      <div className={s.note}>
        <strong>{tr('그림 편집은 전문가 모드입니다')}</strong>
        <p>{shoots
          ? tr('간단한 표시는 찍은 자리에서 바로 합니다. 화면을 캡처한 뒤 ‘{label}’을 누르면 화살표, 글, 가리기를 씁니다.', { label: tr(SIMPLE.label) })
          : tr('간단한 표시는 기록에서 바로 합니다. 기록 안의 그림을 고르고 ‘주석’을 누르면 화살표, 글, 가리기를 씁니다.')}</p>
      </div>
    </Popover>
  )
}
/** 저장이 끝났다고 보이는 시간 (ms) */
const DONE = 1600
/** 첫 단추는 그림이 온 곳에 맞춘다. 나머지는 옆의 메뉴에 있다 */
function Save({ disabled }: { disabled: boolean }): ReactElement {
  const label = tr(usePaint((x) => FIRST_LABEL[firstOf(x)]))
  const done = usePaint((x) => x.done)
  const saving = usePaint((x) => x.saving)
  const [shown, setShown] = useState(done)
  useEffect(() => {
    const t = setTimeout(() => setShown(done), DONE)
    return () => clearTimeout(t)
  }, [done])
  const fresh = shown !== done && !saving
  return (
    // biome-ignore lint/a11y/useSemanticElements: 폼의 묶음이 아니라 나눈 단추다
    <div className={s.save} role="group" aria-label={tr('저장')} data-tour="save" data-done={fresh}>
      <Button variant="primary" disabled={disabled} title={label} aria-keyshortcuts="Control+S" icon={fresh ? Check : undefined} onClick={() => void saveFirst()}>
        {saving ? tr('저장하는 중') : label}
      </Button>
      <Menu align="end" trigger={<Button variant="primary" disabled={disabled} aria-label={tr('다른 저장 방법')} icon={ChevronDown} />} items={() => saveItems()} />
    </div>
  )
}
function Tab({ f, on }: { f: FileState; on: boolean }): ReactElement {
  return (
    <div className={cx(s.tab, 'no-drag')} data-on={on}>
      <button type="button" role="tab" aria-selected={on} title={f.name} onClick={() => void send.show(f.id)}>
        <Thumb name={String(f.id)} />
        <span className="truncate">{f.name}</span>
        {f.changed && <i title={tr('저장하지 않은 것이 있습니다')} />}
      </button>
      <button type="button" className={s.shut} aria-label={tr('{name} 닫기', { name: f.name })} onClick={() => void closeFile(f.id)}><X size={13} /></button>
    </div>
  )
}
