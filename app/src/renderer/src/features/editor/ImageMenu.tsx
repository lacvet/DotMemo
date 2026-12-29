/** 본문의 그림에서 일정 만들기. AI를 이어 두었을 때만 우클릭 메뉴를 바꾸고, 아니면 원래 메뉴 그대로다 */
import { CalendarSearch, Copy, Scissors, Trash2 } from 'lucide-react'
import { NodeSelection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { type ReactElement, useEffect, useState } from 'react'
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { canRun } from '../../lib/shortcuts'
import { toast, toastError } from '../../lib/toast'
import { Menu, type MenuItem } from '../../ui'
import { openPlan } from '../ai'
import { canAnnotate } from '../tools'
import { Ghost } from './Float'

/** 이 그림으로 일정을 만들 수 있는지. 명령은 AI를 이어 두었을 때만 있다 */
export const canPlanPicture = (dest: string): boolean => canRun('ai_plan') && canAnnotate(dest)

/** 그림의 글자는 이 컴퓨터에서 읽고, 보낼 글을 확인 창에서 살펴본다. 보내지 않기로 한 태그가 있는 기록은 열지 않는다 */
export async function pictureToPlan(dest: string, entryId: string): Promise<void> {
  if ((await api.ai.pick([entryId])).skipped) {
    toast(tr('보내지 않기로 한 태그가 있는 기록이라 AI로 보내지 않습니다. 설정 → AI에서 태그를 바꿀 수 있습니다.'))
    return
  }
  const { bytes } = await api.attachments.image(dest, entryId)
  openPlan({ image: new Blob([bytes]), read: true })
}

function imageAt(view: EditorView, img: Element): { pos: number; dest: string } | null {
  let found: { pos: number; dest: string } | null = null
  view.state.doc.descendants((node, pos) => {
    if (!found && node.type.name === 'image' && view.nodeDOM(pos)?.contains(img)) found = { pos, dest: node.attrs['dest'] as string }
    return !found
  })
  return found
}

export function ImageMenu({ view, entryId, flush }: { view: EditorView; entryId: string; flush: () => Promise<void> }): ReactElement | null {
  const [at, setAt] = useState<{ x: number; y: number; dest: string } | null>(null)
  useEffect(() => {
    const { dom } = view
    const on = (e: MouseEvent): void => {
      const img = (e.target as Element).closest('img')
      const image = img && imageAt(view, img)
      if (!image || !canPlanPicture(image.dest)) return
      e.preventDefault()
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, image.pos)))
      setAt({ x: e.clientX, y: e.clientY, dest: image.dest })
    }
    dom.addEventListener('contextmenu', on)
    return () => dom.removeEventListener('contextmenu', on)
  }, [view])
  if (!at) return null
  // 그림을 고른 채라 복사와 잘라내기는 편집기가 그 그림에 한다
  const clip = (command: 'copy' | 'cut') => (): void => { view.focus(); document.execCommand(command) }
  const items: MenuItem[] = [
    { label: tr('일정으로'), icon: CalendarSearch, onSelect: () => void flush().then(() => pictureToPlan(at.dest, entryId)).catch(toastError) },
    { separator: true },
    { label: tr('복사'), icon: Copy, onSelect: clip('copy') },
    ...(view.editable ? [
      { label: tr('잘라내기'), icon: Scissors, onSelect: clip('cut') },
      { label: tr('본문에서 빼기'), icon: Trash2, onSelect: () => { view.dispatch(view.state.tr.deleteSelection()); view.focus() } }
    ] : [])
  ]
  const anchor = (): { left: number; right: number; top: number; bottom: number } => ({ left: at.x, right: at.x, top: at.y, bottom: at.y })
  return <Menu open onOpenChange={(open) => { if (!open) setAt(null) }} trigger={<Ghost anchor={anchor} />} items={items} />
}
