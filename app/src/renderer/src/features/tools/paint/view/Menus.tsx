/** 옵션 줄 오른쪽의 메뉴 */
import { ChevronDown, FileCheck2, FileInput } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button, Menu, type MenuItem } from '../../../../ui'
import { Gallery } from './Gallery'
import { usePaint } from '../store'
import { canDo, type Command, COMMANDS, type CommandId, isMark, shownKey } from '../commands'
import { saveOver } from '../exporting'
import { type First, firstOf } from '../first'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

const LINE = { separator: true } as const
export const itemOf = (id: CommandId): MenuItem => {
  const c: Command = COMMANDS[id]
  const key = shownKey(c)
  return { label: tr(c.label), ...(c.icon && { icon: c.icon }), ...(key && { shortcut: key }), disabled: !canDo(c), onSelect: () => void c.run() }
}
/** 저장 단추 옆의 메뉴. 단추가 하는 일을 맨 위에 어디에 하는지까지 적는다 */
export function saveItems(): MenuItem[] {
  const now = usePaint.getState()
  const { homes, origins, doc } = now
  if (!doc) return []
  const { spots = [], into = null } = origins.get(doc.file) ?? {}
  const where = homes.get(doc.file)?.title ?? into?.place.title
  const over = spots.filter((x) => x.writable).map((x): MenuItem => ({
    label: x.made ? tr('‘{name}’에 다시 저장', { name: x.name }) : tr('원래 파일에 저장…'), icon: x.made ? FileCheck2 : FileInput, onSelect: () => void saveOver(x)
  }))
  const files = [...list('file', 'fileAs'), ...over]
  const first = firstOf(now)
  const key = shownKey(COMMANDS.save)
  const own: Record<First, MenuItem[]> = {
    home: [{ ...itemOf('put'), label: tr('‘{where}’의 그림 바꾸기', { where: where || tr('제목 없음') }) }, ...list('place'), LINE, ...files],
    here: [{ ...itemOf('put'), label: tr('‘{where}’에 넣기', { where: where || tr('제목 없음') }) }, ...list('place'), LINE, ...files],
    journal: [...list('place'), LINE, ...files],
    file: [...files, LINE, ...list('place')]
  }
  const [top, ...rest] = own[first]
  return [{ ...top!, ...(key && { shortcut: key }) }, ...rest, LINE, itemOf('copyAll')]
}
const list = (...ids: (CommandId | '-')[]): MenuItem[] => ids.map((id) => (id === '-' ? LINE : itemOf(id)))
const MENUS: readonly { label: Msg; items: () => MenuItem[] }[] = [
  {
    label: trLater('선택'),
    items: () => list(
      'all', 'none', 'invert', 'shape', '-', 'grow', 'shrink', 'soften', '-', 'erase', 'flood', 'crop', '-', 'cut', 'copy', 'copyAll', 'paste', 'pasteNew'
    )
  },
  {
    label: trLater('그림'), items: () => [
      ...list('resize', 'canvas', '-', 'right', 'left', 'half', 'flipH', 'flipV', '-', 'insert', 'newLayer', 'copyLayer', 'merge', 'flatten'),
      ...(isMark() ? list('dots') : [])
    ]
  }
]
export function Menus(): ReactElement {
  return (
    <>
      {MENUS.map((m) => (
        <Menu key={tr(m.label)} align="end" trigger={<Button variant="ghost" size="sm">{tr(m.label)}<ChevronDown size={14} /></Button>} items={m.items} />
      ))}
      <Gallery label={tr('조정')} kinds={['adjust']} />
      <Gallery label={tr('효과')} kinds={['effect', 'more']} />
    </>
  )
}
