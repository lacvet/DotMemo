/** 아래에서 올라오는 칸 고르기. 이름 붙이기와 지우기 전에 묻기는 여기에, 보내는 칸은 SendSheets에 있다 */
import { useQuery } from '@tanstack/react-query'
import { type ReactElement, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { ClipRow, ClipSep, ClipsState } from '../../../../../../shared/tools/clips'
import { api } from '../../../../lib/api'
import { Button, Input } from '../../../../ui'
import s from './list.module.css'
import { RecordSheet, SnipSheet, TaskSheet } from './SendSheets'
import { Sheet } from './Sheet'

export type SheetName = 'name' | 'clear' | 'empty' | 'record' | 'task' | 'snip'
type AskName = 'clear' | 'empty'
interface Props {
  name: SheetName
  state: ClipsState
  row: ClipRow | undefined
  /** 골라 둔 것. 없으면 지금 줄 */
  rows: ClipRow[]
  sep: ClipSep
  onClose: () => void
  back: () => HTMLElement | null
  run: (p: Promise<unknown>) => void
}

function Name({ row, onClose, back, run }: Props & { row: ClipRow }): ReactElement {
  const [name, setName] = useState(row.name ?? '')
  const save = (): void => {
    onClose()
    run(api.clips.pin(row.id, true, name))
  }
  const footer = (
    <>
      <span>{tr('고정한 것은 기간이 지나도 남습니다. 50개까지 고정할 수 있습니다.')}</span>
      <Button variant="primary" onClick={save}>{tr('저장')}</Button>
    </>
  )
  return (
    <Sheet title={tr('이름 붙이기')} onClose={onClose} back={back} footer={footer}>
      <Input
        data-first aria-label={tr('이름')} value={name} maxLength={100} onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); save() } }}
      />
    </Sheet>
  )
}

/** 지우기 전에 묻는다. 초점은 취소에 둔다 */
function Ask({ name, state: x, onClose, back, run }: Props): ReactElement {
  const pins = useQuery({ queryKey: ['clips', 'list', '', 'pin'], queryFn: () => api.clips.list('', 'pin'), enabled: name === 'clear' }).data?.rows.length ?? 0
  const unopened = tr('열지 못한 것은 고정한 것까지 모두 지워지고 되돌릴 수 없습니다.')
  const ways: Record<AskName, { title: string; text: string; label: string; go: () => Promise<void> }> = {
    empty: { title: tr('모아 둔 것을 비우고 새로 시작할까요?'), text: unopened, label: tr('비우고 새로 시작'), go: api.clips.reset },
    clear: {
      title: tr('모두 지울까요?'),
      text: x.shut ? unopened : tr('고정한 것 {pins}개까지 모두 {n}개를 지웁니다. 되돌릴 수 없습니다.', { pins, n: x.count }),
      label: tr('모두 지우기'), go: api.clips.removeAll
    }
  }
  const way = ways[name as AskName]
  const footer = (
    <>
      <span />
      <Button data-first onClick={onClose}>{tr('취소')}</Button>
      <Button variant="danger" onClick={() => { onClose(); run(way.go()) }}>{way.label}</Button>
    </>
  )
  return (
    <Sheet title={way.title} onClose={onClose} back={back} footer={footer}>
      <p>{way.text}</p>
      {name === 'clear' && <p className={s.faded}>{tr('스니펫과 기록으로 보낸 것은 남습니다.')}</p>}
    </Sheet>
  )
}

export function Sheets(p: Props): ReactElement | null {
  const { name, row, rows, sep, onClose, back } = p
  if (name === 'record') return rows.length ? <RecordSheet rows={rows} sep={sep} onClose={onClose} back={back} /> : null
  if (name === 'clear' || name === 'empty') return <Ask {...p} />
  if (!row) return null
  if (name === 'task') return <TaskSheet row={row} onClose={onClose} back={back} />
  return name === 'snip' ? <SnipSheet row={row} onClose={onClose} back={back} /> : <Name {...p} row={row} />
}
