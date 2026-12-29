/** 찍은 그림으로 할 일. 첫 단추는 켠 곳과 마지막에 고른 것으로 정해지고, Enter만 눌러도 된다 */
import { ChevronDown, Copy, Download, FolderInput, ScanText, Trash2 } from 'lucide-react'
import { type ReactElement, type Ref, useEffect, useRef, useState } from 'react'
import type { Finish } from '../../../../../shared/tools/alone'
import type { AttachTo, Place } from '../../../../../shared/tools/place'
import { api } from '../../../lib/api'
import { Button, IconButton, Menu } from '../../../ui'
import { PlaceForm, TaskForm } from '../common/AttachForms'
import { FixWith } from '../common/FixWith'
import s from './panel.module.css'
import { tr } from '../../../../../shared/i18n'

export interface Act {
  attach(to: AttachTo): Promise<void>
  copy(): Promise<void>
  /** 그림의 글자를 읽어 복사한다 */
  text(): void
  /** 저장 폴더에 바로 저장한다 */
  save(): Promise<void>
  /** 자리를 묻고 저장한다 */
  saveAs(): Promise<void>
  annotate(): Promise<void> | void
  /** 그림 편집 창으로 넘긴다. 넘길 수 없으면 null */
  edit: (() => Promise<void>) | null
  discard(): Promise<void>
}
interface Props {
  into: Place | null
  first: Finish
  annotating: boolean
  busy: boolean
  act: Act
  run(f: () => Promise<void> | void): void
}

export function Actions({ into, first, annotating, busy, act, run }: Props): ReactElement {
  const [asking, setAsking] = useState<'task' | 'entry' | null>(null)
  const main = useRef<HTMLButtonElement>(null)
  // 주석을 다는 동안에는 그림이 초점을 쓴다
  useEffect(() => { if (!asking && !annotating) main.current?.focus() }, [asking, annotating])
  // 일하는 동안 단추가 막히면 초점이 사라진다. 끝나면 돌려놓아 남은 그림에서도 Enter가 듣게 한다
  useEffect(() => {
    if (!busy && !asking && !annotating && document.activeElement === document.body) main.current?.focus()
  }, [busy, asking, annotating])
  const attach = (to: AttachTo) => (): void => run(() => act.attach(to))
  if (asking === 'task') return <TaskForm busy={busy} onDone={(text) => attach({ type: 'task', text })()} onCancel={() => setAsking(null)} />
  if (asking === 'entry') return <PlaceForm find={api.capture.places} onDone={(id) => attach({ type: 'entry', id })()} onCancel={() => setAsking(null)} />

  const task = (): void => setAsking('task')
  const entry = (): void => setAsking('entry')
  const button = (label: string, onClick: () => void, o: { ref?: Ref<HTMLButtonElement>; title?: string } = {}): ReactElement =>
    <Button {...o} variant={o.ref ? 'primary' : 'default'} disabled={busy} onClick={onClick}>{label}</Button>
  const copy = (): void => run(act.copy)
  const save = (): void => run(act.save)
  // 기록을 쓰지 않고 켰을 때는 파일과 복사가 앞에 오고, 기록에 붙이는 것은 한 단추로 묶는다
  const alone = !into && first !== 'journal'
  return (
    <footer className={s.foot}>
      <div className={s.row}>
        {alone ? (
          <>
            {first === 'file' ? button(tr('파일로 저장'), save, { ref: main }) : button(tr('복사'), copy, { ref: main })}
            {first === 'file' ? button(tr('복사'), copy) : button(tr('파일로 저장'), save)}
            <Menu
              side="top" trigger={<Button disabled={busy}>{tr('기록에 붙이기')}<ChevronDown size={14} aria-hidden /></Button>}
              items={[{ label: tr('오늘 일지에'), onSelect: attach({ type: 'journal' }) }, { label: tr('할 일로'), onSelect: task }, { label: tr('다른 기록에'), onSelect: entry }]}
            />
          </>
        ) : (
          <>
            {into
              ? button(tr('쓰던 자리에 넣기'), attach({ type: 'here' }), { ref: main, title: into.title || tr('제목 없음') })
              : button(tr('오늘 일지에 붙이기'), attach({ type: 'journal' }), { ref: main })}
            {button(tr('할 일로'), task)}
            {button(tr('다른 기록에'), entry)}
          </>
        )}
      </div>
      <div className={s.row}>
        <FixWith
          off={busy}
          simple={{ title: annotating ? tr('표시를 마치고 작은 창으로 돌아갑니다') : tr('여기에서 화살표, 글, 가리기를 그립니다'), on: annotating, run: () => run(act.annotate) }}
          expert={act.edit && { title: tr('그림 편집 창에서 레이어, 배경 지우기, 효과를 씁니다'), run: () => run(act.edit!) }}
        />
        <IconButton icon={ScanText} label={tr('글자 복사')} disabled={busy || annotating} onClick={() => run(act.text)} />
        {!alone && <IconButton icon={Copy} label={tr('복사')} shortcut="Ctrl+C" disabled={busy} onClick={copy} />}
        {!alone && <IconButton icon={Download} label={tr('파일로 저장')} shortcut="Ctrl+S" disabled={busy} onClick={save} />}
        <IconButton icon={FolderInput} label={tr('다른 곳에 저장')} shortcut="Ctrl+Shift+S" disabled={busy} onClick={() => run(act.saveAs)} />
        <IconButton icon={Trash2} label={tr('버리기')} disabled={busy} onClick={() => run(act.discard)} />
      </div>
    </footer>
  )
}
